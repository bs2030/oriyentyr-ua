import { chart, date, esc, links, month, n1, trend } from './util.js?v=16';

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
  ['deaths', 'Загиблі', 20, (r) => (r.killed == null ? NODATA : `${r.killed} за місяць`)],
  ['power', 'Світло', 15, (r) => (r.power_lvl ? `важкість відключень ${r.power_lvl} з 4` : 'без помітних відключень')],
  ['water', 'Вода', 10, (r) => (r.water_lvl ? `важкість перебоїв ${r.water_lvl} з 3` : 'без помітних перебоїв')],
  ['heat', 'Опалення', 10, (r) => (r.heat_lvl ? `важкість перебоїв ${r.heat_lvl} з 4` : 'без помітних перебоїв')],
];

// Як факт стає оцінкою від 0 до 10 (ті самі формули, що в scripts/build-safety-input.mjs)
const RULE = {
  strikes: 'Дні з ударами плюс по 3 за кожну масовану атаку. 25 і більше за місяць — це 10.',
  alerts: 'Середній час тривоги за добу. 8 годин і більше — це 10.',
  deaths: 'Кількість загиблих за місяць. 50 і більше — це 10, перші випадки важать найбільше.',
  power: 'Важкість відключень від 0 до 4, кожен рівень — 2,5.',
  water: 'Важкість перебоїв від 0 до 3, рівень 3 — це 10.',
  heat: 'Важкість перебоїв від 0 до 4, кожен рівень — 2,5.',
};
const KEYS = REASONS.map(([k]) => k);
const n2 = (v) => v.toFixed(2).replace('.', ',');
const inIndex = (r) => { const sum = REASONS.reduce((s, [k, , w]) => s + (r[k] == null ? 0 : w), 0); return Object.fromEntries(REASONS.map(([k, , w]) => [k, r[k] == null ? null : (r[k] * w) / sum])); };
/** Бал без показників, даних про які не знайдено. */
const without = (r) => { const use = REASONS.filter(([k]) => r[k] != null && !r.noData.includes(k)); return use.reduce((s, [k, , w]) => s + r[k] * w, 0) / use.reduce((s, [, , w]) => s + w, 0); };

const seg = (key, label, list) => `<div class="seg small" data-key="${key}" role="group" aria-label="${label}">${list.map(([k, n]) => `<button type="button" data-v="${k}">${n}</button>`).join('')}</div>`;

const KIND = { факт: 'Факт із джерела', розрахунок: 'Пораховано з повідомлень', оцінка: 'Наша оцінка' };
/** З чого складається бал міста, для якого є лише один місяць. Чого не знайдено, те в бал не входить. */
export const breakdown = (city) => {
  const last = city.historical.at(-1);
  const pts = inIndex(last);
  const peak = Math.max(...KEYS.map((k) => pts[k] ?? 0));
  const known = REASONS.filter(([k]) => pts[k] != null);
  const all = known.reduce((s, [, , w]) => s + w, 0);
  return `<h3 class="card-title">З чого складається ${n1(last.score)}</h3>
    <p>Формула та сама, що для інших міст.${known.length < 6 ? ` Знайдено ${known.length} з 6 показників, тому бал пораховано лише за ними і він менш точний.` : ''}</p>
    <ul class="why">${REASONS.map(([k, name, share, say]) => `<li><b>${name}</b><b class="pts">${pts[k] == null ? NODATA : `+${n2(pts[k])}`}</b>${pts[k] == null ? '' : `<i class="ptsbar"><u style="width:${(pts[k] / peak) * 100}%"></u></i>`}
      <p>${pts[k] == null ? '' : `${city.atLeast.includes(k) ? 'щонайменше ' : ''}${esc(say(last.raw))}<br><small>Оцінка ${n1(last[k])} × вага ${Math.round((share / all) * 100)}%.</small>`}</p>
      <details><summary>Звідки це і чи точно</summary><p>${pts[k] == null ? '' : `<strong>${esc(KIND[last.basis[k]] ?? last.basis[k])}.</strong> `}${esc(city.flags[k] ?? '')}</p><p>${RULE[k]}</p><p><small>${links(city.sources[k] || [])}</small></p></details></li>`).join('')}</ul>
    <p class="sum">${known.map(([k]) => n2(pts[k])).join(' + ')} = <b>${n1(last.score)}</b></p>`;
};

