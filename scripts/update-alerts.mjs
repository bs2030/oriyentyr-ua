/**
 * Години повітряної тривоги по містах, помісячно. Джерело: відкритий архів (MIT)
 * https://github.com/Vadimkin/ukrainian-air-raid-sirens-dataset, він оновлюється щодня.
 * Накладені тривоги області, району й міста рахуються один раз. Лише закриті місяці.
 * Запуск: node scripts/update-alerts.mjs [папка з CSV архіву], без папки файли беруться з GitHub.
 */
import { readFile, writeFile } from 'node:fs/promises';

const BASE = 'https://raw.githubusercontent.com/Vadimkin/ukrainian-air-raid-sirens-dataset/main/datasets/';
const FROM = '2022-04'; // березень 2022 в архіві неповний
const CITIES = {
  kyiv: { nameUk: 'Київ', oblast: 'м. Київ', volunteer: 'Київ', place: 'місто Київ' },
  odesa: { nameUk: 'Одеса', oblast: 'Одеська область', raion: 'Одеський район', place: 'Одеський район' },
  kharkiv: { nameUk: 'Харків', oblast: 'Харківська область', raion: 'Харківський район', hromada: 'м. Харків', place: 'місто Харків і Харківський район' },
  lviv: { nameUk: 'Львів', oblast: 'Львівська область', raion: 'Львівський район', place: 'Львівський район' },
  zaporizhzhia: { nameUk: 'Запоріжжя', oblast: 'Запорізька область', raion: 'Запорізький район', hromada: 'м. Запоріжжя', place: 'місто Запоріжжя і Запорізький район' },
};
// Місяці, коли в офіційному архіві діра. Для Києва їх закриває волонтерський ряд: він теж по місту.
const GAP = ['2026-09', '2026-10'];
const VOLUNTEER = [...GAP, '2026-11']; // 1 листопада архів почався лише ввечері
const dir = process.argv[2];
const get = async (f) => (dir ? readFile(`${dir}/${f}`, 'utf8') : fetch(BASE + f).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.text(); }));
const rows = (t) => { const [h, ...l] = t.trim().split(/\r?\n/).map((x) => x.split(',')); return l.map((r) => Object.fromEntries(h.map((k, i) => [k, r[i]]))); };

/** Початок місяця за Києвом у мс UTC. */
const offset = (ms) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Kyiv', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(ms).map((x) => [x.type, Number(x.value)])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - ms; };
const start = (m) => { const [y, k] = m.split('-').map(Number); const u = Date.UTC(y, k - 1, 1); return u - offset(u - 72e5); };
const next = (m) => { const [y, k] = m.split('-').map(Number); return k === 12 ? `${y + 1}-01` : `${y}-${String(k + 1).padStart(2, '0')}`; };

const union = (list) => {
  const out = [];
  for (const [s, e] of list.filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0])) {
    const last = out.at(-1);
    if (last && s <= last[1]) last[1] = Math.max(last[1], e); else out.push([s, e]);
  }
  return out;
};
const span = (r) => [Date.parse(r.started_at.replace(' ', 'T')), Date.parse(r.finished_at.replace(' ', 'T'))];
const inMonth = (iv, m) => {
  const [a, b] = [start(m), start(next(m))];
  const h = iv.reduce((s, [x, y]) => s + Math.max(0, Math.min(y, b) - Math.max(x, a)), 0) / 36e5;
  return { month: m, hours: Math.round(h * 10) / 10, count: iv.filter(([x]) => x >= a && x < b).length };
};

const [official, volunteer] = await Promise.all([get('official_data_uk.csv').then(rows), get('volunteer_data_uk.csv').then(rows)]);
const lastSeen = official.reduce((a, r) => (r.finished_at > a ? r.finished_at : a), '');
const months = [];
for (let m = FROM; start(next(m)) <= Date.parse(lastSeen.replace(' ', 'T')); m = next(m)) months.push(m);
const cities = {};
for (const [id, c] of Object.entries(CITIES)) {
  const own = union(official.filter((r) => r.oblast === c.oblast && (r.level === 'oblast' || (r.level === 'raion' && r.raion === c.raion) || (r.level === 'hromada' && c.hromada && r.hromada.startsWith(c.hromada)))).map(span));
  const city = c.volunteer && union(volunteer.filter((r) => r.region === c.volunteer).map(span));
  cities[id] = { nameUk: c.nameUk, place: c.place, months: months.map((m) => (city && VOLUNTEER.includes(m) ? { ...inMonth(city, m), source: 'eTryvoga' } : GAP.includes(m) ? { month: m, hours: null, count: null } : inMonth(own, m))) };
}
await writeFile('docs/data/alerts.json', `${JSON.stringify({ updatedAt: new Date().toISOString(), archiveUntil: lastSeen, source: { name: 'Відкритий архів повітряних тривог, В. Клименко', url: 'https://github.com/Vadimkin/ukrainian-air-raid-sirens-dataset', license: 'MIT' }, cities })}\n`);
for (const c of Object.values(cities)) console.log(c.nameUk, c.months.slice(-5).map((x) => `${x.month}: ${x.hours ?? 'н/д'} (${x.count ?? '-'})`).join('; '));
