import { renderSafety as drawSafety, summary } from './safety.js';
import { headline, renderCeasefire } from './ceasefire.js';
import { renderReturn } from './return.js';
import { initSupport } from './support.js';
import { month, monthIn, n1, versus } from './util.js';

const SECTIONS = ['safety', 'ceasefire', 'return'];

const state = {
  activeSection: 'ceasefire',
  data: {
    safety: null,
    markets: null,
    ceasefire: null,
    events: null,
    truces: null,
  },
};

function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(d);
}

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function setSection(name, pushHash = true) {
  const target = SECTIONS.includes(name) ? name : 'ceasefire';
  state.activeSection = target;

  for (const s of SECTIONS) {
    const btn = document.getElementById(`tab-${s}`);
    const panel = document.getElementById(`panel-${s}`);
    const isActive = s === target;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
    panel.hidden = !isActive;
  }

  if (pushHash && window.location.hash !== `#${target}`) {
    history.replaceState(null, '', `#${target}`);
  }
}

function initTabs() {
  for (const s of SECTIONS) {
    document.getElementById(`tab-${s}`).addEventListener('click', () => setSection(s));
  }
  const initial = window.location.hash.replace('#', '');
  setSection(SECTIONS.includes(initial) ? initial : 'ceasefire', false);
  window.addEventListener('hashchange', () => {
    const h = window.location.hash.replace('#', '');
    if (SECTIONS.includes(h)) setSection(h, false);
  });
}

/* ==================== SECTION 1: SAFETY INDEX ==================== */
function renderSafety() {
  const data = state.data.safety;
  const container = document.getElementById('safety-content');
  const updatedEl = document.getElementById('safety-updated');
  if (!data || data.status !== 'ready') {
    container.innerHTML = '<div class="card">Даних індексу безпеки немає.</div>';
    return;
  }
  updatedEl.textContent = `Дані станом на ${fmtDate(data.dataAsOf)}`;
  drawSafety(data, container);
}

function renderTopCards() {
  const { safety, ceasefire } = state.data;
  const cards = [];
  if (ceasefire) {
    const h = headline(ceasefire);
    cards.push(`<a class="top-card" href="#ceasefire"><span>Перемир’я від 10 днів до кінця 2027 року</span><b>${h.value}</b><small>${h.changes.map(escapeHtml).join('<br>')}<br>Дані Polymarket станом на ${h.date}</small></a>`);
  }
  if (safety?.status === 'ready') {
    for (const city of Object.values(safety.cities)) {
      const { last, prev, year } = summary(city);
      cards.push(`<a class="top-card" href="#safety"><span>${escapeHtml(city.nameUk)}: рівень небезпеки</span><b>${n1(last.score)} <i>з 10</i></b><small>${versus(last.score - prev.score)} у ${monthIn(prev.month)}<br>${versus(last.score - year.score)} у ${monthIn(year.month)}<br>За ${month(last.month)}${city.nameUk === 'Одеса' ? '. Тривоги — оцінка' : ''}</small></a>`);
    }
  }
  document.getElementById('top-cards').innerHTML = cards.join('');
}

