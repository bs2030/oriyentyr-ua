import { chart, date, esc, links, month, n1, trend } from './util.js';

const RISE = '#c2410c';
const FALL = '#15803d';
const PERIODS = [['6', '6 міс'], ['12', '1 рік'], ['36', '3 роки'], ['all', 'Усе']];
const VIEWS = {
  risk: { name: 'Ризик', get: (r) => r.score, unit: (v) => `${n1(v)} з 10`, max: 10 },
  alerts: { name: 'Години тривог', get: (r) => r.raw.alerts_h, unit: (v) => `${Math.round(v)} год`, max: null },
};
const CITY = { kyiv: ['Київ', 'У Києві'], odesa: ['Одеса', 'В Одесі'] };
const FROM = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
const from = (m) => `${FROM[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
const days = (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'день' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'дні' : 'днів'}`;
const NODATA = 'немає даних';

// [ключ бала, назва, частка в індексі, як сказати по-людськи]
const REASONS = [
  ['strikes', 'Удари', 25, (r) => `${days(r.attack_days)} з ударами, масованих атак ${r.massive}`],
  ['alerts', 'Тривоги', 20, (r) => `${Math.round(r.alerts_h)} годин за місяць`],
  ['deaths', 'Загиблі', 20, (r) => (r.killed == null ? NODATA : `${r.killed}`)],
  ['power', 'Світло', 15, (r) => (r.power_lvl ? `важкість відключень ${r.power_lvl} з 4` : 'без помітних відключень')],
  ['water', 'Вода', 10, (r) => (r.water_lvl ? `важкість перебоїв ${r.water_lvl} з 3` : 'без помітних перебоїв')],
  ['heat', 'Опалення', 10, (r) => (r.heat_lvl ? `важкість перебоїв ${r.heat_lvl} з 4` : 'без помітних перебоїв')],
];

const seg = (key, label, list, small = true) => `<div class="seg${small ? ' small' : ''}" data-key="${key}" role="group" aria-label="${label}">${list.map(([k, n]) => `<button type="button" data-v="${k}">${n}</button>`).join('')}</div>`;

