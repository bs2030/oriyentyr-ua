import { date, esc, link, links, n1, versus } from './util.js';

const pct = (v) => `${n1(v, v % 1 ? 1 : 0)}%`;
const change = (m) => {
  const last = m.points.at(-1);
  return m.points.slice(0, -1).reverse().map((p) => `${versus(last.value - p.value, true)} ${date(p.date)} (було ${pct(p.value)})`);
};

export function headline(data) {
  const m = data.main[0];
  return { value: pct(m.points.at(-1).value), date: date(m.points.at(-1).date), changes: change(m), src: links([m.points.at(-1).src]) };
}

export function renderCeasefire(data, truces, events, root) {
  const now = Date.now();
  const time = (s) => `${date(s)}${s.length > 10 ? `, ${s.slice(11, 16)}` : ''}`;
  const side = (name, x) => `<p><strong>${name}:</strong> ${x.claims.map((c) => `${esc(c.who)}: ${esc(c.text_uk)} <small>${link({ name: 'джерело', url: c.url })}, ${esc(c.when)}</small>`).join('<br>')}</p>`;
  root.innerHTML = `
  <article class="card">
    <h3 class="card-title">Чи стало перемир’я ближчим</h3>
    <p>Картина змішана. Шанси на перемир’я від 10 днів до кінця 2027 року за 12 днів трохи зросли, але вони нижчі, ніж на початку листопада. Шанси на підписання мирної угоди падають.</p>
    <p class="note-box">Портал сам нічого не прогнозує. Імовірність ринку — це думка його учасників, а не факт. Ринки з різними умовами не можна порівнювати чи усереднювати. Цифри взято в різні дні з різних публікацій, даних рівно за 7 і 30 днів немає.</p>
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
    <h3 class="card-title">Перемовини: головне за 60 днів</h3><p class="meta-row">Відібрано вручну, станом на ${date(events.asOf)}</p>
    <ul class="news-list">${events.events.map((e) => `<li class="news-item"><strong>${date(e.date)}</strong> ${esc(e.text_uk)}<br><small>${links(e.sources)}${e.confirmed_by_two ? '' : ' <span class="warn-text">Не підтверджено двома незалежними джерелами</span>'}</small></li>`).join('')}</ul>
  </article>
  <article class="card">
    <h3 class="card-title">Архів і ринок, який вводить в оману</h3>
    <div class="market-list">${data.archive.map((m) => `<div class="market-row"><div class="market-top"><span class="market-q">${esc(m.q)}</span><span class="market-pct">${esc(m.prob)}</span></div><p class="row-text">${esc(m.cond)}</p><small>${esc(m.platform)}. Строк: ${esc(m.deadline)}. Станом на ${esc(m.at)}. Обсяг: ${esc(m.volume)}. ${links(m.src)}</small></div>`).join('')}</div>
    <h4>Що дозволяють майданчики</h4>${data.platforms.map((p) => `<p><strong>${esc(p.name)}.</strong> ${esc(p.text)} <small>${links(p.src)}</small></p>`).join('')}
  </article>`;
}
