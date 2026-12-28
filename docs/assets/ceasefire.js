import { date, esc, link, links, n1, trend, versus } from './util.js?v=13';

const pct = (v) => `${n1(v, v % 1 ? 1 : 0)}%`;
const change = (m) => {
  const last = m.points.at(-1);
  return m.points.slice(0, -1).reverse().map((p) => `${versus(last.value - p.value, true)} ${date(p.date)} (було ${pct(p.value)})`);
};

export function renderCeasefire(data, truces, events, news, root) {
  const now = Date.now();
  const time = (s) => `${date(s)}${s.length > 10 ? `, ${s.slice(11, 16)}` : ''}`;
  const side = (name, x) => `<p><strong>${name}:</strong> ${x.claims.map((c) => `${esc(c.who)}: ${esc(c.text_uk)} <small>${link({ name: 'джерело', url: c.url })}, ${esc(c.when)}</small>`).join('<br>')}</p>`;
  const byId = Object.fromEntries(data.main.map((m) => [m.id, m]));
  const ix = data.index;
  const mc = ix.metaculus;
  const main = byId[ix.market];
  const lead = main.points;
  const latest = lead.at(-1);
  // Metaculus дає дату, а не відсоток: 25 % прогнозів — до p25, 50 % — до p50. Кінець 2027 року лежить між ними, беремо пропорційно.
  const day = (x) => Date.parse(x) / 864e5;
  const mcPct = Math.round(25 + (25 * (day(ix.deadline) - day(mc.p25))) / (day(mc.p50) - day(mc.p25)));
  const index = Math.round((latest.value + mcPct) / 2);
  const till = (d) => ({ '2027-03-31': 'До кінця березня 2027', '2027-06-30': 'До кінця червня 2027', '2027-12-31': 'До кінця 2027 року' })[d] ?? `До ${date(d)}`;
  const bar = (v) => `<i><u style="width:${Number(v)}%"></u></i>`;
  const row = (m) => {
    const [was, last] = [m.points.at(-2), m.points.at(-1)];
    const up = was && last.value > was.value;
    return `<div class="part"><span>${esc(till(m.deadline))}</span><b>${pct(last.value)}</b>${bar(last.value)}${was && was.value !== last.value ? `<small style="color:${up ? '#15803d' : '#c2410c'}">${up ? '▲' : '▼'} було ${pct(was.value)} ${date(was.date)}</small>` : ''}</div>`;
  };
  const fresh = news.items.length > 0 && now - Date.parse(news.updatedAt) < 3 * 864e5;
  const ago = (iso) => new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' }).format(new Date(iso));
  const truce = truces.truces.find((t) => Date.parse(t.end) > now);
  const item = (e) => `<li><time>${date(e.date)}</time><p>${esc(e.text_uk)} <small>${links(e.sources)}${e.confirmed_by_two ? '' : ' <span class="warn-text">Не підтверджено двома незалежними джерелами</span>'}</small></p></li>`;
  root.innerHTML = `
  <article class="card hero">
    <p class="hero-label">Індекс перемир’я до кінця 2027 року</p>
    <p class="hero-num">${index} <small>зі 100</small></p>
    <p class="hero-text">Що вища цифра, то ймовірнішим вважають тривале перемир’я. Це думка людей, які роблять прогнози, а не обіцянка.</p>
    <h4 class="parts-title">З чого складається</h4>
    <div class="parts">
      <div class="part"><span>${link({ name: 'Polymarket', url: 'https://polymarket.com/event/russia-x-ukraine-ceasefire-by' })}: люди ставлять гроші</span><b>${pct(latest.value)}</b>${bar(latest.value)}<small>Перемир’я почнеться до кінця 2027 року і протримається 10 днів. Обсяг торгів ${esc(main.volume)}.</small></div>
      <div class="part"><span>${link({ name: 'Metaculus', url: mc.url })}: ${mc.forecasters} прогнозистів</span><b>≈${mcPct}%</b>${bar(mcPct)}<small>Перемир’я протримається 30 днів. Середина їхніх прогнозів: ${date(mc.p50)}. Відсоток на кінець 2027 року порахували ми.</small></div>
    </div>
    <p class="sum">(${pct(latest.value)} + ${mcPct}%) ÷ 2 = <b>${index}</b></p>
    <p class="period-note">Пораховано ${date(ix.date)}. Обидва прогнози важать однаково.</p>
    <details class="how"><summary>Як з дати вийшов відсоток</summary><p>Metaculus називає дату, а не шанс. Чверть імовірності там припадає на час до ${date(mc.p25)}, половина — до ${date(mc.p50)}. Кінець 2027 року лежить між цими датами, тому беремо пропорційно: ≈${mcPct}%. Це наближення.</p>
    <p>Умови трохи різні: Polymarket вимагає 10 днів тиші, Metaculus — 30.</p></details>
    <details class="how"><summary>Що не входить в індекс</summary>${ix.extra.map((x) => `<p><strong>${esc(x.name)}:</strong> ${esc(x.value)}, прогноз від ${date(x.date)}. ${esc(x.note)}</p>`).join('')}</details>
  </article>
  <article class="card">
    <h3 class="card-title">Перевірте самі: живі графіки</h3>
    <p>Їх показують самі майданчики, вони оновлюються без нас. Якщо цифра тут інша, індекс ще не перераховано.</p>
    <div class="live">
      <figure><iframe loading="lazy" title="Polymarket: перемир’я до кінця 2027 року" src="https://embed.polymarket.com/market?market=russia-x-ukraine-ceasefire-by-december-31-2027&buttons=false" height="300"></iframe></figure>
      <figure><iframe loading="lazy" title="Metaculus: коли почнеться взаємне перемир’я" src="https://www.metaculus.com/questions/embed/18546?theme=light&embedTitle=${encodeURIComponent('Коли почнеться взаємне перемир’я?')}&zoom=all" height="360"></iframe></figure>
    </div>
    <p class="period-note">Не видно графіка? У вашій країні майданчик може бути заблокований.</p>
  </article>
  <article class="card">
    <h3 class="card-title">Коли саме, за Polymarket</h3>
    <div class="parts">${ix.ladder.map((id) => row(byId[id])).join('')}</div>
    <h4 class="parts-title">Шанс до кінця 2027 року: вгору чи вниз</h4>
    <div class="chart" id="cf-chart"></div>
    <p class="period-note">Цифри на ${lead.map((p) => date(p.date)).join(', ')}. Між ними даних немає.</p>
  </article>
  ${truce ? `<article class="card slim"><strong>${esc(truce.name_uk)}</strong><span>${now < Date.parse(truce.start) ? `почнеться ${time(truce.start)}` : `за графіком триває до ${time(truce.end)}`}</span></article>` : ''}
  <article class="card">
    <h3 class="card-title">Новини про перемир’я</h3>
    ${fresh ? `<ul class="feed">${news.items.slice(0, 6).map((n) => `<li><time>${ago(n.at)}</time><p><a href="${esc(n.url)}" target="_blank" rel="noopener nofollow">${esc(n.title)}</a> <small>${esc(n.source)}</small></p></li>`).join('')}</ul><p class="period-note">Оновлено ${ago(news.updatedAt)}. Заголовки збираються автоматично з переліку українських і західних видань, російських у ньому немає</p>` : `<ul class="feed">${events.events.slice(0, 3).map(item).join('')}</ul>`}
    <details><summary>Головні події за 60 днів</summary><ul class="feed">${events.events.slice(fresh ? 0 : 3).map(item).join('')}</ul><p class="period-note">Відібрано вручну, станом на ${date(events.asOf)}</p></details>
  </article>
  <details class="card more"><summary>Детальніше: усі ринки, умови, святкові паузи, джерела</summary><div class="stack" id="cf-details"></div></details>`;
  trend(root.querySelector('#cf-chart'), { labels: lead.map((p) => date(p.date)), values: lead.map((p) => p.value), color: lead.at(-1).value >= lead[0].value ? '#15803d' : '#c2410c', xs: lead.map((p) => Date.parse(p.date)), fmt: pct });

  root.querySelector('#cf-details').innerHTML = `
  <article class="card">
    <h3 class="card-title">Усі ринки й умови</h3>
    <div class="market-list">${data.main.map((m) => {
      const last = m.points.at(-1);
      const diffs = change(m);
      return `<div class="market-row"><div class="market-top"><span class="market-q">${esc(m.q)}</span><span class="market-pct">${pct(last.value)}</span></div>
      <div class="prob-bar" aria-hidden="true"><div class="prob-fill" style="width:${Number(last.value)}%"></div></div>
      <p class="row-text"><strong>Станом на ${date(last.date)}${diffs.length ? ":" : "."}</strong> ${diffs.length ? `${esc(diffs.join("; "))}.` : 'Попередніх датованих цифр немає.'}</p>
      <p class="row-text"><strong>Умова.</strong> ${esc(m.cond)}</p>
      <small>${esc(m.platform)}. Строк: ${date(m.deadline)}. Обсяг торгів: ${esc(m.volume)}. Джерела: ${links(m.points.map((p) => ({ ...p.src, date: p.date })))}</small></div>`;
    }).join('')}</div>
  </article>
  <article class="card">
    <h3 class="card-title">Святкові паузи по 48 годин</h3><p>${esc(truces.agreement_note_uk)}</p>
    <div class="legal-grid">${truces.truces.map((t) => {
      const [a, b] = [Date.parse(t.start), Date.parse(t.end)];
      return `<div class="legal-card"><h4>${esc(t.name_uk)}</h4><p><strong>${now < a ? 'Ще не почалося' : now < b ? 'Триває за графіком' : 'Строк минув'}</strong>. ${time(t.start)} — ${time(t.end)} за Києвом. Оголошено ${date(t.announced_date)}.</p>${t.ukraine_says.claims ? side('Україна', t.ukraine_says) + side('Росія', t.russia_says) : '<p>Заяв про дотримання в даних ще немає.</p>'}<small>Заяви сторін станом на ${date(t.status_as_of)}, незалежно не підтверджені. ${links(t.sources.slice(0, 3))}</small></div>`;
    }).join('')}</div>
    <details><summary>Короткі перемир’я раніше у 2026 році</summary>${truces.earlier_2026.map((t) => `<p><strong>${esc(t.name_uk)}</strong> (${date(t.start)} — ${date(t.end)}). ${esc(t.announced_uk)} Україна: ${esc(t.ukraine_says)} Росія: ${esc(t.russia_says)} ${t.confirmed_by_two ? '' : 'Лише одне джерело. '}<small>${links(t.sources)}</small></p>`).join('')}</details>
  </article>
  <article class="card">
    <h3 class="card-title">Архів і ринок, який вводить в оману</h3>
    <div class="market-list">${data.archive.map((m) => `<div class="market-row"><div class="market-top"><span class="market-q">${esc(m.q)}</span><span class="market-pct">${esc(m.prob)}</span></div><p class="row-text">${esc(m.cond)}</p><small>${esc(m.platform)}. Строк: ${esc(m.deadline)}. Станом на ${esc(m.at)}. Обсяг: ${esc(m.volume)}. ${links(m.src)}</small></div>`).join('')}</div>
    <h4>Що дозволяють майданчики</h4>${data.platforms.map((p) => `<p><strong>${esc(p.name)}.</strong> ${esc(p.text)} <small>${links(p.src)}</small></p>`).join('')}
  </article>`;
}
