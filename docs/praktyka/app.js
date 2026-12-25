// Портал про ТЦК і мобілізацію: маршрути, каталог, картки. Дані лежать у data/*.json
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const RES = {zadovoleno: 'Задоволено', chastkovo: 'Частково', vidmovleno: 'Відмовлено', novyi: 'Новий розгляд'};
const INS = {SC: 'Верховний Суд', AP: 'Апеляція', FI: 'Перша інстанція'};
const CATS = window.CATEGORIES;
let cards = [], sums = {}, meta = {}, byId = new Map();
let st = {q: '', cat: '', res: '', ins: '', yr: '', court: ''};
const dt = d => d.split('-').reverse().join('.');
const norm = s => String(s).toLowerCase().replace(/[’`ʼ]/g, "'");
const chip = r => `<span class="r r-${esc(r)}"><i class="g g-${esc(r)}"></i>${esc(RES[r])}</span>`;
const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c;
const count = (list, r) => list.filter(c => c.result === r).length;

function home() {
  $('field').innerHTML = CATS.map(([k, n]) => {
    const l = cards.filter(c => c.category === k).sort((a, b) => Object.keys(RES).indexOf(a.result) - Object.keys(RES).indexOf(b.result));
    return `<a href="#cat-${k}"><b>${esc(n)}</b><span class="sq${l.length ? '' : ' w'}" role="img" aria-label="${Object.keys(RES).map(r => RES[r] + ': ' + count(l, r)).join(', ')}">${l.map(c => `<i class="g g-${esc(c.result)}"></i>`).join('') || 'картки готуються'}</span></a>`;
  }).join('');
  $('key').innerHTML = Object.entries(RES).map(([r, n]) => `<a href="#catalog" data-r="${r}"><i class="g g-${r}"></i><strong>${count(cards, r)}</strong> ${esc(n.toLowerCase())}</a>`).join('');
}

function opts(id, all, list) { $(id).innerHTML = `<option value="">${all}</option>` + list.map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join(''); }
function setupFilters() {
  opts('f-cat', 'Усі категорії', CATS);
  opts('f-res', 'Будь-який', Object.entries(RES));
  opts('f-ins', 'Усі інстанції', Object.entries(INS).filter(([k]) => cards.some(c => c.instance === k)));
  opts('f-yr', 'Усі роки', [...new Set(cards.map(c => c.date.slice(0, 4)))].sort().reverse().map(y => [y, y]));
  opts('f-court', 'Усі суди', [...new Set(cards.map(c => c.court))].sort((a, b) => a.localeCompare(b, 'uk')).map(y => [y, y]));
}
function pull() { for (const k in st) { const e = $('f-' + k); e.value = st[k]; if (e.value !== st[k]) { st[k] = ''; e.value = ''; } } }
function catalog() {
  pull();
  const words = norm(st.q).split(/\s+/).filter(Boolean);
  const l = cards.filter(c => (!st.cat || c.category === st.cat) && (!st.res || c.result === st.res) && (!st.ins || c.instance === st.ins) && (!st.yr || c.date.startsWith(st.yr)) && (!st.court || c.court === st.court) && words.every(w => c._s.includes(w)));
  $('cnt').textContent = `${l.length} ${plural(l.length, 'рішення', 'рішення', 'рішень')} із ${cards.length}`;
  $('list').innerHTML = l.map(c => `<div class="it"><div>${chip(c.result)}<small>${dt(c.date)}<br>${esc(INS[c.instance])}</small></div><div><h3><a href="#card-${esc(c.id)}">${esc(c.title)}</a></h3><p>${esc(c.decisive)}</p><small>${esc(CATS.find(x => x[0] === c.category)[1])} · справа ${esc(c.case_number)} · ${esc(c.court)}</small></div></div>`).join('') || '<div class="it"><p>Нічого не знайдено. Приберіть один із фільтрів або скоротіть запит.</p></div>';
}

function card(id) {
  const c = byId.get(id);
  if (!c) { $('card').innerHTML = '<h1>Такої картки немає</h1><p><a href="#catalog">Перейти до каталогу</a></p>'; return; }
  const cat = CATS.find(x => x[0] === c.category);
  $('card').innerHTML = `<p><a href="#cat-${esc(c.category)}">${esc(cat[1])}</a></p><h1 style="font-size:clamp(28px,4vw,42px)">${esc(c.title)}</h1><div class="row" style="justify-content:start">${chip(c.result)}<span class="draft">Чернетка, на перевірку адвокатом</span></div>
<div class="cd"><article>
<div class="key1"><h2>Що вирішило справу</h2><p>${esc(c.decisive)}</p>${c.evidence?.length ? `<p style="margin:14px 0 6px;font-size:16px"><strong>Докази й документи, на які спирався суд</strong></p><ul>${c.evidence.map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}</div>
<div><h2>Чого просив позивач</h2><p>${esc(c.asked)}</p></div>
<div><h2>Що вирішив суд</h2><p>${esc(c.result_note)}</p></div>
${c.missing ? `<div><h2>Чого не вистачило</h2><p>${esc(c.missing)}</p></div>` : ''}
<div><h2>Що було далі</h2><p>${esc(c.later)}</p></div>
<div><h2>Цитата з рішення</h2><blockquote>${esc(c.quote)}</blockquote></div>
</article><aside><dl>
<dt>Суд</dt><dd>${esc(c.court)}</dd><dt>Інстанція</dt><dd>${esc(INS[c.instance])}</dd><dt>Дата</dt><dd>${dt(c.date)}</dd><dt>Номер справи</dt><dd>${esc(c.case_number)}</dd>
<dt>Текст рішення</dt><dd><a href="${esc(c.registry_url)}">Відкрити в реєстрі</a>${c.source_url ? `<br><a href="${esc(c.source_url)}">Файл із відкритих даних (RTF)</a>` : ''}</dd>
<dt>Законна сила</dt><dd>${esc(c.force)}</dd><dt>Оскарження</dt><dd>${esc(c.appeal)}</dd>
${c.chain?.length ? `<dt>Інші рішення в цій справі за 2025–2026 роки</dt><dd><ul class="chain">${c.chain.map(x => `<li>${dt(x.date)}, ${esc(x.form.toLowerCase())}<br><a href="https://reyestr.court.gov.ua/Review/${esc(x.id)}">${esc(x.court)}</a></li>`).join('')}</ul></dd>` : ''}
<dt>Звірено з текстом</dt><dd>${dt(c.checked)}</dd></dl></aside></div>`;
}

function cat(k) {
  const t = CATS.find(x => x[0] === k), s = sums[k], l = cards.filter(c => c.category === k);
  if (!t) return catalog();
  const refs = ids => `<span class="refs">${ids.map(i => byId.get(i)).filter(Boolean).map(c => `<a href="#card-${esc(c.id)}"><i class="g g-${esc(c.result)}"></i>${esc(c.case_number)}</a>`).join('')}</span>`;
  const block = (h, a, none) => `<div><h2>${h}</h2>${a?.length ? `<ul class="pts">${a.map(p => `<li><p>${esc(p.text)}</p>${refs(p.cards)}</li>`).join('')}</ul>` : `<p>${none}</p>`}</div>`;
  $('cat').innerHTML = `<h1>${esc(t[1])}</h1><p>${esc(t[2])}</p><div class="key">${Object.entries(RES).map(([r, n]) => `<span class="r r-${r}"><i class="g g-${r}"></i><strong>${count(l, r)}</strong> ${esc(n.toLowerCase())}</span>`).join('')}</div>
<p>Це ${l.length} ${plural(l.length, 'рішення', 'рішення', 'рішень')} з добірки, а не статистика: за цими числами не можна судити про ймовірність результату.</p>
${s ? `<div class="quad" style="margin-top:14px">${block('Що спрацьовує', s.works, 'У добірці таких рішень немає.')}${block('Що не спрацьовує', s.fails, 'У добірці таких рішень немає.')}${block('Які докази вирішують', s.evidence, 'Не встановлено.')}${block('Де суди розходяться', s.diverge, 'У цій добірці розходжень не видно.')}</div>${s.note ? `<p><strong>Чого бракує в добірці.</strong> ${esc(s.note)}</p>` : ''}` : '<p>Висновки готуються.</p>'}
<h2 style="margin-top:14px">Усі рішення категорії</h2><div class="list">${l.map(c => `<div class="it"><div>${chip(c.result)}<small>${dt(c.date)}<br>${esc(INS[c.instance])}</small></div><div><h3><a href="#card-${esc(c.id)}">${esc(c.title)}</a></h3><small>справа ${esc(c.case_number)} · ${esc(c.court)}</small></div></div>`).join('')}</div>`;
}

function route() {
  const h = location.hash.slice(1) || 'home', m = /^(card|cat)-(.+)$/.exec(h);
  const v = m ? m[1] : h.startsWith('method') ? 'method' : ['home', 'catalog', 'about'].includes(h) ? h : 'home';
  if (v === 'home') home(); if (v === 'catalog') catalog(); if (v === 'card') card(m[2]); if (v === 'cat') cat(m[2]);
  if (v === 'method') $('method').innerHTML = h === 'method-en' ? window.METHOD_EN(meta, cards) : window.METHOD_UK(meta, cards);
  if (v === 'about') $('about').innerHTML = window.ABOUT(meta, cards);
  for (const x of ['home', 'catalog', 'card', 'cat', 'method', 'about']) $('v-' + x).hidden = x !== v;
  document.querySelectorAll('header nav a').forEach(a => a.getAttribute('href') === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.querySelector('.more').open = false;
}
addEventListener('hashchange', () => { route(); scrollTo(0, 0); $('main').focus({preventScroll: true}); });

$('qf').addEventListener('submit', e => { e.preventDefault(); st = {q: $('q0').value.trim(), cat: '', res: '', ins: '', yr: '', court: ''}; location.hash = 'catalog'; });
$('key').addEventListener('click', e => { const a = e.target.closest('a'); if (a) st = {q: '', cat: '', res: a.dataset.r, ins: '', yr: '', court: ''}; });
$('flt').addEventListener('input', () => { for (const k in st) st[k] = $('f-' + k).value; catalog(); });
$('flt').addEventListener('submit', e => e.preventDefault());
$('reset').addEventListener('click', () => { for (const k in st) st[k] = ''; catalog(); });

// Вивантаження: на claude.ai через дозвіл «downloads», на звичайному хостингу звичайним посиланням
const files = {csv: ['data/cards.csv', 'sudova-praktyka-mobilizatsiia.csv'], json: ['data/cards.json', 'sudova-praktyka-mobilizatsiia.json']};
const text = {};
for (const k in files) $(k).addEventListener('click', async () => {
  const [u, name] = files[k];
  try {
    if (window.claude?.use) {
      const d = await window.claude.use('downloads');
      if (d) { await d.save({filename: name, data: text[k]}); $('dlmsg').textContent = 'Файл готовий: ' + name; }
      else { await navigator.clipboard.writeText(text[k]); $('dlmsg').textContent = 'Дані скопійовано, вставте їх у таблицю або файл.'; }
    } else { const a = document.createElement('a'); a.href = u; a.download = name; a.click(); }
  } catch { $('dlmsg').textContent = 'Не вдалося зберегти файл. Спробуйте ще раз.'; }
});

// Публічна версія живе всередині «Орієнтира»: data-home на <html> вмикає посилання на нього і блок підтримки
const HOME = document.documentElement.dataset.home;
if (HOME) {
  $('more-t').textContent = 'Орієнтир';
  $('more').innerHTML = `<li><a style="color:var(--link)" href="${esc(HOME)}#safety">Ризик у місті</a></li><li><a style="color:var(--link)" href="${esc(HOME)}#ceasefire">Шанси на перемир’я</a></li><li>Позасудові випадки <small>згодом</small></li><li>Нормативка <small>згодом</small></li><li>Що робити <small>згодом</small></li>`;
  fetch(HOME + 'data/support.json').then(r => r.json()).then(({url}) => { if (/^https:\/\//.test(url || '')) { for (const k of ['support-link', 'support-nav']) $(k).href = url; for (const k of ['support', 'support-nav']) $(k).hidden = false; } }).catch(() => {});
}

const get = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.text(); });
Promise.all([get('data/cards.json'), get('data/summaries.json'), get('data/meta.json'), get('data/cards.csv')]).then(([a, b, c, d]) => {
  text.json = a; text.csv = d;
  cards = JSON.parse(a); sums = JSON.parse(b); meta = JSON.parse(c);
  cards.sort((x, y) => x.date < y.date ? 1 : -1);
  for (const x of cards) { byId.set(x.id, x); x._s = norm([x.title, x.asked, x.decisive, x.result_note, x.missing, x.later, x.topic, (x.evidence || []).join(' '), x.case_number, x.court, x.quote].join(' ')); }
  setupFilters();
  const boot = s => { if (s) st = {...st, ...s}; route(); };
  window.claude?.hot?.snapshot?.(() => st);
  window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
}).catch(() => { $('field').textContent = 'Не вдалося завантажити дані. Оновіть сторінку.'; });
}