/** Зведення: усі міста за один і той самий місяць, від найнебезпечнішого. */
export const renderSummary = (data, root) => {
  const all = Object.entries(data.cities).map(([id, c]) => ({ id, name: c.nameUk, last: c.historical.at(-1) })).filter((c) => c.last);
  const at = all.map((c) => c.last.month).sort()[0];
  const rows = all.map((c) => ({ ...c, last: data.cities[c.id].historical.find((r) => r.month === at) })).filter((c) => c.last).sort((a, b) => b.last.score - a.last.score);
  const known = (r) => KEYS.filter((k) => r[k] != null && !r.noData.includes(k)).length;
  // Різниця до 0,5 бала менша за похибку даних, тому такі міста називаємо разом.
  const top = rows.filter((r) => rows[0].last.score - r.last.score < 0.5);
  const low = rows.at(-1);
  root.innerHTML = `<article class="card">
    <h2 class="card-title">Де небезпечніше: ${month(at)}</h2>
    <p>Найнебезпечніше: <b>${top.map((r) => esc(r.name)).join(' і ')}</b>. Найспокійніше з п’яти міст: <b>${esc(low.name)}</b>. Що вищий бал, то небезпечніше.</p>
    <table class="cities-table"><thead><tr><th>Місто</th><th>Бал</th><th>Удари</th><th>Тривоги</th><th>Загиблі</th></tr></thead><tbody>${rows.map(({ id, name, last }) => `<tr>
      <td><a href="#${id}">${esc(name)}</a></td>
      <td><b>${n1(last.score)}</b>${known(last) < 6 ? '*' : ''}<i class="ptsbar"><u style="width:${last.score * 10}%"></u></i></td>
      ${['strikes', 'alerts', 'deaths'].map((k) => `<td>${last[k] == null || last.noData.includes(k) ? NODATA : n1(last[k])}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <p class="period-note">Усі цифри в таблиці — бали від 0 до 10. Загальний бал однаково рахуємо для всіх міст: удари, тривоги, загиблі, світло, вода, опалення. Натисніть на місто, щоб побачити розрахунок і джерела.${rows.some((r) => known(r.last) < 6) ? ' * Знайдено не всі шість показників.' : ''} Дані зібрано ${date(data.dataAsOf)}. Це порівняння за один місяць, а не гарантія безпеки.</p>
  </article>`;
};

/** Одне місто — одна вкладка: цифра, графік, чому так, роки. */
export const renderCity = (cityId) => (data, root) => {
  const state = { view: 'risk', period: '12' };
  root.innerHTML = `
  <article class="card hero">
    <div id="risk-head-${cityId}"></div>
    ${seg('view', 'Що показати', Object.entries(VIEWS).map(([k, v]) => [k, v.name]))}
    <div class="chart" id="risk-chart-${cityId}"></div>
    ${seg('period', 'Період', PERIODS)}
    <p class="period-note" id="risk-period-${cityId}"></p>
  </article>
  <article class="card" id="risk-why-${cityId}"></article>
  <article class="card"><h3 class="card-title" id="years-title-${cityId}"></h3><div class="years" id="risk-years-${cityId}"></div></article>
  <details class="card more"><summary>Детальніше: усі місяці, припущення на 2027–2028</summary><div id="risk-more-${cityId}"></div></details>`;
  const $ = (id) => root.querySelector(`${id}-${cityId}`);

  const paint = () => {
    const city = data.cities[cityId];
    const inCity = CITY[cityId][1];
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

    const [cNow, cWas] = [inIndex(last), inIndex(prev)];
    const why = REASONS.map(([k, name, share, say]) => {
      const known = !last.noData.includes(k) && !prev.noData.includes(k);
      return { k, name, share, now: say(last.raw), was: prev.noData.includes(k) ? NODATA : say(prev.raw), pts: cNow[k], diff: cNow[k] - cWas[k], known };
    });
    const peakPts = Math.max(...why.map((w) => w.pts));
    const mover = why.filter((w) => w.known && Math.sign(w.diff) === Math.sign(d)).sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff)).slice(0, 2).map((w) => w.name.toLowerCase());
    const kinds = KEYS.map((k) => last.basis[k]);
    const exact = kinds.filter((x) => x === 'факт').length;
    const prevGap = prev.noData.length ? ` За ${month(prev.month)} не знайдено даних: ${prev.noData.map((k) => REASONS.find((r) => r[0] === k)[1].toLowerCase()).join(', ')}. У формулі там стоїть 0, тому ${n1(prev.score)} занижено: без цього показника було б ${n1(without(prev))}.` : '';
    $('#risk-why').innerHTML = `
      <h3 class="card-title">З чого складається ${n1(last.score)}</h3>
      <p>Шість показників. Кожен має оцінку від 0 до 10 і свою вагу. ${mover.length ? `Найбільше змінили індекс: ${mover.join(' і ')}.` : ''}</p>
      <ul class="why">${why.map((w) => `<li><b>${w.name}</b><b class="pts">+${n2(w.pts)}</b><i class="ptsbar"><u style="width:${(w.pts / peakPts) * 100}%"></u></i>
        <p>${esc(w.now)}<br><small>Оцінка ${n1(last[w.k])} × вага ${w.share}%. Місяць тому: ${esc(w.was)}${w.known && Math.abs(w.diff) >= 0.05 ? `, <span style="color:${w.diff > 0 ? RISE : FALL}">${w.diff > 0 ? '▲ +' : '▼ −'}${n2(Math.abs(w.diff))} до індексу</span>` : ''}</small></p>
        <details><summary>Звідки це і чи точно</summary><p><strong>${esc(({ факт: 'Факт із джерела', розрахунок: 'Пораховано з повідомлень', оцінка: 'Наша оцінка' })[last.basis[w.k]] ?? last.basis[w.k])}.</strong> ${esc(city.flags[w.k])}</p><p>${RULE[w.k]}</p><p><small>${links(city.sources[w.k] || [])}</small></p></details></li>`).join('')}</ul>
      <p class="sum">${why.map((w) => n2(w.pts)).join(' + ')} = <b>${n1(last.score)}</b></p>
      <div class="trust"><strong>Наскільки це точно.</strong> Точних фактів: ${exact} з 6. Решту пораховано з повідомлень або оцінено нами.${cityId === 'odesa' ? ' Години тривог за вересень і жовтень 2026 — наша оцінка: в архіві діра.' : ''}${prevGap}${prev.month === '2026-10' ? ' Дані за кінець жовтня неповні.' : ''}</div>`;

    const years = {};
    for (const r of rows) (years[r.month.slice(0, 4)] ??= []).push(view.get(r));
    const avg = Object.entries(years).map(([y, v]) => [y, v.reduce((a, b) => a + b, 0) / v.length, v.length]);
    const peak = Math.max(...avg.map((a) => a[1]));
    $('#years-title').textContent = `${CITY[cityId][0]} по роках: ${state.view === 'risk' ? 'середній ризик' : 'годин тривог за місяць'}`;
    $('#risk-years').innerHTML = avg.map(([y, v, n], i) => {
      const up = i && v > avg[i - 1][1];
      return `<div class="year"><span>${y}</span><i style="width:${(v / peak) * 100}%;background:${!i ? '#94a3b8' : up ? RISE : FALL}"></i><b>${state.view === 'risk' ? n1(v) : Math.round(v)}${i ? ` <em style="color:${up ? RISE : FALL}">${up ? '▲' : '▼'}</em>` : ''}</b>${n < 12 ? `<small>${n} міс.</small>` : ''}</div>`;
    }).join('');

    const get = (s) => city.forecast.filter((r) => r.scenario === s).map((r) => r.score);
    $('#risk-more').innerHTML = `
      <p class="period-note">Дані станом на ${date(data.dataAsOf)}. Адрес ударів, позицій військових і роботи ППО тут немає навмисно.</p>
      <h4>Припущення на 2027–2028</h4>
      <p>Це розрахунок за нашою моделлю, а не передбачення. Суцільна лінія: війна триває, як у 2026 році. Пунктир: перемир’я починається навесні 2027 року і тримається.</p>
      <div class="chart" id="risk-model-${cityId}"></div>
      <h4>Усі місяці: індекс і шість оцінок</h4>
      <p class="period-note">«Н/д» — даних не знайдено, у формулі це 0. <a href="data/safety-index.json" download>Завантажити всі дані</a></p>
      <div class="table-wrap tall"><table><thead><tr><th>Місяць</th><th>Індекс</th>${REASONS.map(([, n]) => `<th>${n}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr><td>${month(r.month)}</td><td><b>${n1(r.score)}</b></td>${KEYS.map((k) => `<td>${r.noData.includes(k) ? 'н/д' : n1(r[k])}</td>`).join('')}</tr>`).reverse().join('')}</tbody></table></div>`;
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
};
