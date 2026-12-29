import { date, link, month, n1, trend } from './util.js?v=16';
import { breakdown } from './safety.js?v=17';

const IN = { kharkiv: 'У Харкові', lviv: 'У Львові', zaporizhzhia: 'У Запоріжжі' };
const RISE = '#c2410c';
const FALL = '#15803d';
const h = (v) => `${Math.round(v)} год`;
const daily = (r) => { const [y, m] = r.month.split('-').map(Number); return (r.hours / new Date(y, m, 0).getDate()).toFixed(1).replace('.', ','); };

/** Місто, де бал є лише за останній місяць, а за попередні роки — тільки тривоги. */
export const renderAlerts = (id) => (data, index, root) => {
  const risk = index.cities[id];
  const now = risk.historical.at(-1);
  const city = data.cities[id];
  const known = city.months.filter((r) => r.hours != null);
  const last = known.at(-1);
  const yearAgo = known.find((r) => r.month === `${Number(last.month.slice(0, 4)) - 1}${last.month.slice(4)}`);
  const more = yearAgo && last.hours > yearAgo.hours;
  const part = known.slice(-25).filter((r) => !yearAgo || r.month >= yearAgo.month);
  const years = Object.entries(Object.groupBy ? Object.groupBy(known, (r) => r.month.slice(0, 4)) : known.reduce((o, r) => { (o[r.month.slice(0, 4)] ??= []).push(r); return o; }, {}))
    .map(([y, l]) => [y, l.reduce((s, r) => s + r.hours, 0) / l.length, l.length]);
  const peak = Math.max(...years.map((y) => y[1]));
  root.innerHTML = `
  <article class="card hero">
    <p class="hero-num">${n1(now.score)} <small>з 10</small></p>
    <p class="hero-label">Індекс ризику за ${month(now.month)}</p>
    <p class="hero-text">Що вища цифра, то небезпечніше. Бал за попередні місяці ще не пораховано, тому динаміки ризику немає.</p>
  </article>
  <article class="card">${breakdown(risk)}</article>
  <article class="card">
    <h3 class="card-title">Години тривог: ${month(last.month)}</h3>
    <p><b>${Math.round(last.hours)} годин.</b> Це в середньому ${daily(last)} години на добу, ${last.count} тривог.${yearAgo ? ` Рік тому було ${h(yearAgo.hours)} <b style="color:${more ? RISE : FALL}">${more ? '▲ більше' : '▼ менше'} тепер</b>.` : ''}</p>
    <div class="chart" id="al-${id}"></div>
    <p class="period-note">За вересень і жовтень 2026 даних немає: архів тоді не працював.</p>
  </article>
  <article class="card"><h3 class="card-title">${city.nameUk} по роках: годин тривог за місяць</h3>
    <div class="years">${years.map(([y, v, n], i) => `<div class="year"><span>${y}</span><i style="width:${(v / peak) * 100}%;background:${!i ? '#94a3b8' : v > years[i - 1][1] ? RISE : FALL}"></i><b>${Math.round(v)}</b>${n < 12 ? `<small>${n} міс.</small>` : ''}</div>`).join('')}</div>
    <p class="period-note">Рахуємо ${city.place}. До грудня 2025 тривогу оголошували на всю область, тепер по районах, тому давні роки з новими порівнюйте обережно.</p>
    <p class="period-note">Джерело: ${link(data.source)}, дані до ${date(data.archiveUntil)}.</p></article>`;
  trend(root.querySelector(`#al-${id}`), { labels: part.map((r) => month(r.month)), values: part.map((r) => r.hours), color: part.at(-1).hours > part[0].hours ? RISE : FALL, xs: part.map((r) => Date.parse(`${r.month}-01`)), fmt: h });
};