/** Кожне місто окремо: цифра, графік, чому так, роки. Міста між собою не порівнюємо. */
export function renderSafety(data, root) {
  const state = { city: 'kyiv', view: 'risk', period: '12' };
  root.innerHTML = `
  <article class="card hero">
    ${seg('city', 'Місто', Object.entries(CITY).map(([k, v]) => [k, v[0]]), false)}
    <div id="risk-head"></div>
    ${seg('view', 'Що показати', Object.entries(VIEWS).map(([k, v]) => [k, v.name]))}
    <div class="chart" id="risk-chart"></div>
    ${seg('period', 'Період', PERIODS)}
    <p class="period-note" id="risk-period"></p>
  </article>
  <article class="card" id="risk-why"></article>
  <article class="card"><h3 class="card-title" id="years-title"></h3><div class="years" id="risk-years"></div></article>
  <details class="card more"><summary>Детальніше: джерела, усі місяці, припущення на 2027–2028</summary><div id="risk-more"></div></details>`;
  const $ = (id) => root.querySelector(id);

  const paint = () => {
    const city = data.cities[state.city];
    const inCity = CITY[state.city][1];
    const rows = city.historical;
    const view = VIEWS[state.view];
    const [last, prev] = [rows.at(-1), rows.at(-2)];
    root.querySelectorAll('.seg').forEach((g) => g.querySelectorAll('button').forEach((b) => {
      const on = b.dataset.v === state[g.dataset.key];
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    }));

    const d = Math.round((last.score - prev.score) * 10) / 10;
    const verdict = d > 0 ? 'стало небезпечніше' : d < 0 ? 'стало спокійніше' : 'без змін';
    const color = d > 0 ? RISE : FALL;
    const higher = rows.slice(0, -1).filter((r) => r.score < last.score).length;
    const total = rows.length - 1;
    const context = higher === total ? 'За нашими даними, це найважчий місяць від початку великої війни.'
      : higher > total / 2 ? `${d < 0 ? 'Але місяць усе одно важкий' : 'Місяць важкий'}: спокійніше було у ${higher} з ${total} попередніх.`
        : `Небезпечніше було у ${total - higher} з ${total} попередніх місяців.`;
    $('#risk-head').innerHTML = `
      <p class="hero-move" style="color:${color}">${d > 0 ? '▲' : d < 0 ? '▼' : '='} ${inCity} за місяць ${verdict}</p>
      <p class="hero-num">${n1(last.score)} <small>з 10</small></p>
      <p class="hero-label">Індекс ризику за ${month(last.month)}. Місяць тому було ${n1(prev.score)}</p>
      <p class="hero-text">Що вища цифра, то небезпечніше. ${context}</p>`;

    const part = state.period === 'all' ? rows : rows.slice(-Number(state.period) - 1);
    const values = part.map(view.get);
    const diff = values.at(-1) - values[0];
    trend($('#risk-chart'), { labels: part.map((r) => month(r.month)), values, color: diff > 0 ? RISE : FALL, max: view.max, fmt: view.unit });
    $('#risk-period').innerHTML = `З ${from(part[0].month)}: було ${view.unit(values[0])}, стало ${view.unit(values.at(-1))} <b style="color:${diff > 0 ? RISE : FALL}">${diff > 0 ? '▲' : '▼'}</b>`;

    const why = REASONS.map(([k, name, share, say]) => {
      const known = !last.noData.includes(k) && !prev.noData.includes(k);
      const delta = known ? Math.sign(last[k] - prev[k]) : null;
      return { name, share, now: say(last.raw), was: prev.noData.includes(k) ? NODATA : say(prev.raw), delta };
    });
    const list = (s) => why.filter((w) => w.delta === s).map((w) => w.name.toLowerCase()).join(', ');
    const [better, worse, same] = [list(-1), list(1), list(0)];
    $('#risk-why').innerHTML = `
      <h3 class="card-title">Чому так</h3>
      <p>${[better && `<b style="color:${FALL}">Краще:</b> ${better}.`, worse && `<b style="color:${RISE}">Гірше:</b> ${worse}.`, same && `Без змін: ${same}.`].filter(Boolean).join(' ')}</p>
      <ul class="why">${why.map((w) => `<li><b>${w.name}</b><span class="mark" style="color:${w.delta > 0 ? RISE : w.delta < 0 ? FALL : 'inherit'}">${w.delta == null ? '?' : w.delta > 0 ? '▲ гірше' : w.delta < 0 ? '▼ краще' : '= так само'}</span><p>${esc(w.now)}<br><small>було: ${esc(w.was)}</small></p></li>`).join('')}</ul>
      <details><summary>Як ми рахуємо</summary><p>Кожен показник має оцінку від 0 до 10. Найбільше важать ${REASONS.map(([, n, s]) => `${n.toLowerCase()} (${s}%)`).join(', ')}. Разом вони дають індекс.</p>
      <p>Порівнюємо ${month(last.month)} з ${month(prev.month)}.${prev.month === '2026-10' ? ' Дані за кінець жовтня неповні, тому насправді різниця могла бути трохи іншою.' : ''}${state.city === 'odesa' ? ' Години тривог в Одесі за осінь — оцінка: за відкритим архівом індекс листопада був би 6,4, а не 7,1.' : ''}</p></details>`;

    const years = {};
    for (const r of rows) (years[r.month.slice(0, 4)] ??= []).push(view.get(r));
    const avg = Object.entries(years).map(([y, v]) => [y, v.reduce((a, b) => a + b, 0) / v.length, v.length]);
    const peak = Math.max(...avg.map((a) => a[1]));
    $('#years-title').textContent = `${CITY[state.city][0]} по роках: ${state.view === 'risk' ? 'середній ризик' : 'годин тривог за місяць'}`;
    $('#risk-years').innerHTML = avg.map(([y, v, n], i) => {
      const up = i && v > avg[i - 1][1];
      return `<div class="year"><span>${y}</span><i style="width:${(v / peak) * 100}%;background:${!i ? '#94a3b8' : up ? RISE : FALL}"></i><b>${state.view === 'risk' ? n1(v) : Math.round(v)}${i ? ` <em style="color:${up ? RISE : FALL}">${up ? '▲' : '▼'}</em>` : ''}</b>${n < 12 ? `<small>${n} міс.</small>` : ''}</div>`;
    }).join('');

    const get = (s) => city.forecast.filter((r) => r.scenario === s).map((r) => r.score);
    $('#risk-more').innerHTML = `
      <h4>Звідки дані за ${month(last.month)}</h4>
      <ul class="plain">${REASONS.map(([k, name]) => `<li><strong>${name}.</strong> ${esc(city.flags[k])} <small>${links((city.sources[k] || []).slice(0, 3))}</small></li>`).join('')}</ul>
      <p class="period-note">Дані станом на ${date(data.dataAsOf)}. Адрес ударів, позицій військових і роботи ППО тут немає навмисно.</p>
      <h4>Припущення на 2027–2028</h4>
      <p>Це розрахунок за нашою моделлю, а не передбачення. Суцільна лінія: війна триває, як у 2026 році. Пунктир: перемир’я починається навесні 2027 року і тримається.</p>
      <div class="chart" id="risk-model"></div>
      <h4>Усі місяці</h4>
      <div class="table-wrap tall"><table><thead><tr><th>Місяць</th><th>Ризик</th><th>Тривоги</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${month(r.month)}</td><td>${n1(r.score)}</td><td>${Math.round(r.raw.alerts_h)} год</td></tr>`).reverse().join('')}</tbody></table></div>`;
    chart($('#risk-model'), {
      series: [['war', 'Без перемир’я', RISE], ['cease', 'З перемир’ям', FALL]].map(([s, name, c]) => ({ name, color: c, dash: s === 'cease', values: get(s) })),
      count: 8, height: 190, ticks: [[0, '2027'], [4, '2028']], aria: `${city.nameUk}: припущення моделі на 2027–2028`,
      label: (i) => `${(i % 4) + 1}-й квартал ${2027 + Math.floor(i / 4)}`,
    });
  };
  root.addEventListener('click', (e) => {
    const b = e.target.closest('.seg button');
    if (!b) return;
    state[b.parentElement.dataset.key] = b.dataset.v;
    paint();
  });
  paint();
}
