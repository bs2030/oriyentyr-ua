import { chart, esc, links, month, n1, sign, date } from './util.js';

const COLOR = { kyiv: '#257de0', odesa: '#f47230' };
const PARAMS = [['score', 'Загальний бал'], ['alerts', 'Тривоги'], ['strikes', 'Удари'], ['deaths', 'Загиблі'], ['power', 'Світло'], ['water', 'Вода'], ['heat', 'Опалення']];
const value = (r, k) => (r.noData.includes(k) ? null : r[k]);
const plain = (v, d = 0) => (v == null ? 'немає даних' : v.toFixed(d).replace('.', ','));
const RAW = {
  alerts: (r) => `${plain(r.alerts_n)} тривог, ${plain(r.alerts_h, 1)} год`,
  strikes: (r) => `днів з ударами: ${plain(r.attack_days)}, масованих атак: ${plain(r.massive)}`,
  deaths: (r) => `загиблих: ${plain(r.killed)}`,
  power: (r) => `рівень ${plain(r.power_lvl)} з 4, у середньому ${plain(r.power_h, 1)} год без світла на добу`,
  water: (r) => `рівень ${plain(r.water_lvl)} з 3`,
  heat: (r) => `рівень ${plain(r.heat_lvl)} з 4, до ${plain(r.heat_buildings)} будинків`,
};

/** Останній закритий місяць, попередній і той самий торік */
export function summary(city) {
  const h = city.historical;
  const last = h.at(-1);
  const yearAgo = `${Number(last.month.slice(0, 4)) - 1}${last.month.slice(4)}`;
  return { last, prev: h.at(-2), year: h.find((r) => r.month === yearAgo) };
}

