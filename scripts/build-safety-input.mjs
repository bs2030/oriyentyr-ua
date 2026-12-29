/**
 * Збирає data-sources/safety-input.json з помісячних CSV автора.
 * Формули й ваги — з дашбордів автора, без змін. Порожнє значення лишається «немає даних».
 * Запуск: npm run build:safety, потім npm run update:safety
 */
import fs from 'node:fs/promises';

const W = { alerts: 0.2, strikes: 0.25, deaths: 0.2, power: 0.15, water: 0.1, heat: 0.1 };
const RAW = ['alerts_n', 'alerts_h', 'attack_days', 'massive', 'killed', 'injured', 'power_lvl', 'power_h', 'water_lvl', 'heat_lvl', 'heat_buildings'];
const BASIS = { alerts: 'alerts_basis', strikes: 'strikes_basis', deaths: 'killed_basis', power: 'power_basis', water: 'water_basis', heat: 'heat_basis' };
const num = (v) => (v === '' || v == null ? null : Number(v));
const r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);

function parseCsv(text) {
  const [head, ...rows] = text.trim().split('\n').map((line) => line.split(','));
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

export function score(r) {
  const [y, m] = r.month.split('-').map(Number);
  const dim = new Date(y, m, 0).getDate();
  const days = Number(r.days);
  const [h, ad, ma, k, pw, wt, ht] = ['alerts_h', 'attack_days', 'massive', 'killed', 'power_lvl', 'water_lvl', 'heat_lvl'].map((f) => num(r[f]));
  const p = {
    alerts: h == null ? null : Math.min(10, h / days / 0.8),
    strikes: r.siege === '1' ? 10 : ad == null ? null : Math.min(10, ((ad + 3 * (ma || 0)) * 30) / days / 2.5),
    deaths: k == null ? null : Math.min(10, (10 * Math.log(1 + (k * dim) / days)) / Math.log(51)),
    power: pw == null ? null : pw * 2.5,
    water: wt == null ? null : (wt / 3) * 10,
    heat: ht == null ? null : ht * 2.5,
  };
  const keys = Object.keys(W).filter((x) => p[x] != null);
  const total = keys.reduce((s, x) => s + W[x] * p[x], 0) / keys.reduce((s, x) => s + W[x], 0);
  return { ...Object.fromEntries(Object.entries(p).map(([a, b]) => [a, r1(b)])), score: r1(total) };
}

async function main() {
  const json = async (f) => JSON.parse(await fs.readFile(`data-sources/${f}`, 'utf8'));
  const [sources, forecast] = await Promise.all([json('safety-sources.json'), json('safety-forecast.json')]);
  const cities = {};
  for (const city of ['kyiv', 'odesa', 'kharkiv', 'lviv', 'zaporizhzhia']) {
    const rows = parseCsv(await fs.readFile(`data-sources/${city}_monthly.csv`, 'utf8'));
    cities[city] = {
      historical: rows.map((r) => {
        const noData = [r.killed_basis === 'не знайдено' && 'deaths', r.strikes_basis === 'не знайдено' && 'strikes'].filter(Boolean);
        const hide = { killed: 'deaths', attack_days: 'strikes', massive: 'strikes' };
        return {
          month: r.month,
          ...score(r),
          noData,
          raw: Object.fromEntries(RAW.map((f) => [f, noData.includes(hide[f]) ? null : num(r[f])])),
          basis: Object.fromEntries(Object.entries(BASIS).map(([a, b]) => [a, r[b]])),
        };
      }),
      forecast: !forecast.quarterly[city] ? [] : ['war', 'cease'].flatMap((scenario) =>
        forecast.quarterly[city][scenario].map((s, i) => {
          const [y, q] = forecast.quarterly.quarters[i].split('-').map(Number);
          return { month: `${y}-${String(q * 3 - 2).padStart(2, '0')}`, scenario, score: s };
        })
      ),
      forecastYearly: forecast.yearly[city] ?? null,
      ...sources[city],
    };
  }
  const out = {
    source: 'Методика та дані автора проєкту',
    dataAsOf: '2026-12-29',
    forecastMade: forecast.made,
    methodology: { summary: 'Бал 0–10: удари 25%, тривоги 20%, загиблі 20%, світло 15%, вода 10%, опалення 10%. Що вищий бал, то небезпечніше.' },
    cities,
  };
  await fs.writeFile('data-sources/safety-input.json', JSON.stringify(out, null, 1) + '\n');
  console.log('[safety-input]', Object.entries(cities).map(([c, v]) => `${c}: ${v.historical.length} міс., останній ${v.historical.at(-1).month} = ${v.historical.at(-1).score}`).join('; '));
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
