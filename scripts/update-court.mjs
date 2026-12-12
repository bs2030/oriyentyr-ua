/**
 * Автоматичне оновлення розділу «Судова практика» (раз на добу).
 * Джерела:
 *  - Відкритий Єдиний державний реєстр судових рішень (https://reyestr.court.gov.ua)
 *  - Портал відкритих даних України (https://data.gov.ua) — метадані щоденного набору ЄДРСР (Постанова КМУ № 835)
 *
 * Правила:
 *  - Помірна частота запитів: 1.5 сек пауза між запитами, всього ~25-30 легких запитів раз на добу.
 *  - Без персональних даних понад те, що знеособлено у відкритому реєстрі (ОСОБА_1 тощо), без прізвищ суддів.
 */

import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_PATH = path.resolve('docs/data/court.json');
const USER_AGENT = 'OriyentyrUA-OpenPortal/1.0 (+https://github.com/bs2030/oriyentyr-ua)';
const REQUEST_DELAY_MS = 1500;

const CATEGORIES = [
  {
    id: 'tck',
    label: 'ТЦК та штрафи',
    query: 'ТЦК скасувати постанову позов задовольнити',
    positiveHint: 'Скасування постанов ТЦК та СП про притягнення до адміністративної відповідальності',
  },
  {
    id: 'mobilization',
    label: 'Мобілізація та відстрочка',
    query: 'ТЦК відстрочка від призову позов задовольнити',
    positiveHint: 'Зобов’язання розглянути або надати відстрочку від призову під час мобілізації',
  },
  {
    id: 'vlk',
    label: 'ВЛК',
    query: 'військово-лікарська комісія скасувати позов задовольнити',
    positiveHint: 'Оскарження висновків військово-лікарських комісій та зобов’язання провести повторний огляд',
  },
  {
    id: 'detention',
    label: 'Затримання',
    query: 'ТЦК адміністративне затримання протиправним',
    positiveHint: 'Оскарження дій щодо затримання або доставлення до ТЦК',
  },
  {
    id: 'wanted',
    label: 'Розшук та облік',
    query: 'ТЦК розшук виключити з військового обліку позов задовольнити',
    positiveHint: 'Спори щодо внесення даних про розшук та виключення з військового обліку',
  },
];

