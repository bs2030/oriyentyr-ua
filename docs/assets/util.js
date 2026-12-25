export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const date = (s) => (/^\d{4}-\d\d-\d\d/.test(s || '') ? `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}` : esc(s));
export const n1 = (v, d = 1) => (v == null ? '<span class="nodata">немає даних</span>' : v.toFixed(d).replace('.', ','));
export const sign = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1).replace('.', ',').replace(',0', '')}`;
export const link = (s, extra = '') =>
  /^https:\/\//.test(s.url || '') ? `<a href="${esc(s.url)}" target="_blank" rel="noopener nofollow">${esc(s.name)}</a>${extra}` : esc(s.name) + extra;
export const links = (list) => list.map((s) => link(s, s.date ? `, ${date(s.date)}` : '')).join('; ');
const MON = ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень', 'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'];
export const month = (m) => `${MON[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
const MON_IN = ['січні', 'лютому', 'березні', 'квітні', 'травні', 'червні', 'липні', 'серпні', 'вересні', 'жовтні', 'листопаді', 'грудні'];
export const monthIn = (m) => `${MON_IN[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
/** «на 2,5 нижче, ніж» або «на 4 пункти вище, ніж» */
export const versus = (v, points = false) => {
  const r = Math.round(Math.abs(v) * 10) / 10;
  if (!r) return 'стільки ж, як';
  const n = r % 1 ? 1.5 : r;
  const word = n === 1.5 ? 'пункта' : n % 10 === 1 && n % 100 !== 11 ? 'пункт' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'пункти' : 'пунктів';
  return `на ${String(r).replace('.', ',')}${points ? ` ${word}` : ''} ${v > 0 ? 'вище' : 'нижче'}, ніж`;
};

/** Лінійний графік 0–10 з підказкою. series: [{name, color, dash, values}] */
export function chart(el, { series, count, label, ticks, aria, height = 260 }) {
  el.innerHTML = `<svg role="img" aria-label="${esc(aria)}"></svg><div class="chart-tip" hidden></div>`;
  const [svg, tip] = el.children;
  const draw = () => {
    const w = svg.clientWidth;
    if (!w) return;
    const [L, R, T, B] = [24, 10, 10, 24];
    const x = (i) => L + ((w - L - R) * i) / (count - 1);
    const y = (v) => T + (height - T - B) * (1 - v / 10);
    let out = [0, 2, 4, 6, 8, 10].map((v) => `<line x1="${L}" x2="${w - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('');
    out += ticks.map(([i, t]) => `<text x="${x(i)}" y="${height - 5}">${esc(t)}</text>`).join('');
    for (const s of series) {
      let d = '';
      let pen = false;
      s.values.forEach((v, i) => {
        if (v == null) { pen = false; return; }
        if (!pen && s.values[i + 1] == null) out += `<circle cx="${x(i)}" cy="${y(v)}" r="2.5" fill="${s.color}"/>`;
        d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
        pen = true;
      });
      out += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round"${s.dash ? ' stroke-dasharray="6 5"' : ''}/>`;
    }
    svg.setAttribute('viewBox', `0 0 ${w} ${height}`);
    svg.setAttribute('height', height);
    svg.innerHTML = `${out}<line class="cursor" y1="${T}" y2="${height - B}" visibility="hidden"/>`;
    const cur = svg.querySelector('.cursor');
    el.onpointermove = (e) => {
      const i = Math.max(0, Math.min(count - 1, Math.round(((e.clientX - el.getBoundingClientRect().left - L) / (w - L - R)) * (count - 1))));
      cur.setAttribute('x1', x(i)); cur.setAttribute('x2', x(i)); cur.setAttribute('visibility', 'visible');
      tip.innerHTML = `<strong>${esc(label(i))}</strong><br>${series.map((s) => `${esc(s.name)}: ${s.values[i] == null ? 'немає даних' : n1(s.values[i])}`).join('<br>')}`;
      tip.hidden = false;
      tip.style.left = `${Math.max(0, Math.min(w - tip.offsetWidth, x(i) + (x(i) > w / 2 ? -tip.offsetWidth - 10 : 10)))}px`;
    };
    el.onpointerleave = () => { tip.hidden = true; cur.setAttribute('visibility', 'hidden'); };
  };
  new ResizeObserver(draw).observe(el);
}
