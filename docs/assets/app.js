import { renderCeasefire } from './ceasefire.js?v=16';
import { renderCity, renderSummary } from './safety.js?v=17';
import { renderReturn } from './return.js?v=16';
import { renderAlerts } from './alerts.js?v=17';
import { date, month } from './util.js?v=16';
import { initSupport } from './support.js?v=16';

const SECTIONS = ['ceasefire', 'kyiv', 'odesa', 'kharkiv', 'lviv', 'zaporizhzhia', 'return'];

function show(name) {
  const target = SECTIONS.includes(name) ? name : name === 'safety' ? 'kyiv' : 'ceasefire';
  for (const s of SECTIONS) {
    const tab = document.getElementById(`tab-${s}`);
    tab.classList.toggle('active', s === target);
    tab.setAttribute('aria-selected', String(s === target));
    if (s === target) tab.parentElement.scrollTo({ left: tab.offsetLeft - 60 });
    document.getElementById(`panel-${s}`).hidden = s !== target;
  }
  document.getElementById('city-docs').hidden = target === 'ceasefire' || target === 'return';
  scrollTo(0, 0);
}

for (const s of SECTIONS) {
  document.getElementById(`tab-${s}`).addEventListener('click', () => { history.replaceState(null, '', `#${s}`); show(s); });
}
addEventListener('hashchange', () => show(location.hash.slice(1)));
show(location.hash.slice(1));

const load = (name) => fetch(`data/${name}.json`, { cache: 'no-cache' }).then((r) => {
  if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`);
  return r.json();
});
/** Свіжу стрічку щогодини пише автозапуск у гілку news-data; якщо вона недоступна, беремо файл сайту. */
const NEWS = 'https://raw.githubusercontent.com/bs2030/oriyentyr-ua/news-data/news.json';
const loadNews = () => fetch(NEWS, { signal: AbortSignal.timeout(5000) }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))).catch(() => load('news'));
const draw = async (id, names, render) => {
  const root = document.getElementById(id);
  try {
    render(...await Promise.all(names.map((n) => (n === 'news' ? loadNews() : load(n)))), root);
  } catch (err) {
    console.error(err);
    root.innerHTML = '<div class="card">Дані не завантажилися. Оновіть сторінку.</div>';
  }
};

/** Рядок угорі: коли що оновлено. Дати беремо з даних, а не з часу відкриття сторінки. */
Promise.all([load('ceasefire'), loadNews(), load('safety-index')]).then(([c, n, s]) => {
  const at = new Intl.DateTimeFormat('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' }).format(new Date(n.updatedAt));
  const el = document.getElementById('updated');
  el.innerHTML = `<b>Оновлено.</b> <span>Новини: ${at}</span> <span>Індекс перемир’я: ${date(c.index.date)}</span> <span>Безпека міст: за ${month(s.cities.kyiv.historical.at(-1).month)}</span>`;
  el.hidden = false;
}).catch(console.error);

draw('ceasefire-content', ['ceasefire', 'truces', 'events', 'news'], renderCeasefire);
draw('summary-content', ['safety-index'], renderSummary);
draw('kyiv-content', ['safety-index'], renderCity('kyiv'));
draw('odesa-content', ['safety-index'], renderCity('odesa'));
for (const id of ['kharkiv', 'lviv', 'zaporizhzhia']) draw(`${id}-content`, ['alerts', 'safety-index'], renderAlerts(id));
draw('return-content', ['return'], renderReturn);
load('support').then(initSupport).catch(() => initSupport({}));
