import { date, esc, links } from './util.js?v=16';

const DRAFT = '<span class="draft-badge">Чернетка, на перевірку адвокатом</span>';

export function renderReturn(data, root) {
  root.innerHTML = data.sections.map((s) => `
  <article class="card">
    <h3 class="card-title">${esc(s.title)}</h3>
    ${s.items.map((i) => `<section class="topic">
      <h4>${esc(i.title)}</h4>
      ${i.legal ? DRAFT : ''}
      ${i.text.map((t) => `<p>${esc(t)}</p>`).join('')}
      <small>Джерела: ${links(i.sources)}. Перевірено ${date(i.checked)}.${i.law ? ` Чинна редакція: ${links(i.law)} (відкрийте самі: порталу цей сайт автоматично не відкрився).` : ''}</small>
    </section>`).join('')}
  </article>`).join('');
}