/* ==================== SECTION 2: CEASEFIRE MARKETS ==================== */
function renderMarkets() {
  const data = state.data.markets;
  const container = document.getElementById('markets-content');
  const newsEl = document.getElementById('news-block');
  const updatedEl = document.getElementById('markets-updated');

  if (!data) {
    container.innerHTML = '<div class="card">Не вдалося завантажити дані ринків прогнозів.</div>';
    return;
  }

  updatedEl.textContent = `Автознімок ринків: ${fmtDateTime(data.updatedAt)}`;

  const parts = [];

  // 1. Polymarket
  const pm = data.polymarket;
  const pmActiveEvents = (pm?.events || []).filter((e) => !e.closed && e.markets.length > 0);
  const pmClosedEvents = (pm?.events || []).filter((e) => e.closed);

  parts.push(`
    <article class="card">
      <div class="card-header">
        <h3 class="card-title">Polymarket — ринки щодо перемир’я та мирної угоди</h3>
        <a class="source-badge" href="${escapeHtml(pm?.sourceUrl || 'https://polymarket.com')}" target="_blank" rel="noopener">Polymarket ↗</a>
      </div>
      <div class="market-list">
        ${pmActiveEvents
          .map((ev) =>
            ev.markets
              .map(
                (m) => `
            <div class="market-row">
              <div class="market-top">
                <span class="market-q">${escapeHtml(m.question)}</span>
                <span class="market-pct">${m.probabilityPct}%</span>
              </div>
              <div class="prob-bar" aria-hidden="true">
                <div class="prob-fill" style="width:${Math.max(2, Math.min(100, m.probabilityPct))}%"></div>
              </div>
              <div class="market-foot">
                <span>Оновлено: ${fmtDateTime(ev.updatedAt)} · Дедлайн: ${fmtDate(m.endDate)}</span>
                <a href="${escapeHtml(m.sourceUrl)}" target="_blank" rel="noopener">Відкрити на Polymarket ↗</a>
              </div>
            </div>
          `
              )
              .join('')
          )
          .join('')}
      </div>
      ${
        pmClosedEvents.length
          ? `<p class="note-box"><strong>Архівний ринок:</strong> ${pmClosedEvents
              .map(
                (e) =>
                  `<a href="${escapeHtml(e.sourceUrl)}" target="_blank" rel="noopener">${escapeHtml(e.title)} ↗</a> (закритий)`
              )
              .join(', ')}.</p>`
          : ''
      }
      <p class="note-box">${escapeHtml(pm?.complianceNote || '')}</p>
    </article>
  `);

  // 2. Metaculus
  const mc = data.metaculus;
  parts.push(`
    <article class="card">
      <div class="card-header">
        <h3 class="card-title">Metaculus — прогнози спільноти</h3>
        <a class="source-badge" href="${escapeHtml(mc?.sourceUrl || 'https://www.metaculus.com')}" target="_blank" rel="noopener">Metaculus ↗</a>
      </div>
      <div class="market-list">
        ${(mc?.questions || [])
          .map(
            (q) => `
          <div class="market-row">
            <div class="market-top">
              <span class="market-q">${escapeHtml(q.labelUk || q.title)}</span>
            </div>
            <div class="market-foot">
              <a href="${escapeHtml(q.sourceUrl)}" target="_blank" rel="noopener">Відкрити на Metaculus ↗</a>
            </div>
          </div>
        `
          )
          .join('')}
      </div>
      <p class="note-box">${escapeHtml(mc?.complianceNote || '')}</p>
    </article>
  `);

  // 3. Kalshi
  const ks = data.kalshi;
  parts.push(`
    <article class="card">
      <div class="card-header">
        <h3 class="card-title">Kalshi — дотичні індикатори (США, регулюється CFTC)</h3>
        <a class="source-badge" href="${escapeHtml(ks?.sourceUrl || 'https://kalshi.com')}" target="_blank" rel="noopener">Kalshi ↗</a>
      </div>
      <div class="market-list">
        ${(ks?.markets || [])
          .map(
            (m) => `
          <div class="market-row">
            <div class="market-top">
              <span class="market-q">${escapeHtml(m.title)} ${m.subtitle ? `(${escapeHtml(m.subtitle)})` : ''}</span>
              <span class="market-pct">${m.probabilityPct !== null ? `${m.probabilityPct}%` : '—'}</span>
            </div>
            ${
              m.probabilityPct !== null
                ? `<div class="prob-bar" aria-hidden="true"><div class="prob-fill" style="width:${Math.max(2, Math.min(100, m.probabilityPct))}%"></div></div>`
                : ''
            }
            <div class="market-foot">
              <span>${escapeHtml(m.contextUk)} · Оновлено: ${fmtDateTime(m.updatedAt)}</span>
              <a href="${escapeHtml(m.sourceUrl)}" target="_blank" rel="noopener">Відкрити на Kalshi ↗</a>
            </div>
          </div>
        `
          )
          .join('')}
      </div>
      <p class="note-box">${escapeHtml(ks?.complianceNote || '')}</p>
    </article>
  `);

  container.innerHTML = `<details class="card"><summary>Автоматичний знімок майданчиків від ${fmtDateTime(data.updatedAt)}</summary><div class="stack">${parts.join('')}</div></details>`;

  // 4. News feed
  const news = data.news;
  newsEl.innerHTML = `
    <article class="card">
      <div class="card-header">
        <h3 class="card-title">Стрічка новин щодо перемир’я та переговорів</h3>
        <a class="source-badge" href="${escapeHtml(news?.sourceUrl || 'https://news.google.com')}" target="_blank" rel="noopener">Google News UA ↗</a>
      </div>
      <div class="meta-row">
        <span>Оновлено: ${fmtDateTime(news?.updatedAt)}</span>
        <span>Автоматичний RSS-потік без ручного відбору</span>
      </div>
      <ul class="news-list">
        ${(news?.items || [])
          .map(
            (item) => `
          <li class="news-item">
            <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener">${escapeHtml(item.title)} ↗</a>
            <div class="meta-row" style="margin-top:4px;">
              <span>${escapeHtml(item.source)}</span>
              <span>${fmtDateTime(item.publishedAt)}</span>
            </div>
          </li>
        `
          )
          .join('')}
      </ul>
    </article>
  `;
}

/* ==================== BOOTSTRAP ==================== */
async function loadJson(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function init() {
  initTabs();

  const [safety, markets, ceasefire, events, truces] = await Promise.allSettled([
    loadJson('data/safety-index.json'),
    loadJson('data/markets.json'),
    loadJson('data/ceasefire.json'),
    loadJson('data/events.json'),
    loadJson('data/truces.json'),
  ]);

  for (const [key, res] of Object.entries({ ceasefire, events, truces })) {
    state.data[key] = res.status === 'fulfilled' ? res.value : null;
  }

  state.data.safety = safety.status === 'fulfilled' ? safety.value : null;
  state.data.markets = markets.status === 'fulfilled' ? markets.value : null;

  loadJson('data/return.json').then((d) => {
    document.getElementById('return-updated').textContent = `Перевірено ${fmtDate(d.asOf)}`;
    renderReturn(d, document.getElementById('return-content'));
  }).catch(() => {
    document.getElementById('return-updated').textContent = 'Немає даних';
    document.getElementById('return-content').innerHTML = '<div class="card">Не вдалося завантажити дані про повернення.</div>';
  });

  loadJson('data/support.json').then(initSupport).catch(() => initSupport({}));

  renderTopCards();
  renderSafety();
  renderMarkets();
  const cf = document.getElementById('ceasefire-content');
  if (state.data.ceasefire && state.data.truces && state.data.events) renderCeasefire(state.data.ceasefire, state.data.truces, state.data.events, cf);
  else cf.innerHTML = '<div class="card">Не вдалося завантажити дані про перемир’я.</div>';

  const latestTs = [
    state.data.markets?.updatedAt,
    state.data.safety?.updatedAt,
  ]
    .filter(Boolean)
    .sort()
    .pop();

  document.getElementById('global-status').textContent = latestTs
    ? `Останнє оновлення: ${fmtDateTime(latestTs)}`
    : 'Дані завантажено';
}

init();
