/**
 * Автоматичне оновлення розділу «Шанси на перемир'я» (раз на 30 хвилин).
 * Джерела:
 *  - Polymarket Gamma API (тільки короткий витяг: назва, поточна ймовірність, дата, посилання; без дзеркалення бази)
 *  - Metaculus API v2 (тільки офіційний API; для ймовірностей потрібен METACULUS_API_TOKEN)
 *  - Kalshi Public API v2 (дотичні відкриті індикатори, оскільки прямі контракти на перемир'я не лістяться за правилами CFTC)
 *  - Google News UA RSS (стрічка новин по темі перемир'я та переговорів)
 */

import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_PATH = path.resolve('docs/data/markets.json');
const USER_AGENT = 'OriyentyrUA-OpenPortal/1.0 (+https://github.com/bs2030/oriyentyr-ua)';

function nowIso() {
  return new Date().toISOString();
}

async function fetchJson(url, headers = {}) {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', ...headers },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.json();
}

function parseYesProbability(outcomePrices) {
  try {
    const arr = typeof outcomePrices === 'string' ? JSON.parse(outcomePrices) : outcomePrices;
    if (Array.isArray(arr) && arr.length > 0) {
      const val = Number(arr[0]);
      if (Number.isFinite(val)) return Math.round(val * 1000) / 10; // e.g. 34.0 (%)
    }
  } catch {
    // ignore
  }
  return null;
}

async function fetchPolymarket() {
  const slugs = [
    {
      slug: 'russia-x-ukraine-ceasefire-by',
      labelUk: 'Припинення вогню між Росією та Україною до...',
    },
    {
      slug: 'ukraine-signs-peace-deal-with-russia-before-2027',
      labelUk: 'Підписання мирної угоди між Україною та Росією до...',
    },
    {
      slug: 'russia-x-ukraine-ceasefire-agreement-by',
      labelUk: 'Угода про припинення вогню (архівний ринок)',
    },
  ];

  const events = [];
  const errors = [];

  for (const item of slugs) {
    try {
      const data = await fetchJson(
        `https://gamma-api.polymarket.com/events?slug=${encodeURIComponent(item.slug)}`
      );
      const ev = Array.isArray(data) ? data[0] : null;
      if (!ev) {
        errors.push(`Polymarket: slug "${item.slug}" не знайдено`);
        continue;
      }

      // Короткий витяг згідно з умовами використання: лише назва, поточна ймовірність, дата, посилання
      const activeMarkets = (ev.markets || [])
        .filter((m) => m.active && !m.closed)
        .map((m) => ({
          question: m.question || m.groupItemTitle || ev.title,
          probabilityPct: parseYesProbability(m.outcomePrices),
          endDate: m.endDate || ev.endDate || null,
          sourceUrl: `https://polymarket.com/event/${ev.slug}`,
        }))
        .filter((m) => m.probabilityPct !== null)
        .sort((a, b) => (a.endDate || '').localeCompare(b.endDate || ''));

      events.push({
        slug: ev.slug,
        title: ev.title,
        labelUk: item.labelUk,
        closed: Boolean(ev.closed),
        endDate: ev.endDate || null,
        sourceUrl: `https://polymarket.com/event/${ev.slug}`,
        updatedAt: nowIso(),
        markets: activeMarkets,
      });
    } catch (err) {
      errors.push(`Polymarket (${item.slug}): ${err.message}`);
    }
  }

  return {
    source: 'Polymarket',
    sourceUrl: 'https://polymarket.com',
    complianceNote:
      'Показано лише короткий витяг (назва ринку, поточна ймовірність, дата) з прямим посиланням на джерело. Історична база та книга ордерів не дзеркаляться.',
    updatedAt: nowIso(),
    events,
    errors,
  };
}

async function fetchMetaculus() {
  const token = process.env.METACULUS_API_TOKEN || '';
  const questionIds = [
    { id: 41138, labelUk: 'Двостороннє припинення вогню до 2027 року' },
    { id: 45802, labelUk: 'Офіційна угода про перемир’я чи мир до 1 січня 2028 року' },
    { id: 18546, labelUk: 'Коли відбудеться двостороннє припинення вогню або мирна угода' },
    { id: 28867, labelUk: 'Мирний договір між Україною та РФ до кінця 2030 року' },
  ];

  const headers = token ? { Authorization: `Token ${token}` } : {};
  const questions = [];
  const errors = [];

  for (const item of questionIds) {
    try {
      const post = await fetchJson(
        `https://www.metaculus.com/api/posts/${item.id}/`,
        headers
      );
      const q = post.question || {};
      const latest = q.aggregations?.recency_weighted?.latest;
      let probabilityPct = null;
      if (q.type === 'binary' && Array.isArray(latest?.centers) && latest.centers.length > 0) {
        probabilityPct = Math.round(Number(latest.centers[0]) * 1000) / 10;
      }

      questions.push({
        id: post.id,
        title: post.title,
        labelUk: item.labelUk,
        type: q.type || 'unknown',
        status: post.status,
        forecastersCount: post.nr_forecasters ?? null,
        probabilityPct,
        requiresAuthForValue: probabilityPct === null && !token,
        scheduledResolveTime: post.scheduled_resolve_time || null,
        sourceUrl: `https://www.metaculus.com/questions/${post.id}/`,
        updatedAt: nowIso(),
      });
    } catch (err) {
      errors.push(`Metaculus (#${item.id}): ${err.message}`);
    }
  }

  return {
    source: 'Metaculus',
    sourceUrl: 'https://www.metaculus.com',
    hasApiToken: Boolean(token),
    complianceNote:
      'Дані отримано виключно через офіційний Metaculus API (без HTML-скрейпінгу, некомерційне використання). Публічний API без токена повертає метадані та кількість прогнозистів; для відображення відсотків потрібен безкоштовний API-токен Metaculus.',
    updatedAt: nowIso(),
    questions,
    errors,
  };
}

