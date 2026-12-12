const SECTIONS = ['safety', 'ceasefire', 'court'];

const state = {
  activeSection: 'ceasefire',
  safetyCity: 'kyiv',
  courtCategory: 'all',
  courtQuery: '',
  data: {
    safety: null,
    markets: null,
    court: null,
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
function renderSafetyChartSvg(city) {
  const pts = [
    ...(city.historical || []).map((r) => ({ ...r, kind: 'hist' })),
    ...(city.forecast || []).map((r) => ({ ...r, kind: 'forecast' })),
  ];
  if (pts.length === 0) return '';

  const w = 640;
  const h = 220;
  const pad = 32;
  const maxVal = Math.max(100, ...pts.map((p) => Number(p.score) || 0));
  const xStep = pts.length > 1 ? (w - pad * 2) / (pts.length - 1) : 0;

  const coords = pts.map((p, i) => ({
    x: pad + i * xStep,
    y: h - pad - ((Number(p.score) || 0) / maxVal) * (h - pad * 2),
    ...p,
  }));

  const histPath = coords
    .filter((c) => c.kind === 'hist')
    .map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(' ');
  const fcPath = coords
    .filter((c) => c.kind === 'forecast')
    .map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(' ');

  return `
    <svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Графік індексу безпеки">
      <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="#cbd5e1" />
      <line x1="${pad}" y1="${pad}" x2="${pad}" y2="${h - pad}" stroke="#cbd5e1" />
      ${histPath ? `<path d="${histPath}" fill="none" stroke="#1d4ed8" stroke-width="2.5" />` : ''}
      ${fcPath ? `<path d="${fcPath}" fill="none" stroke="#d97706" stroke-width="2.5" stroke-dasharray="6 4" />` : ''}
    </svg>
  `;
}

function renderSafety() {
  const data = state.data.safety;
  const container = document.getElementById('safety-content');
  const updatedEl = document.getElementById('safety-updated');

  if (!data) {
    container.innerHTML = '<div class="card">Не вдалося завантажити дані індексу безпеки.</div>';
    return;
  }

  updatedEl.textContent = `Оновлено: ${fmtDateTime(data.updatedAt)}`;

  if (data.status === 'awaiting_source_file') {
    const schemaExample = JSON.stringify(
      {
        source: 'Методика та дані автора проєкту',
        sourceUrl: 'https://example.org/methodology',
        cities: {
          kyiv: {
            historical: [{ month: '2022-03', score: 0 }],
            forecast: [{ month: '2027-01', score: 0 }],
          },
          odesa: {
            historical: [{ month: '2022-03', score: 0 }],
            forecast: [{ month: '2027-01', score: 0 }],
          },
        },
      },
      null,
      2
    );

    container.innerHTML = `
      <div class="stub-box">
        <span class="stub-badge">Заглушка · очікується файл даних від автора</span>
        <h3 class="card-title">Цифри не вигадуються — розділ готовий до підключення даних</h3>
        <p class="lead" style="margin-top:6px;">
          ${escapeHtml(data.methodology?.summary || '')}
        </p>

        <div class="city-tabs" role="group" aria-label="Вибір міста">
          <button class="city-btn ${state.safetyCity === 'kyiv' ? 'active' : ''}" data-city="kyiv">Київ</button>
          <button class="city-btn ${state.safetyCity === 'odesa' ? 'active' : ''}" data-city="odesa">Одеса</button>
        </div>

        <div class="chart-placeholder">
          <strong>${state.safetyCity === 'kyiv' ? 'Київ' : 'Одеса'} · помісячний індекс (2022–2026) та прогноз (2027–2028)</strong><br>
          Дані ще не завантажені автором проєкту. Щойно файл <code>data-sources/safety-input.json</code> буде додано в репозиторій,
          щомісячний скрипт автоматично побудує графік і таблицю балів (із відсіканням поточного неповного місяця <code>${escapeHtml(data.currentExcludedMonth)}</code>).
        </div>

        <div class="meta-row">
          <span><strong>Міста:</strong> Київ, Одеса</span>
          <span><strong>Правило:</strong> ${escapeHtml(data.methodology?.closedMonthsRule || '')}</span>
          <span><strong>Розклад:</strong> ${escapeHtml(data.schedule)}</span>
          <span><strong>Перевірено:</strong> ${fmtDateTime(data.updatedAt)}</span>
        </div>

        <details style="margin-top:12px;">
          <summary style="cursor:pointer;font-size:0.84rem;font-weight:600;">Формат файлу для підключення (data-sources/safety-input.json)</summary>
          <pre class="code-sample">${escapeHtml(schemaExample)}</pre>
        </details>
      </div>
    `;

    container.querySelectorAll('.city-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.safetyCity = btn.dataset.city;
        renderSafety();
      });
    });
    return;
  }

  const city = data.cities?.[state.safetyCity];
  container.innerHTML = `
    <div class="card">
      <div class="city-tabs">
        <button class="city-btn ${state.safetyCity === 'kyiv' ? 'active' : ''}" data-city="kyiv">Київ</button>
        <button class="city-btn ${state.safetyCity === 'odesa' ? 'active' : ''}" data-city="odesa">Одеса</button>
      </div>
      ${renderSafetyChartSvg(city)}
      <div class="meta-row">
        <span><strong>Оновлено:</strong> ${fmtDateTime(data.updatedAt)}</span>
        <span><strong>Виключено неповний місяць:</strong> ${escapeHtml(data.currentExcludedMonth)}</span>
        <span><strong>Джерело:</strong> ${
          data.sourceUrl
            ? `<a href="${escapeHtml(data.sourceUrl)}" target="_blank" rel="noopener">${escapeHtml(data.source)} ↗</a>`
            : escapeHtml(data.source)
        }</span>
      </div>
    </div>
  `;
  container.querySelectorAll('.city-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.safetyCity = btn.dataset.city;
      renderSafety();
    });
  });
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

  updatedEl.textContent = `Оновлено: ${fmtDateTime(data.updatedAt)}`;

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
              <span class="market-pct">${
                q.probabilityPct !== null ? `${q.probabilityPct}%` : 'На Metaculus ↗'
              }</span>
            </div>
            <div class="market-foot">
              <span>Прогнозистів: <strong>${q.forecastersCount ?? '—'}</strong> · Оновлено: ${fmtDateTime(q.updatedAt)}</span>
              <a href="${escapeHtml(q.sourceUrl)}" target="_blank" rel="noopener">Переглянути графік ↗</a>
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

  container.innerHTML = parts.join('');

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

