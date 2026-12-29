import { date, esc, link, links, n1, trend, versus } from './util.js?v=16';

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
  const day = (x) => Date.parse(x) / 864e5;
  // Ставка має фіксований строк. Перераховуємо її рівно на 12 місяців: вважаємо, що шанс розподілено рівномірно в часі.
  const year = (p) => 100 * (1 - (1 - p.value / 100) ** (365 / (day(main.deadline) - day(p.date))));
  const lead = main.points.map((p) => ({ ...p, raw: p.value, value: year(p) }));
  const latest = lead.at(-1);
  const pm = Math.round(latest.value);
  // Metaculus дає дати: 25 % прогнозів — до p25, 50 % — до p50, 75 % — до p75. Між ними беремо пропорційно.
  const target = day(ix.date) + 365;
  const steps = [[day(ix.date), 0], [day(mc.p25), 25], [day(mc.p50), 50], [day(mc.p75), 75]];
  const k = Math.max(1, steps.findIndex(([x]) => x >= target));
  const mcExact = steps[k - 1][1] + ((steps[k][1] - steps[k - 1][1]) * (target - steps[k - 1][0])) / (steps[k][0] - steps[k - 1][0]);
  const mcPct = Math.round(mcExact);
  const index = Math.round((latest.value + mcExact) / 2);
  const targetDate = new Date(target * 864e5).toISOString().slice(0, 10);
  const first = lead[0];
  const pmMove = pm - Math.round(first.value);
  const mark = { good: ['▲', '#15803d'], bad: ['▼', '#c2410c'], flat: ['■', '#64748b'] };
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
    <p class="hero-label">Шанс перемир’я за найближчі 12 місяців</p>
    <p class="hero-num">${index} <small>зі 100</small></p>
    <p class="hero-text">Що вища цифра, то ймовірнішим вважають тривале перемир’я. Це думка людей, які роблять прогнози, а не обіцянка.</p>
    <div class="nowbox"><strong>Чи є перемир’я зараз?</strong> ${!truce ? 'Ні.' : now < Date.parse(truce.start) ? `Ні. Наступна коротка пауза почнеться ${time(truce.start)}.` : `Лише коротка пауза: за графіком до ${time(truce.end)}. Це не тривале перемир’я.`}</div>
    <h4 class="parts-title">З чого складається</h4>
    <div class="parts">
      <div class="part"><span>${link({ name: 'Polymarket', url: 'https://polymarket.com/event/russia-x-ukraine-ceasefire-by' })}: люди ставлять гроші</span><b>${pm}%</b>${bar(pm)}<small>Перемир’я має протриматися 10 днів. Обсяг торгів ${esc(main.volume)}.</small></div>
      <div class="part"><span>${link({ name: 'Metaculus', url: mc.url })}: ${mc.forecasters} прогнозистів</span><b>≈${mcPct}%</b>${bar(mcPct)}<small>Перемир’я має протриматися 30 днів. Відсоток порахували ми з їхніх дат.</small></div>
    </div>
    <p class="sum">(${pm}% + ${mcPct}%) ÷ 2 ≈ <b>${index}</b></p>
    <p class="period-note">Пораховано ${date(ix.date)}, до ${date(targetDate)}. Обидва прогнози важать однаково.</p>
    <h4 class="parts-title">Чому така цифра</h4>
    <ul class="plain">
      <li>Polymarket: з ${date(first.date)} шанс ${pmMove < 0 ? 'знизився' : pmMove > 0 ? 'зріс' : 'не змінився'}${pmMove ? ` з ${Math.round(first.value)}% до ${pm}%` : ''}.</li>
      <li>Metaculus: ${date(mc.before.date)} чекали перемир’я ${date(mc.before.p50)}, тепер ${date(mc.p50)}. ${day(mc.p50) > day(mc.before.p50) ? 'Прогноз відсунувся.' : 'Прогноз наблизився.'} <small>${link(mc.before.src)}</small></li>
    </ul>
    <details class="how"><summary>Як ми рахуємо</summary>
    <p><strong>Чому 12 місяців.</strong> Якби строк був фіксований, шанс падав би сам собою з кожним місяцем, навіть коли нічого не змінилося.</p>
    <p><strong>Polymarket.</strong> Там ставка до ${date(main.deadline)}, сьогодні ${pct(latest.raw)}. Перераховуємо її рівно на 12 місяців.</p>
    <p><strong>Metaculus.</strong> Там дати, а не відсоток: чверть імовірності до ${date(mc.p25)}, половина до ${date(mc.p50)}. Відсоток між ними беремо пропорційно. Обидва перерахунки приблизні.</p></details>
    <details class="how"><summary>Що не входить в індекс</summary>${ix.extra.map((x) => `<p><strong>${esc(x.name)}:</strong> ${esc(x.value)}, прогноз від ${date(x.date)}. ${esc(x.note)}</p>`).join('')}</details>
  </article>
  <article class="card">
    <h3 class="card-title">Що відбувається насправді</h3>
    <p>На цифру індексу ці ознаки не впливають: прогнози їх уже враховують.</p>
    <ul class="why">${ix.signals.map((x) => `<li><b>${esc(x.name)}</b><span class="mark" style="color:${mark[x.state][1]}">${mark[x.state][0]} ${esc(x.word)}</span><p>${esc(x.text)} <small>${date(x.date)}. ${links(x.sources)}</small></p></li>`).join('')}</ul>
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
    <h4 class="parts-title">Шанс за 12 місяців: вгору чи вниз</h4>
    <div class="chart" id="cf-chart"></div>
    <p class="period-note">Цифри на ${lead.map((p) => date(p.date)).join(', ')}. Між ними даних немає.</p>
  </article>
  <article class="card">
    <h3 class="card-title">Новини про перемир’я</h3>
    ${fresh ? `<ul class="feed">${news.items.slice(0, 6).map((n) => `<li><time>${ago(n.at)}</time><p><a href="${esc(n.url)}" target="_blank" rel="noopener nofollow">${esc(n.title)}</a> <small>${esc(n.source)}</small></p></li>`).join('')}</ul><p class="period-note">Оновлено ${ago(news.updatedAt)}. Заголовки збираються автоматично з переліку українських і західних видань, російських у ньому немає</p>` : `<ul class="feed">${events.events.slice(0, 3).map(item).join('')}</ul>`}
    <details><summary>Головні події за 60 днів</summary><ul class="feed">${events.events.slice(fresh ? 0 : 3).map(item).join('')}</ul><p class="period-note">Відібрано вручну, станом на ${date(events.asOf)}</p></details>
  </article>
  <details class="card more"><summary>Детальніше: усі ринки, умови, святкові паузи, джерела</summary><div class="stack" id="cf-details"></div></details>`;
  trend(root.querySelector('#cf-chart'), { labels: lead.map((p) => date(p.date)), values: lead.map((p) => p.value), color: lead.at(-1).value >= lead[0].value ? '#15803d' : '#c2410c', xs: lead.map((p) => Date.parse(p.date)), fmt: (v) => `${Math.round(v)}%` });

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