async function fetchKalshi() {
  const seriesList = [
    {
      ticker: 'KXELECTUKRAINE',
      labelUk: 'Президентські вибори в Україні (дотичний індикатор: за Конституцією неможливі під час воєнного стану)',
    },
    {
      ticker: 'KXFLIGHTSRUSSIA',
      labelUk: 'Відновлення прямих авіарейсів США–РФ до 2027 року (індикатор деескалації)',
    },
    {
      ticker: 'KXEUSANCTIONSPKG',
      labelUk: 'Ухвалення 22-го пакета санкцій ЄС проти РФ до 2027 року',
    },
  ];

  const markets = [];
  const errors = [];

  for (const s of seriesList) {
    try {
      const data = await fetchJson(
        `https://api.elections.kalshi.com/trade-api/v2/markets?series_ticker=${encodeURIComponent(s.ticker)}&status=open`
      );
      for (const m of data.markets || []) {
        const bid = Number(m.yes_bid_dollars);
        const ask = Number(m.yes_ask_dollars);
        const last = Number(m.last_price_dollars);
        let prob = null;
        if (Number.isFinite(bid) && Number.isFinite(ask) && bid > 0 && ask > 0) {
          prob = Math.round(((bid + ask) / 2) * 1000) / 10;
        } else if (Number.isFinite(last) && last > 0) {
          prob = Math.round(last * 1000) / 10;
        }
        markets.push({
          ticker: m.ticker,
          seriesTicker: s.ticker,
          title: m.title,
          subtitle: m.yes_sub_title || m.subtitle || '',
          contextUk: s.labelUk,
          probabilityPct: prob,
          closeTime: m.close_time || null,
          sourceUrl: `https://kalshi.com/markets/${s.ticker.toLowerCase()}`,
          updatedAt: nowIso(),
        });
      }
    } catch (err) {
      errors.push(`Kalshi (${s.ticker}): ${err.message}`);
    }
  }

  return {
    source: 'Kalshi',
    sourceUrl: 'https://kalshi.com',
    directCeasefireMarketExists: false,
    complianceNote:
      'Біржа Kalshi (регулюється CFTC у США) не розміщує прямих контрактів на припинення вогню. Показано лише короткий витяг дотичних відкритих індикаторів у некомерційних інформаційних цілях.',
    updatedAt: nowIso(),
    markets,
    errors,
  };
}

function decodeXmlEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
}

function parseRssItems(xml) {
  const items = [];
  const matches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
  for (const block of matches) {
    const titleRaw = (block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '';
    const linkRaw = (block.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '';
    const pubDateRaw = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '';
    const sourceRaw = (block.match(/<source[^>]*>([\s\S]*?)<\/source>/) || [])[1] || '';

    const cleanTitle = decodeXmlEntities(titleRaw.replace(/<!\[CDATA\[|\]\]>/g, '').trim());
    const cleanSource = decodeXmlEntities(sourceRaw.replace(/<!\[CDATA\[|\]\]>/g, '').trim());
    const titleWithoutSource = cleanSource && cleanTitle.endsWith(` - ${cleanSource}`)
      ? cleanTitle.slice(0, -(` - ${cleanSource}`).length)
      : cleanTitle;

    const parsedDate = pubDateRaw ? new Date(pubDateRaw) : null;
    items.push({
      title: titleWithoutSource,
      source: cleanSource || 'Новини',
      url: linkRaw.trim(),
      publishedAt: parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.toISOString() : null,
    });
  }
  return items;
}

async function fetchNews() {
  const queries = [
    'перемир\'я Україна Росія',
    'мирні переговори Україна',
  ];
  const all = [];
  const errors = [];

  for (const q of queries) {
    try {
      const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=uk&gl=UA&ceid=UA:uk`;
      const res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const xml = await res.text();
      all.push(...parseRssItems(xml));
    } catch (err) {
      errors.push(`Google News RSS (${q}): ${err.message}`);
    }
  }

  // Дедуплікація та сортування за датою (найсвіжіші зверху)
  const seen = new Set();
  const unique = [];
  for (const item of all) {
    const key = item.title.toLowerCase().slice(0, 80);
    if (!seen.has(key) && item.url) {
      seen.add(key);
      unique.push(item);
    }
  }

  unique.sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));

  return {
    source: 'Google News Україна (RSS)',
    sourceUrl: 'https://news.google.com/?hl=uk&gl=UA&ceid=UA:uk',
    updatedAt: nowIso(),
    items: unique.slice(0, 15),
    errors,
  };
}

async function main() {
  console.log('[markets] Fetching Polymarket, Metaculus, Kalshi, News...');
  const [polymarket, metaculus, kalshi, news] = await Promise.all([
    fetchPolymarket(),
    fetchMetaculus(),
    fetchKalshi(),
    fetchNews(),
  ]);

  const payload = {
    schemaVersion: 1,
    updatedAt: nowIso(),
    schedule: 'Кожні 30 хвилин (GitHub Actions)',
    polymarket,
    metaculus,
    kalshi,
    news,
  };

  await fs.mkdir(path.dirname(OUT_PATH), { recursive: true });
  await fs.writeFile(OUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(
    `[markets] Saved to ${OUT_PATH} | Polymarket events: ${polymarket.events.length}, Metaculus: ${metaculus.questions.length}, Kalshi markets: ${kalshi.markets.length}, News: ${news.items.length}`
  );
}

main().catch((err) => {
  console.error('[markets] Fatal error:', err);
  process.exit(1);
});
