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

/** Простий графік «як на біржі»: площа, остання точка, значення під пальцем. */
export function trend(el, { labels, values, color, max, fmt, xs = values.map((_, i) => i) }) {
  el.innerHTML = '<svg role="img"></svg><div class="chart-tip" hidden></div>';
  const [svg, tip] = el.children;
  const H = 230; const [L, R, T, B] = [4, 14, 14, 26];
  const n = values.length;
  svg.setAttribute('aria-label', `${labels[0]}: ${fmt(values[0])}; ${labels.at(-1)}: ${fmt(values.at(-1))}`);
  const draw = () => {
    const w = svg.clientWidth;
    if (!w) return;
    const top = max ?? Math.max(...values) * 1.12;
    const pos = (i) => (xs[i] - xs[0]) / (xs[n - 1] - xs[0]);
    const x = (i) => L + (w - L - R) * pos(i);
    const y = (v) => T + (H - T - B) * (1 - v / top);
    const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
    const mid = Math.round((n - 1) / 2);
    const marks = [...new Set(pos(mid) > 0.35 && pos(mid) < 0.65 ? [0, mid, n - 1] : [0, n - 1])];
    svg.setAttribute('viewBox', `0 0 ${w} ${H}`);
    svg.setAttribute('height', H);
    svg.innerHTML = `<line class="grid" x1="${L}" x2="${w - R}" y1="${y(0)}" y2="${y(0)}"/>
      <path d="${line}L${x(n - 1)} ${y(0)}L${x(0)} ${y(0)}Z" fill="${color}" opacity=".12"/>
      <path d="${line}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
      ${marks.map((i, k) => `<text x="${x(i)}" y="${H - 6}" style="text-anchor:${k === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}">${esc(labels[i])}</text>`).join('')}
      <line class="cursor" y1="${T}" y2="${y(0)}" visibility="hidden"/><circle class="dot" r="5" fill="${color}" stroke="#fff" stroke-width="2" cx="${x(n - 1)}" cy="${y(values[n - 1])}"/>`;
    const [cur, dot] = [svg.querySelector('.cursor'), svg.querySelector('.dot')];
    el.onpointermove = (e) => {
      const px = e.clientX - el.getBoundingClientRect().left;
      const i = xs.reduce((best, _, k) => (Math.abs(x(k) - px) < Math.abs(x(best) - px) ? k : best), 0);
      cur.setAttribute('x1', x(i)); cur.setAttribute('x2', x(i)); cur.setAttribute('visibility', 'visible');
      dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(values[i]));
      tip.innerHTML = `<strong>${esc(fmt(values[i]))}</strong><br>${esc(labels[i])}`;
      tip.hidden = false;
      tip.style.left = `${Math.max(0, Math.min(w - tip.offsetWidth, x(i) - tip.offsetWidth / 2))}px`;
    };
    el.onpointerleave = () => { tip.hidden = true; cur.setAttribute('visibility', 'hidden'); dot.setAttribute('cx', x(n - 1)); dot.setAttribute('cy', y(values[n - 1])); };
  };
  new ResizeObserver(draw).observe(el);
}
