import { renderCeasefire } from './ceasefire.js';
import { renderReturn } from './return.js';
import { renderSafety } from './safety.js';
import { initSupport } from './support.js';

const SECTIONS = ['ceasefire', 'safety', 'return'];

function show(name) {
  const target = SECTIONS.includes(name) ? name : 'ceasefire';
  for (const s of SECTIONS) {
    const tab = document.getElementById(`tab-${s}`);
    tab.classList.toggle('active', s === target);
    tab.setAttribute('aria-selected', String(s === target));
    document.getElementById(`panel-${s}`).hidden = s !== target;
  }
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
const draw = async (id, names, render) => {
  const root = document.getElementById(id);
  try {
    render(...await Promise.all(names.map(load)), root);
  } catch (err) {
    console.error(err);
    root.innerHTML = '<div class="card">Дані не завантажилися. Оновіть сторінку.</div>';
  }
};

draw('ceasefire-content', ['ceasefire', 'truces', 'events', 'news'], renderCeasefire);
draw('safety-content', ['safety-index'], renderSafety);
draw('return-content', ['return'], renderReturn);
load('support').then(initSupport).catch(() => initSupport({}));