function nowIso() {
  return new Date().toISOString();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function decodeHtml(str) {
  return str
    .replace(/&nbsp;/g, ' ')
    .replace(/&#183;/g, '·')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTags(html) {
  return decodeHtml(html.replace(/<[^>]+>/g, ' '));
}

function parseSearchResults(html) {
  const totalMatch = html.match(/Знайдено\s*<b>([\d\s\u00A0\u202F]+)<\/b>/i);
  const totalFound = totalMatch ? Number(totalMatch[1].replace(/\D/g, '')) : null;

  const articles = html.match(/<article class="res">[\s\S]*?<\/article>/gi) || [];
  const items = [];

  for (const art of articles) {
    const hrefMatch = art.match(/href="(\/Review\/[^"?]+)/);
    const idMatch = art.match(/class="c-reg"[\s\S]*?#\s*(\d+)/);
    const formMatch = art.match(/class="c-open"[^>]*>([^<]+)/);
    const dateMatch = art.match(/<time datetime="([^"]+)">([^<]+)<\/time>/);
    const procMatch = art.match(/class="c3"[^>]*><span class="lb">[^<]*<\/span>([\s\S]*?)<\/span>/);
    const caseMatch = art.match(/class="c4"[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/);
    const courtMatch = art.match(/class="c5[^"]*"[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/);

    if (!hrefMatch || !idMatch) continue;

    items.push({
      registryId: idMatch[1],
      reviewPath: hrefMatch[1],
      sourceUrl: `https://reyestr.court.gov.ua${hrefMatch[1]}`,
      decisionForm: formMatch ? stripTags(formMatch[1]) : 'Рішення',
      decisionDate: dateMatch ? dateMatch[1] : null,
      decisionDateUk: dateMatch ? dateMatch[2] : null,
      proceedingType: procMatch ? stripTags(procMatch[1]) : '',
      caseNumber: caseMatch ? stripTags(caseMatch[1]) : '',
      courtName: courtMatch ? stripTags(courtMatch[1]) : '',
    });
  }

  return { totalFound, items };
}

function extractOutcomeExcerpt(reviewHtml) {
  const cleaned = reviewHtml
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  const text = decodeHtml(cleaned);

  // Шукаємо резолютивну частину (В И Р І Ш И В / П О С Т А Н О В И В / У Х В А Л И В)
  const resIdx = text.search(/(В\s*И\s*Р\s*І\s*Ш\s*И\s*В|П\s*О\s*С\s*Т\s*А\s*Н\s*О\s*В\s*И\s*В|У\s*Х\s*В\s*А\s*Л\s*И\s*В)\s*:/i);
  const tail = resIdx > -1 ? text.slice(resIdx, resIdx + 900) : text.slice(-1200);

  const isPositive =
    /(позов[\w\s,]*задовольнити|постанову[\w\s№\-«»"'.,]*скасувати|визнати\s+протиправн|скасувати\s+постанову|зобов['’]язати[\w\s,]*розглянути|зобов['’]язати[\w\s,]*надати)/i.test(
      tail
    ) && !/(у\s+задоволенні\s+позову\s+відмовити|позов\s+залишити\s+без\s+задоволення)/i.test(tail);

  // Анонімізований короткий фрагмент (не більше 280 символів, вже знеособлений ЄДРСР)
  let excerpt = '';
  if (resIdx > -1) {
    excerpt = tail
      .replace(/^(В\s*И\s*Р\s*І\s*Ш\s*И\s*В|П\s*О\s*С\s*Т\s*А\s*Н\s*О\s*В\s*И\s*В|У\s*Х\s*В\s*А\s*Л\s*И\s*В)\s*:\s*/i, '')
      .slice(0, 280)
      .trim();
    if (excerpt.length === 280) excerpt = excerpt.replace(/\s+\S*$/, '') + '…';
  }

  return { isPositive, excerpt };
}

async function fetchDataGovMetadata() {
  try {
    const url =
      'https://data.gov.ua/api/3/action/package_search?q=%D0%84%D0%B4%D0%B8%D0%BD%D0%B8%D0%B9+%D0%B4%D0%B5%D1%80%D0%B6%D0%B0%D0%B2%D0%BD%D0%B8%D0%B9+%D1%80%D0%B5%D1%94%D1%81%D1%82%D1%80+%D1%81%D1%83%D0%B4%D0%BE%D0%B2%D0%B8%D1%85+%D1%80%D1%96%D1%88%D0%B5%D0%BD%D1%8C+2026&rows=2';
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const pkg = data.result?.results?.[0];
    if (!pkg) return null;
    const zipRes = (pkg.resources || []).find((r) => (r.format || '').toUpperCase() === 'ZIP');
    return {
      title: pkg.title,
      modifiedAt: pkg.metadata_modified,
      datasetUrl: `https://data.gov.ua/dataset/${pkg.name}`,
      archiveSizeMb: zipRes?.size ? Math.round((zipRes.size / (1024 * 1024)) * 10) / 10 : null,
    };
  } catch (err) {
    console.warn('[court] data.gov.ua metadata warning:', err.message);
    return null;
  }
}

async function main() {
  console.log('[court] Fetching positive decisions from reyestr.court.gov.ua...');
  const openDataMeta = await fetchDataGovMetadata();

  const categoryStats = [];
  const decisions = [];
  const seenIds = new Set();
  const errors = [];

  for (const cat of CATEGORIES) {
    try {
      const searchUrl = `https://reyestr.court.gov.ua/search/all?q=${encodeURIComponent(cat.query)}&sort=date_desc`;
      const res = await fetch(searchUrl, {
        headers: { 'User-Agent': USER_AGENT, 'HX-Request': 'true' },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const html = await res.text();
      const { totalFound, items } = parseSearchResults(html);

      categoryStats.push({
        id: cat.id,
        label: cat.label,
        totalMatchesInRegistry: totalFound,
        searchUrl: `https://reyestr.court.gov.ua/?q=${encodeURIComponent(cat.query)}&sort=date_desc`,
      });

      let picked = 0;
      // Перевіряємо до 6 останніх рішень на категорію, щоб відібрати підтверджено позитивні
      for (const item of items.slice(0, 6)) {
        if (picked >= 4) break;
        if (seenIds.has(item.registryId)) continue;
        // Беремо по суті справи (Рішення / Постанова), а не процедурні ухвали
        if (!/Рішення|Постанова/i.test(item.decisionForm)) continue;

        await sleep(REQUEST_DELAY_MS);
        try {
          const revRes = await fetch(item.sourceUrl, {
            headers: { 'User-Agent': USER_AGENT },
            signal: AbortSignal.timeout(20000),
          });
          if (!revRes.ok) continue;
          const revHtml = await revRes.text();
          const { isPositive, excerpt } = extractOutcomeExcerpt(revHtml);

          if (isPositive && excerpt) {
            seenIds.add(item.registryId);
            decisions.push({
              registryId: item.registryId,
              category: cat.id,
              categoryLabel: cat.label,
              decisionForm: item.decisionForm,
              decisionDate: item.decisionDate,
              decisionDateUk: item.decisionDateUk,
              proceedingType: item.proceedingType,
              caseNumber: item.caseNumber,
              courtName: item.courtName,
              excerpt,
              sourceUrl: item.sourceUrl,
              updatedAt: nowIso(),
            });
            picked++;
          }
        } catch (err) {
          errors.push(`Review #${item.registryId}: ${err.message}`);
        }
      }

      console.log(`[court] ${cat.id}: found=${totalFound}, picked=${picked}`);
      await sleep(REQUEST_DELAY_MS);
    } catch (err) {
      errors.push(`Category ${cat.id}: ${err.message}`);
    }
  }

  decisions.sort((a, b) => (b.decisionDate || '').localeCompare(a.decisionDate || ''));

  const payload = {
    schemaVersion: 1,
    updatedAt: nowIso(),
    schedule: 'Раз на добу (05:00 UTC, GitHub Actions)',
    source: 'Єдиний державний реєстр судових рішень (reyestr.court.gov.ua)',
    sourceUrl: 'https://reyestr.court.gov.ua/',
    openDataSource: openDataMeta,
    privacyNote:
      'Публікуються лише реквізити та короткі витяги з уже знеособлених відкритих рішень ЄДРСР (без додаткових персональних даних).',
    categories: categoryStats,
    decisions,
    errors,
  };

  await fs.mkdir(path.dirname(OUT_PATH), { recursive: true });
  await fs.writeFile(OUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`[court] Saved ${decisions.length} verified positive decisions to ${OUT_PATH}`);
}

main().catch((err) => {
  console.error('[court] Fatal error:', err);
  process.exit(1);
});
