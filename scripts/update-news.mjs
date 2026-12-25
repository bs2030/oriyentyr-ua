/**
 * Стрічка новин про перемир'я. Бере лише RSS видань зі списку FEEDS (українські та західні),
 * тому російські видання потрапити не можуть. Зберігає заголовок, назву видання, час і посилання.
 * Запуск: node scripts/update-news.mjs [куди писати] [попередній файл]
 */
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const FEEDS = [
  { source: 'Укрінформ', host: 'ukrinform.ua', url: 'https://www.ukrinform.ua/rss/block-lastnews' },
  { source: 'Українська правда', host: 'pravda.com.ua', url: 'https://www.pravda.com.ua/rss/view_news/' },
  { source: 'Європейська правда', host: 'eurointegration.com.ua', url: 'https://www.eurointegration.com.ua/rss/view_news/' },
  { source: 'BBC Україна', host: 'bbc.com', url: 'https://feeds.bbci.co.uk/ukrainian/rss.xml' },
  { source: 'DW', host: 'dw.com', url: 'https://rss.dw.com/rdf/rss-ukr-all' },
];

const TOPIC = /перемир|припинення вогню|припинити вогонь|режим\S* тиші|мирн\S+ (угод|план|перемовин|переговор|договор|врегулюван)|перемовин|переговор|угод\S* (з|із|між|щодо) (росі|рф|україн)|(завершенн|закінченн|припиненн)\S* війни|закінчиться війна|гарант\S+ безпеки/i;
const WAR = /україн|росі|рф(?![а-яіїєґ])|кремл|путін|зеленськ|київ|києв|москв/i;
const SKIP = /ппо(?![а-яіїєґ])|позиці\S+ (зсу|військ)|за адресою/i;
export const relevant = (title) => TOPIC.test(title) && WAR.test(title) && !SKIP.test(title);

const decode = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '')
  .replace(/&#x([\da-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();

export function parse(xml, feed) {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/g)].flatMap(([block]) => {
    const get = (tag) => decode(block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`))?.[1] ?? '');
    const at = new Date(get('pubDate') || get('dc:date'));
    let url;
    try { url = new URL(get('link')); } catch { return []; }
    const own = url.hostname === feed.host || url.hostname.endsWith(`.${feed.host}`);
    if (!own || url.protocol !== 'https:' || Number.isNaN(+at)) return [];
    for (const k of [...url.searchParams.keys()]) if (/^(utm_|at_|maca)/.test(k)) url.searchParams.delete(k);
    return [{ title: get('title'), source: feed.source, url: url.href, at: at.toISOString() }];
  });
}

export function merge(items, now = Date.now()) {
  const seen = new Set();
  return items.filter((n) => relevant(n.title) && Date.parse(n.at) <= now + 36e5 && now - Date.parse(n.at) < 7 * 864e5)
    .sort((a, b) => b.at.localeCompare(a.at))
    .filter((n) => !seen.has(n.url) && !seen.has(n.title) && seen.add(n.url) && seen.add(n.title)).slice(0, 30);
}

async function main([out = 'docs/data/news.json', previous = out]) {
  const old = await readFile(previous, 'utf8').then(JSON.parse).catch(() => ({ items: [] }));
  const results = await Promise.allSettled(FEEDS.map(async (f) => {
    const res = await fetch(f.url, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const items = parse(await res.text(), f);
    if (!items.length) throw new Error('немає записів');
    return items;
  }));
  results.forEach((r, i) => console.log(FEEDS[i].source, r.status === 'fulfilled' ? `записів ${r.value.length}, за темою ${r.value.filter((n) => relevant(n.title)).length}` : `помилка: ${r.reason.message}`));
  const ok = results.filter((r) => r.status === 'fulfilled').flatMap((r) => r.value);
  if (!ok.length) throw new Error('Жодне видання не відповіло, файл не змінено');
  const known = new Set(FEEDS.map((f) => f.source));
  const items = merge([...ok, ...old.items.filter((n) => known.has(n.source))]);
  await writeFile(out, `${JSON.stringify({ updatedAt: new Date().toISOString(), items }, null, 1)}\n`);
  console.log(`Записано новин: ${items.length}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv.slice(2));
