import { date, esc, link, links, n1, trend, versus } from './util.js?v=8';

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
  const parts = data.index.parts.map((p) => ({ ...p, last: byId[p.id].points.at(-1), was: byId[p.id].points.at(-2) }));
  const index = parts.reduce((a, p) => a + p.last.value, 0) / parts.length;
  const lead = byId[parts[0].id].points;
  const move = (p) => {
    if (!p.was) return '';
    const up = p.last.value > p.was.value;
    return `<small style="color:${up ? '#15803d' : '#c2410c'}">${up ? '▲' : '▼'} було ${pct(p.was.value)} ${date(p.was.date)}</small>`;
  };
  const fresh = news.items.length > 0 && now - Date.parse(news.updatedAt) < 3 * 864e5;
  const ago = (iso) => new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' }).format(new Date(iso));
  const truce = truces.truces.find((t) => Date.parse(t.end) > now);
  const item = (e) => `<li><time>${date(e.date)}</time><p>${esc(e.text_uk)} <small>${links(e.sources)}${e.confirmed_by_two ? '' : ' <span class="warn-text">Не підтверджено двома незалежними джерелами</span>'}</small></p></li>`;
  root.innerHTML = `
  <article class="card hero">
    <p class="hero-label">Індекс миру до кінця 2027 року</p>
    <p class="hero-num">${Math.round(index)} <small>зі 100</small></p>
    <p class="hero-text">Що вища цифра, то ближчим вважають мир люди, які ставлять на це гроші. Це їхня думка, а не передбачення.</p>
    <div class="parts">${parts.map((p) => `<div class="part"><span>${esc(p.label)}</span><b>${pct(p.last.value)}</b><i><u style="width:${p.last.value}%"></u></i>${move(p)}<small>${esc(byId[p.id].platform)} станом на ${date(p.last.date)}, джерело: ${link(p.last.src)}</small></div>`).join('')}</div>
    <div class="others"><h4>Що кажуть інші майданчики</h4><p>До індексу не входять: умови в них інші.</p>
      ${(data.others ?? []).map((o) => `<p><strong>${esc(o.platform)}.</strong> ${link({ name: o.q, url: o.url })}<br><small>${esc(o.note)}</small></p>`).join('')}</div>
    <details class="how"><summary>Як ми рахуємо</summary><p>Беремо три відсотки з ринку прогнозів Polymarket: перемир’я, вибори, мирна угода. Усі до кінця 2027 року. Складаємо й ділимо на три: (${parts.map((p) => n1(p.last.value, p.last.value % 1 ? 1 : 0)).join(' + ')}) ÷ 3 = ${n1(index)}. Умови в цих ринків різні, тому індекс показує загальний настрій, а не точний шанс миру. На ринку виборів торгів мало, його відсоток стрибає найсильніше. Індекс рахуємо з ${date(data.index.since)}.</p></details>
  </article>
  <article class="card">
    <h3 class="card-title">Шанс на перемир’я: вгору чи вниз</h3>
    <div class="chart" id="cf-chart"></div>
    <p class="period-note">Цифри на ${lead.map((p) => date(p.date)).join(', ')}. Між ними даних немає.</p>
  </article>
  ${truce ? `<article class="card slim"><strong>${esc(truce.name_uk)}</strong><span>${now < Date.parse(truce.start) ? `почнеться ${time(truce.start)}` : `за графіком триває до ${time(truce.end)}`}</span></article>` : ''}
  <article class="card">
    <h3 class="card-title">Новини про перемир’я</h3>
    ${fresh ? `<ul class="feed">${news.items.slice(0, 6).map((n) => `<li><time>${ago(n.at)}</time><p><a href="${esc(n.url)}" target="_blank" rel="noopener nofollow">${esc(n.title)}</a> <small>${esc(n.source)}</small></p></li>`).join('')}</ul><p class="period-note">Стрічка оновлюється сама, лише українські та західні видання</p>` : `<ul class="feed">${events.events.slice(0, 3).map(item).join('')}</ul>`}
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