export function renderSafety(data, root) {
  const C = [['kyiv', data.cities.kyiv], ['odesa', data.cities.odesa]];
  const S = Object.fromEntries(C.map(([k, c]) => [k, summary(c)]));
  const { last, prev, year } = S.kyiv;
  root.innerHTML = `
  <article class="card">
    <h3 class="card-title">Останній закритий місяць: ${month(last.month)}</h3>
    <p class="lead">Бал від 0 до 10: що вищий, то небезпечніше.</p>
    <div class="table-wrap"><table><thead><tr><th>Місто</th><th>${month(last.month)}</th><th>${month(prev.month)}</th><th>${month(year.month)}</th></tr></thead><tbody>
    ${C.map(([k, c]) => `<tr><td><strong>${esc(c.nameUk)}</strong></td><td class="num">${n1(S[k].last.score)}</td>${[S[k].prev, S[k].year].map((r) => `<td><span class="num">${n1(r.score)}</span><br><small>${sign(S[k].last.score - r.score)} відтоді</small></td>`).join('')}</tr>`).join('')}
    </tbody></table></div>
    <p class="note-box">Жовтень 2026 неповний: удари й загиблих пораховано до 27.10. У Києві пізніше знайдено ще атаки 29–31 жовтня, з ними бал був би 8,3, а не 8,2. В Одесі за 28–31 жовтня немає даних.</p>
  </article>
  <article class="card">
    <h3 class="card-title">З 2022 року</h3>
    <div class="chips" id="safety-pick" role="group" aria-label="Показник на графіку">${PARAMS.map(([k, n]) => `<button type="button" class="chip" data-k="${k}">${n}</button>`).join('')}</div>
    <div class="legend"><span><i style="background:${COLOR.kyiv}"></i>Київ</span><span><i style="background:${COLOR.odesa}"></i>Одеса</span></div>
    <div class="chart" id="safety-chart"></div>
    <p class="meta-row">Лютий 2022 — ${month(last.month)}. Розрив лінії — немає даних. Джерело: ${esc(data.source)}, станом на ${date(data.dataAsOf)}</p>
    <details><summary>Усі місяці таблицею</summary><div class="table-wrap tall"><table><thead><tr><th>Місяць</th><th>Київ</th><th>Одеса</th></tr></thead><tbody>${C[0][1].historical.map((r, i) => `<tr><td>${month(r.month)}</td><td>${n1(r.score)}</td><td>${n1(C[1][1].historical[i].score)}</td></tr>`).reverse().join('')}</tbody></table></div></details>
  </article>
  <article class="card">
    <h3 class="card-title">Шість показників за ${month(last.month)}</h3>
    <div class="six">${PARAMS.slice(1).map(([k, n]) => `<section><h4>${n}</h4><div class="six-row">${C.map(([key, c]) => {
      const r = S[key].last;
      return `<div><strong>${esc(c.nameUk)}</strong> <span class="num">${n1(value(r, k))}</span> <small>(${esc(r.basis[k])})</small><p>${esc(RAW[k](r.raw))}</p><small>${esc(c.flags[k])}<br>${links((c.sources[k] || []).slice(0, 3))}</small></div>`;
    }).join('')}</div></section>`).join('')}</div>
  </article>
  <article class="card">
    <h3 class="card-title">2027–2028: припущення моделі, а не передбачення</h3>
    <p class="lead">Модель автора від ${date(data.forecastMade)} бере тренди й сезонність 2022–2026 років. «Без перемир’я»: війна триває приблизно як у 2026 році. «З перемир’ям»: воно починається з другого кварталу 2027 року і тримається. Якщо припущення не справдяться, цифри теж. Листопад 2026 у модель не входив.</p>
    <div class="table-wrap"><table><thead><tr><th>Місто, рік</th><th>Без перемир’я</th><th>З перемир’ям</th></tr></thead><tbody>${C.flatMap(([, c]) => ['2027', '2028'].map((y) => `<tr><td><strong>${esc(c.nameUk)}, ${y}</strong></td>${['war', 'cease'].map((s) => { const [lo, b, hi] = c.forecastYearly[y][s]; return `<td><span class="num">${n1(b)}</span><br><small>${n1(lo)}–${n1(hi)}</small></td>`; }).join('')}</tr>`)).join('')}</tbody></table></div>
    <div class="two">${C.map(([k, c]) => `<div><h4>${esc(c.nameUk)} по кварталах</h4><small>Суцільна лінія — без перемир’я, пунктир — з перемир’ям</small><div class="chart" id="fc-${k}"></div></div>`).join('')}</div>
    <p class="note-box">Квартальний графік «без перемир’я» побудовано на вищому темпі осені 2026 року, тому він вищий за річну оцінку. У моделі автора є ще два сценарії: ескалація і часткові угоди.</p>
  </article>
  <article class="card">
    <h3 class="card-title">Методика і відомі розбіжності</h3>
    <p>${esc(data.methodology.summary)}</p>
    <ul class="plain">
      <li><strong>Одеса, тривоги.</strong> Для листопада стоїть оцінка 180 годин, а відкритий архів за 2–30 листопада дає 89. Тоді бал був би 6,4, а не 7,1.</li>
      <li><strong>Одеса, загиблі.</strong> Де повідомлень не знайдено, сторінка пише «немає даних», але формула автора рахує такі місяці як 0. Тому їхній загальний бал може бути занижений: для жовтня 2026 вийшло б 4,1 замість 3,3.</li>
      <li><strong>Одеса, удари.</strong> У даних 8 днів за листопад, у повідомленнях знайдено щонайменше 10.</li>
      <li><strong>Київ, світло й опалення.</strong> 9,5 години без світла на добу і 2400 будинків без тепла підтвердити не вдалося.</li>
    </ul>
    <p class="note-box">Адрес ударів, позицій військових і роботи ППО тут немає навмисно. Бал не є гарантією безпеки.</p>
  </article>`;

  const show = (k) => {
    root.querySelectorAll('#safety-pick button').forEach((b) => { b.classList.toggle('active', b.dataset.k === k); b.setAttribute('aria-pressed', b.dataset.k === k); });
    const rows = C[0][1].historical;
    const box = root.querySelector('#safety-chart');
    const fresh = box.cloneNode(false);
    box.replaceWith(fresh);
    chart(fresh, {
      series: C.map(([key, c]) => ({ name: c.nameUk, color: COLOR[key], values: c.historical.map((r) => value(r, k)) })),
      count: rows.length, label: (i) => month(rows[i].month), aria: `${PARAMS.find((p) => p[0] === k)[1]} по місяцях, Київ і Одеса`,
      ticks: rows.flatMap((r, i) => (r.month.endsWith('-01') ? [[i, r.month.slice(0, 4)]] : [])),
    });
  };
  root.querySelector('#safety-pick').addEventListener('click', (e) => e.target.dataset.k && show(e.target.dataset.k));
  show('score');
  for (const [k, c] of C) {
    const get = (s) => c.forecast.filter((r) => r.scenario === s);
    chart(root.querySelector(`#fc-${k}`), {
      series: [['war', 'Без перемир’я'], ['cease', 'З перемир’ям']].map(([s, name]) => ({ name, color: COLOR[k], dash: s === 'cease', values: get(s).map((r) => r.score) })),
      count: 8, height: 190, ticks: [[0, '2027'], [4, '2028']], aria: `${c.nameUk}: припущення моделі на 2027–2028`,
      label: (i) => `${(i % 4) + 1}-й квартал ${2027 + Math.floor(i / 4)}`,
    });
  }
}