/* ==================== SECTION 3: COURT PRACTICE ==================== */
function renderCourt() {
  const data = state.data.court;
  const container = document.getElementById('court-content');
  const filtersEl = document.getElementById('court-filters');
  const updatedEl = document.getElementById('court-updated');

  if (!data) {
    container.innerHTML = '<div class="card">Не вдалося завантажити судову практику.</div>';
    return;
  }

  updatedEl.textContent = `Оновлено: ${fmtDateTime(data.updatedAt)}`;

  const cats = [{ id: 'all', label: `Усі (${(data.decisions || []).length})` }];
  for (const c of data.categories || []) {
    const count = (data.decisions || []).filter((d) => d.category === c.id).length;
    cats.push({ id: c.id, label: `${c.label} (${count})` });
  }

  filtersEl.innerHTML = cats
    .map(
      (c) =>
        `<button class="chip ${state.courtCategory === c.id ? 'active' : ''}" data-cat="${escapeHtml(c.id)}">${escapeHtml(c.label)}</button>`
    )
    .join('');

  filtersEl.querySelectorAll('.chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.courtCategory = btn.dataset.cat;
      renderCourt();
    });
  });

  const q = state.courtQuery.trim().toLowerCase();
  const filtered = (data.decisions || []).filter((d) => {
    if (state.courtCategory !== 'all' && d.category !== state.courtCategory) return false;
    if (!q) return true;
    const hay = `${d.courtName} ${d.caseNumber} ${d.registryId} ${d.categoryLabel} ${d.excerpt}`.toLowerCase();
    return hay.includes(q);
  });

  const openDataBanner = data.openDataSource
    ? `<div class="note-box" style="margin-top:0;">
        <strong>Офіційне джерело відкритих даних:</strong>
        <a href="${escapeHtml(data.openDataSource.datasetUrl)}" target="_blank" rel="noopener">${escapeHtml(data.openDataSource.title)} ↗</a>
        (оновлено на data.gov.ua: ${fmtDateTime(data.openDataSource.modifiedAt)}${
          data.openDataSource.archiveSizeMb ? `, архів ${data.openDataSource.archiveSizeMb} МБ` : ''
        }).
      </div>`
    : '';

  const statsHtml = `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Зведення за категоріями у відкритому ЄДРСР</h3>
        <a class="source-badge" href="${escapeHtml(data.sourceUrl)}" target="_blank" rel="noopener">reyestr.court.gov.ua ↗</a>
      </div>
      <div class="meta-row" style="margin-top:0;">
        ${(data.categories || [])
          .map(
            (c) =>
              `<a href="${escapeHtml(c.searchUrl)}" target="_blank" rel="noopener">${escapeHtml(c.label)}: <strong>${
                c.totalMatchesInRegistry ? c.totalMatchesInRegistry.toLocaleString('uk-UA') : '—'
              }</strong> ↗</a>`
          )
          .join('')}
      </div>
      <p class="note-box">${escapeHtml(data.privacyNote || '')}</p>
    </div>
  `;

  const listHtml = filtered.length
    ? filtered
        .map(
          (d) => `
      <article class="card">
        <div class="card-header">
          <div>
            <span class="source-badge">${escapeHtml(d.categoryLabel)}</span>
            <h3 class="card-title" style="margin-top:6px;">${escapeHtml(d.courtName || 'Суд України')}</h3>
          </div>
          <a href="${escapeHtml(d.sourceUrl)}" target="_blank" rel="noopener" class="source-badge">ЄДРСР № ${escapeHtml(d.registryId)} ↗</a>
        </div>
        <div class="meta-row" style="margin-top:0;">
          <span><strong>Справа:</strong> ${escapeHtml(d.caseNumber || '—')}</span>
          <span><strong>Дата рішення:</strong> ${escapeHtml(d.decisionDateUk || fmtDate(d.decisionDate))}</span>
          <span><strong>Форма:</strong> ${escapeHtml(d.decisionForm)} (${escapeHtml(d.proceedingType || '—')})</span>
          <span><strong>Оновлено:</strong> ${fmtDateTime(d.updatedAt)}</span>
        </div>
        <p class="decision-excerpt">${escapeHtml(d.excerpt)}</p>
      </article>
    `
        )
        .join('')
    : '<div class="card">За обраним фільтром рішень не знайдено.</div>';

  container.innerHTML = openDataBanner + statsHtml + listHtml;
}

/* ==================== BOOTSTRAP ==================== */
async function loadJson(url) {
  const res = await fetch(`${url}?v=${Math.floor(Date.now() / 60000)}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function init() {
  initTabs();

  const searchInput = document.getElementById('court-search');
  searchInput.addEventListener('input', (e) => {
    state.courtQuery = e.target.value;
    renderCourt();
  });

  const [safety, markets, court] = await Promise.allSettled([
    loadJson('data/safety-index.json'),
    loadJson('data/markets.json'),
    loadJson('data/court.json'),
  ]);

  state.data.safety = safety.status === 'fulfilled' ? safety.value : null;
  state.data.markets = markets.status === 'fulfilled' ? markets.value : null;
  state.data.court = court.status === 'fulfilled' ? court.value : null;

  renderSafety();
  renderMarkets();
  renderCourt();

  const latestTs = [
    state.data.markets?.updatedAt,
    state.data.court?.updatedAt,
    state.data.safety?.updatedAt,
  ]
    .filter(Boolean)
    .sort()
    .pop();

  document.getElementById('global-status').textContent = latestTs
    ? `Останнє автооновлення: ${fmtDateTime(latestTs)}`
    : 'Дані завантажено';
}

init();
