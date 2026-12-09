'use strict';
/* Small SVG chart kit drawn at real pixel size. Marks: bars <=24px, 4px rounded data ends, 2px lines,
   2px surface gaps, hairline grid, one tooltip per position, a table view beside each chart. */
const CV = n => `var(--${n})`;
function mount(fig, draw) {
  if (!fig) return;
  const go = () => { const W = fig.clientWidth, H = fig.clientHeight; if (W < 20 || H < 20) return; draw(W, H); };
  const ro = new ResizeObserver(go); ro.observe(fig); VIEW.obs.push(ro);
}
function ticks(max, n = 4, min = 0) {
  if (!(max > min)) return [min, min + 1];
  const raw = (max - min) / n, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p;
  const step = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
  const lo = Math.floor(min / step) * step, top = Math.ceil(max / step) * step, out = [];
  for (let v = lo; v <= top + step * 1e-6; v += step) out.push(+v.toFixed(8));
  return out;
}
const compact = v => Math.abs(v) >= 1e9 ? (v / 1e9).toFixed(1).replace(/\.0$/, '') + 'B' : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : Math.abs(v) >= 1e4 ? (v / 1e3).toFixed(0) + 'K' : F.n(v);
const topBar = (x, y, w, h, r = 4) => { r = Math.min(r, w / 2, h); return h <= 0 ? '' : `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`; };
const rightBar = (x, y, w, h, r = 4) => { r = Math.min(r, h / 2, w); return w <= 0 ? '' : `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`; };
/* month names every 1, 2, 3 or 6 months (so January is always named), the year under each January */
function monthAxis(keys, xAt, y) {
  const n = keys.length, sp = n > 1 ? Math.abs(xAt(1) - xAt(0)) : 200;
  const every = [1, 2, 3, 6].find(e => sp * e >= 34) || 12, jan = keys.findIndex(k => k % 12 === 0);
  let s = '';
  keys.forEach((k, i) => {
    if ((k % 12) % every === 0) s += `<text x="${xAt(i)}" y="${y}" text-anchor="middle">${F.m(k)}</text>`;
    if (k % 12 === 0 || (i === 0 && (jan < 0 || jan * sp >= 48))) s += `<text class="yr" x="${xAt(i)}" y="${y + 15}" text-anchor="middle">${Math.floor(k / 12)}</text>`;
  });
  return s;
}
function bindHits(svg, items, show) {
  svg.querySelectorAll('[data-i]').forEach(el => {
    const i = +el.dataset.i;
    const on = e => { svg.querySelectorAll('.on').forEach(x => x.classList.remove('on')); svg.querySelectorAll(`[data-m="${i}"]`).forEach(x => x.classList.add('on')); show(e, items[i], i); };
    el.addEventListener('pointerenter', on); el.addEventListener('focus', on);
    el.addEventListener('pointermove', e => TIP.move(e));
    const off = () => { TIP.hide(); svg.querySelectorAll('.on').forEach(x => x.classList.remove('on')); const c = svg.querySelector('.xh'); if (c) c.setAttribute('opacity', 0); };
    el.addEventListener('pointerleave', off); el.addEventListener('blur', off);
  });
}

/* stacked columns by month; months outside the selected period recede */
function chartStack(fig, o) {
  mount(fig, (W, H) => {
    const { keys, series, rows } = o, n = keys.length;
    const tot = rows.map(r => sum(r)), mx = Math.max(...tot, 1), tk = ticks(mx);
    const L = 44, R = 10, T = 22, B = 42, pw = W - L - R, ph = H - T - B, top = tk[tk.length - 1];
    const band = pw / n, bw = Math.min(24, band * .62), y = v => T + ph - v / top * ph;
    let s = `<svg role="img" aria-label="${esc(o.label || 'Stacked columns by month')}">` + monthAxis(keys, i => L + band * i + band / 2, H - 24);
    for (const v of tk) s += `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${compact(v)}</text>`;
    s += `<line class="ax" x1="${L}" x2="${W - R}" y1="${T + ph}" y2="${T + ph}"/>`;
    keys.forEach((k, i) => {
      const x = L + band * i + (band - bw) / 2, dim = o.hi && !o.hi.has(k);
      let acc = 0; const last = rows[i].reduce((a, v, j) => v > 0 ? j : a, -1);
      s += `<g data-m="${i}" class="mk" opacity="${dim ? .38 : 1}">`;
      rows[i].forEach((v, j) => {
        if (v <= 0) return;
        const y0 = y(acc), y1 = y(acc + v); acc += v;
        const h = y0 - y1 - (j === last ? 0 : 2);
        s += j === last ? `<path class="f${series[j].c.slice(1)}" d="${topBar(x, y1, bw, Math.max(0, y0 - y1))}"/>` : `<rect class="f${series[j].c.slice(1)}" x="${x}" y="${y1 + 2}" width="${bw}" height="${Math.max(0, h)}"/>`;
      });
      s += `</g>`;
    });
    const li = n - 1; s += `<text class="strong halo" x="${L + band * li + band / 2}" y="${y(tot[li]) - 7}" text-anchor="middle">${F.n(tot[li])}</text>`;
    keys.forEach((k, i) => { s += `<rect class="hit" data-i="${i}" tabindex="0" x="${L + band * i}" y="${T}" width="${band}" height="${ph}" aria-label="${esc(F.myl(k))}: ${F.n(tot[i])}"/>`; });
    fig.innerHTML = s + '</svg>';
    bindHits(fig.firstChild, keys, (e, k, i) => TIP.show(e, F.myl(k), [...series.map((se, j) => ({ l: se.name, v: (o.fmt || F.n)(rows[i][j]), c: CV(se.c) })).reverse(), { l: 'Total', v: (o.fmt || F.n)(tot[i]) }]));
  });
}

/* single-series columns with a plan tick per month */
function chartPlan(fig, o) {
  mount(fig, (W, H) => {
    const { keys, vals, plan } = o, n = keys.length;
    const mx = Math.max(...vals, ...plan, 1), tk = ticks(mx), top = tk[tk.length - 1];
    const L = 50, R = 10, T = 18, B = 42, pw = W - L - R, ph = H - T - B;
    const band = pw / n, bw = Math.min(24, band * .62), y = v => T + ph - v / top * ph;
    let s = `<svg role="img" aria-label="${esc(o.label || '')}">` + monthAxis(keys, i => L + band * i + band / 2, H - 24);
    for (const v of tk) s += `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${compact(v)}</text>`;
    s += `<line class="ax" x1="${L}" x2="${W - R}" y1="${T + ph}" y2="${T + ph}"/>`;
    keys.forEach((k, i) => {
      const x = L + band * i + (band - bw) / 2, dim = o.hi && !o.hi.has(k);
      s += `<path data-m="${i}" class="f1 mk" opacity="${dim ? .38 : 1}" d="${topBar(x, y(vals[i]), bw, T + ph - y(vals[i]))}"/>`;
      s += `<line x1="${x - 5}" x2="${x + bw + 5}" y1="${y(plan[i])}" y2="${y(plan[i])}" stroke="var(--ink)" stroke-width="2" stroke-linecap="round"/>`;
    });
    keys.forEach((k, i) => { s += `<rect class="hit" data-i="${i}" tabindex="0" x="${L + band * i}" y="${T}" width="${band}" height="${ph}" aria-label="${esc(F.myl(k))}"/>`; });
    fig.innerHTML = s + '</svg>';
    bindHits(fig.firstChild, keys, (e, k, i) => TIP.show(e, F.myl(k), [{ l: 'Revenue', v: F.pkr(vals[i]), c: CV('s1') }, { l: 'Plan', v: F.pkr(plan[i]), c: CV('ink') }, { l: vals[i] >= plan[i] ? 'Above plan' : 'Below plan', v: F.sign(vals[i] / plan[i] - 1, 1) }]));
  });
}

/* lines over months, crosshair tooltip, optional target line */
function chartLine(fig, o) {
  mount(fig, (W, H) => {
    const { keys, series } = o, n = keys.length, all = series.flatMap(s => s.vals).filter(v => Number.isFinite(v));
    const lo = o.yMin ?? Math.min(...all), hiv = o.yMax ?? Math.max(...all, o.target ? o.target.v : -Infinity);
    const tk = ticks(hiv, 4, lo), y0 = tk[0], y1 = tk[tk.length - 1];
    const L = 44, R = o.endLabel ? 64 : 14, T = 16, B = 42, pw = W - L - R, ph = H - T - B;
    const x = i => L + (n === 1 ? pw / 2 : pw * i / (n - 1)), y = v => T + ph - (v - y0) / (y1 - y0) * ph;
    const fmt = o.fmt || (v => F.n(v));
    let s = `<svg role="img" aria-label="${esc(o.label || '')}">`;
    for (const v of tk) s += `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${(o.tickFmt || fmt)(v)}</text>`;
    s += monthAxis(keys, x, H - 24);
    if (o.target) s += `<line x1="${L}" x2="${W - R}" y1="${y(o.target.v)}" y2="${y(o.target.v)}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="6 4"/>`;
    const ends = [];
    series.forEach(se => {
      const pts = se.vals.map((v, i) => Number.isFinite(v) ? [x(i), y(v)] : null).filter(Boolean);
      if (!pts.length) return;
      if (o.area && series.length === 1) s += `<path d="M${pts[0][0]},${T + ph}L${pts.map(p => p.join(',')).join('L')}L${pts[pts.length - 1][0]},${T + ph}Z" fill="${CV(se.c)}" opacity=".1"/>`;
      s += `<path d="M${pts.map(p => p.join(',')).join('L')}" fill="none" stroke="${CV(se.c)}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      const lp = pts[pts.length - 1];
      s += `<circle cx="${lp[0]}" cy="${lp[1]}" r="4.5" fill="${CV(se.c)}" stroke="var(--bg)" stroke-width="2"/>`;
      if (o.endLabel) ends.push({ x: lp[0] + 9, y: lp[1] + 4, t: fmt([...se.vals].reverse().find(v => Number.isFinite(v))) });
    });
    ends.sort((a, b) => a.y - b.y).forEach((e, i) => { if (i && e.y - ends[i - 1].y < 15) e.y = ends[i - 1].y + 15; });
    ends.forEach(e => { s += `<text class="strong" x="${e.x}" y="${e.y}">${esc(e.t)}</text>`; });
    s += `<line class="xh" x1="0" x2="0" y1="${T}" y2="${T + ph}" stroke="var(--ink2)" stroke-width="1" opacity="0"/>`;
    keys.forEach((k, i) => { const w = pw / Math.max(1, n - 1); s += `<rect class="hit" data-i="${i}" tabindex="0" x="${x(i) - w / 2}" y="${T}" width="${w}" height="${ph}" aria-label="${esc(F.myl(k))}"/>`; });
    fig.innerHTML = s + '</svg>';
    const svg = fig.firstChild, xh = svg.querySelector('.xh');
    bindHits(svg, keys, (e, k, i) => { xh.setAttribute('x1', x(i)); xh.setAttribute('x2', x(i)); xh.setAttribute('opacity', 1); TIP.show(e, F.myl(k), [...series.map(se => ({ l: se.name, v: Number.isFinite(se.vals[i]) ? fmt(se.vals[i]) : '–', c: CV(se.c) })), ...(o.extra ? o.extra(i) : [])]); });
  });
}

/* histogram with a vertical target */
function chartHist(fig, o) {
  mount(fig, (W, H) => {
    const { bins, cut } = o, n = bins.length, mx = Math.max(...bins.map(b => b.n), 1), tk = ticks(mx), top = tk[tk.length - 1];
    const L = 40, R = 10, T = 26, B = 44, pw = W - L - R, ph = H - T - B, bw = pw / n, y = v => T + ph - v / top * ph;
    let s = `<svg role="img" aria-label="${esc(o.label || '')}">`;
    for (const v of tk) s += `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${compact(v)}</text>`;
    bins.forEach((b, i) => {
      const x = L + bw * i + 1, c = b.x0 >= cut ? 'f2' : 'f1';
      s += `<path data-m="${i}" class="${c} mk" d="${topBar(x, y(b.n), Math.max(1, bw - 2), T + ph - y(b.n), 3)}"/>`;
      if (b.x0 % (W < 420 ? 60 : 30) === 0) s += `<text x="${L + bw * i}" y="${H - 26}" text-anchor="middle">${b.x0}</text>`;
    });
    s += `<text x="${L + pw / 2}" y="${H - 6}" text-anchor="middle">${esc(o.xLabel || '')}</text>`;
    const xc = L + bw * bins.findIndex(b => b.x0 >= cut);
    s += `<line x1="${xc}" x2="${xc}" y1="${T - 8}" y2="${T + ph}" stroke="var(--ink)" stroke-width="1.5"/><text class="strong halo" x="${xc + 6}" y="${T - 10}">${esc(o.cutLabel || '')}</text>`;
    s += `<line class="ax" x1="${L}" x2="${W - R}" y1="${T + ph}" y2="${T + ph}"/>`;
    bins.forEach((b, i) => { s += `<rect class="hit" data-i="${i}" tabindex="0" x="${L + bw * i}" y="${T}" width="${bw}" height="${ph}" aria-label="${b.x0} to ${b.x1} minutes: ${b.n}"/>`; });
    fig.innerHTML = s + '</svg>';
    bindHits(fig.firstChild, bins, (e, b) => TIP.show(e, b.last ? `${b.x0} minutes or more` : `${b.x0}–${b.x1 - 1} minutes`, [{ l: 'Primary PCIs', v: F.n(b.n), c: CV(b.x0 >= cut ? 's2' : 's1') }]));
  });
}

/* dot and interval per row (forest plot) with a reference line */
function chartForest(fig, o) {
  mount(fig, (W, H) => {
    const rows = o.rows, n = rows.length, xmax = Math.min(4, Math.max(2, ...rows.map(r => r.hi)) * 1.02);
    const narrow = W < 520, L = narrow ? 86 : 110, R = narrow ? 70 : 128, T = 24, B = 26, pw = W - L - R, rh = (H - T - B) / n;
    const x = v => L + Math.min(v, xmax) / xmax * pw;
    let s = `<svg role="img" aria-label="${esc(o.label || '')}">`;
    for (const v of ticks(xmax, 4)) if (v <= xmax) s += `<line class="gl" x1="${x(v)}" x2="${x(v)}" y1="${T}" y2="${H - B}"/><text x="${x(v)}" y="${H - 8}" text-anchor="middle">${v}</text>`;
    s += `<line x1="${x(1)}" x2="${x(1)}" y1="${T - 10}" y2="${H - B}" stroke="var(--ink)" stroke-width="1.5"/><text class="strong halo" x="${x(1) + 6}" y="${T - 10}">As expected</text>`;
    if (!narrow) s += `<text x="${W}" y="${T - 10}" text-anchor="end">Ratio (95% interval)</text>`;
    rows.forEach((r, i) => {
      const cy = T + rh * i + rh / 2;
      s += `<text class="strong" x="${L - 12}" y="${cy + 4}" text-anchor="end">${esc(r.name)}</text>`;
      s += `<g data-m="${i}" class="mk"><line x1="${x(r.lo)}" x2="${x(r.hi)}" y1="${cy}" y2="${cy}" stroke="var(--ink2)" stroke-width="2" stroke-linecap="round"/>`;
      if (r.hi > xmax) s += `<path d="M${x(xmax) - 6},${cy - 4}L${x(xmax)},${cy}L${x(xmax) - 6},${cy + 4}" fill="none" stroke="var(--ink2)" stroke-width="2"/>`;
      s += `<circle cx="${x(r.oe)}" cy="${cy}" r="6" class="${r.flag ? 'f2' : 'f1'}" stroke="var(--bg)" stroke-width="2"/></g>`;
      s += `<text x="${W}" y="${cy + 4}" text-anchor="end">${r.oe.toFixed(2)}${narrow ? '' : ` (${r.lo.toFixed(2)}–${r.hi.toFixed(2)})`}</text>`;
      s += `<rect class="hit" data-i="${i}" tabindex="0" x="0" y="${cy - rh / 2}" width="${W}" height="${rh}" aria-label="${esc(r.name)} ${r.oe.toFixed(2)}"/>`;
    });
    fig.innerHTML = s + '</svg>';
    bindHits(fig.firstChild, rows, (e, r) => TIP.show(e, r.name, [{ l: 'Deaths observed', v: F.n(r.o) }, { l: 'Deaths expected', v: F.n1(r.e) }, { l: 'Observed / expected', v: r.oe.toFixed(2), c: CV(r.flag ? 's2' : 's1') }, { l: '95% interval', v: r.lo.toFixed(2) + '–' + r.hi.toFixed(2) }, { l: 'Procedures', v: F.n(r.n) }]));
  });
}

/* heat grid, one blue ramp */
function chartHeat(fig, o) {
  mount(fig, (W, H) => {
    const { rows, cols, vals } = o, mx = Math.max(...vals.flat(), 1);
    const L = 40, R = 4, T = 22, B = 4, cw = (W - L - R) / cols.length, ch = (H - T - B) / rows.length;
    const step = v => Math.min(6, Math.floor(v / mx * 7));
    const ramp = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7'];
    let s = `<svg role="img" aria-label="${esc(o.label || '')}">`;
    cols.forEach((c, j) => { if (j % (W < 560 ? 3 : 2) === 0) s += `<text x="${L + cw * j + cw / 2}" y="${T - 8}" text-anchor="middle">${pad(c)}</text>`; });
    rows.forEach((r, i) => {
      s += `<text x="${L - 8}" y="${T + ch * i + ch / 2 + 4}" text-anchor="end">${esc(r)}</text>`;
      cols.forEach((c, j) => { const v = vals[i][j]; s += `<rect data-m="${i * 100 + j}" class="mk" x="${L + cw * j + 1}" y="${T + ch * i + 1}" width="${Math.max(1, cw - 2)}" height="${Math.max(1, ch - 2)}" rx="3" fill="var(--${ramp[step(v)]})"/>`; });
    });
    const items = [];
    rows.forEach((r, i) => cols.forEach((c, j) => { items[i * 100 + j] = { r, c, v: vals[i][j] }; s += `<rect class="hit" data-i="${i * 100 + j}" x="${L + cw * j}" y="${T + ch * i}" width="${cw}" height="${ch}"/>`; }));
    fig.innerHTML = s + '</svg>';
    bindHits(fig.firstChild, items, (e, it) => TIP.show(e, `${it.r} ${pad(it.c)}:00–${pad(it.c)}:59`, [{ l: o.unit || 'Value', v: it.v.toFixed(1) }]));
  });
}

/* points on a real time axis (patient metrics) */
function chartTime(fig, o) {
  mount(fig, (W, H) => {
    const pts = o.pts.filter(p => Number.isFinite(p.v)); if (!pts.length) { fig.innerHTML = '<p class="muted" style="padding:12px 0">No values yet</p>'; return; }
    const t0 = o.from ?? pts[0].t, t1 = o.to ?? pts[pts.length - 1].t;
    const vs = pts.map(p => p.v).concat(o.band ? o.band : []), tk = ticks(Math.max(...vs) * 1.05, 3, o.yMin ?? Math.min(...vs) * .9);
    const L = 36, R = 44, T = 10, B = 22, pw = W - L - R, ph = H - T - B, y0 = tk[0], y1 = tk[tk.length - 1];
    const x = t => L + (t1 === t0 ? pw / 2 : (t - t0) / (t1 - t0) * pw), y = v => T + ph - (v - y0) / (y1 - y0) * ph;
    let s = `<svg role="img" aria-label="${esc(o.label || '')}">`;
    for (const v of tk) s += `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    if (o.band) s += `<rect x="${L}" width="${pw}" y="${y(o.band[1])}" height="${Math.max(0, y(o.band[0]) - y(o.band[1]))}" fill="var(--s3)" opacity=".14"/>`;
    s += `<text x="${L}" y="${H - 5}">${esc(F.my(mkey(t0)))}</text><text x="${W - R}" y="${H - 5}" text-anchor="end">${esc(F.my(mkey(t1)))}</text>`;
    s += `<path d="M${pts.map(p => x(p.t) + ',' + y(p.v)).join('L')}" fill="none" stroke="var(--s1)" stroke-width="2" stroke-linejoin="round"/>`;
    pts.forEach((p, i) => { s += `<circle data-m="${i}" class="mk" cx="${x(p.t)}" cy="${y(p.v)}" r="4" fill="var(--s1)" stroke="var(--bg)" stroke-width="2"/>`; });
    const lp = pts[pts.length - 1];
    s += `<text class="strong" x="${x(lp.t) + 8}" y="${y(lp.v) + 4}">${esc(String(lp.v))}</text>`;
    pts.forEach((p, i) => { s += `<circle class="hit" data-i="${i}" tabindex="0" cx="${x(p.t)}" cy="${y(p.v)}" r="13"/>`; });
    fig.innerHTML = s + '</svg>';
    bindHits(fig.firstChild, pts, (e, p) => TIP.show(e, F.d(p.t), [{ l: o.name, v: p.v + (o.unit ? ' ' + o.unit : ''), c: CV('s1') }, ...(p.note ? [{ l: p.note }] : [])]));
  });
}

/* the patient's journey at true time scale */
function chartJourney(fig, o) {
  mount(fig, (W, H) => {
    const ev = o.events, t0 = o.from, t1 = o.to, L = 16, R = 16, mid = H - 62, LANE = 38;
    const x = t => L + (t - t0) / (t1 - t0) * (W - L - R);
    let s = `<svg role="img" aria-label="Patient journey">`, links = '', dots = '', labels = '', hits = '';
    s += `<line x1="${L}" x2="${W - R}" y1="${mid}" y2="${mid}" stroke="var(--line2)" stroke-width="2"/>`;
    for (let y = new Date(t0).getFullYear() + 1; y <= new Date(t1).getFullYear(); y++) { const t = new Date(y, 0, 1).getTime(); if (t > t0 && t < t1) s += `<line x1="${x(t)}" x2="${x(t)}" y1="${mid - 5}" y2="${mid + 5}" stroke="var(--ink2)"/><text x="${x(t)}" y="${mid + 22}" text-anchor="middle">${y}</text>`; }
    const tx = x(TODAY.getTime());
    s += `<line x1="${tx}" x2="${tx}" y1="${mid - 14}" y2="${mid + 14}" stroke="var(--ink)" stroke-width="1.5"/><text class="strong" x="${tx}" y="${mid + 44}" text-anchor="${tx > W - 24 ? 'end' : 'middle'}">Today</text>`;
    const lanes = [[], [], []];
    const lane = (a, b) => { for (let l = 0; l < lanes.length; l++) if (lanes[l].every(([p, q]) => b + 12 < p || a - 12 > q)) { lanes[l].push([a, b]); return l; } return -1; };
    ev.forEach((e, i) => {
      const ex = x(e.t), future = e.t > TODAY.getTime(), sub = e.sub || F.dm(e.t);
      const w = Math.max(String(e.label).length * 7.4, String(sub).length * 6.6);
      let a = ex - w / 2, anchor = 'middle', lx = ex;
      if (a < 0) { anchor = 'start'; lx = Math.max(0, ex - 6); a = lx; } else if (ex + w / 2 > W) { anchor = 'end'; lx = Math.min(W, ex + 6); a = lx - w; }
      const l = lane(a, a + w);
      dots += `<circle data-m="${i}" class="mk" cx="${ex}" cy="${mid}" r="${e.big ? 8 : 6}" fill="${future ? 'var(--bg)' : e.c ? CV(e.c) : 'var(--s1)'}" stroke="${future ? 'var(--s1)' : 'var(--bg)'}" stroke-width="${future ? 2.5 : 2}"/>`;
      if (l >= 0) {
        const ly = mid - 26 - l * LANE;
        links += `<line x1="${ex}" x2="${ex}" y1="${mid - 8}" y2="${ly + 5}" stroke="var(--line2)"/>`;
        labels += `<text class="strong halo" x="${lx}" y="${ly - 15}" text-anchor="${anchor}">${esc(e.label)}</text><text class="halo" x="${lx}" y="${ly}" text-anchor="${anchor}">${esc(sub)}</text>`;
      }
      hits += `<circle class="hit" data-i="${i}" tabindex="0" cx="${ex}" cy="${mid}" r="14" aria-label="${esc(e.label)}, ${esc(F.d(e.t))}"/>`;
    });
    fig.innerHTML = s + links + dots + labels + hits + '</svg>';
    bindHits(fig.firstChild, ev, (e, it) => TIP.show(e, F.d(it.t), [{ l: it.label, c: it.c ? CV(it.c) : CV('s1') }, ...(it.more || []).map(m => ({ l: m }))]));
  });
}

/* tiny inline pieces */
function spark(vals, c = 's1') {
  const v = vals.filter(Number.isFinite); if (v.length < 2) return '';
  const lo = Math.min(...v), hi = Math.max(...v), W = 200, H = 30, n = vals.length;
  const pts = vals.map((x, i) => Number.isFinite(x) ? [i / (n - 1) * W, H - 3 - (hi === lo ? .5 : (x - lo) / (hi - lo)) * (H - 6)] : null).filter(Boolean);
  const lp = pts[pts.length - 1];
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="M${pts.map(p => p.join(',')).join('L')}" fill="none" stroke="var(--deemph)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/><path d="M${lp[0]},${lp[1]}h0" stroke="var(--${c})" stroke-width="7" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
}
function barsHTML(rows, o = {}) {
  const mx = o.max ?? Math.max(...rows.map(r => r.v), 1e-9);
  return `<div class="bars">${rows.map(r => `<div class="bar" title="${esc(r.l)}: ${esc(r.txt ?? r.v)}"><span>${esc(r.l)}</span><span class="bt"><span class="bf" style="width:${clamp(r.v / mx * 100, 0, 100)}%;${r.c ? `background:var(--${r.c})` : ''}"></span>${r.k != null ? `<span class="bk" style="left:calc(${clamp(r.k / mx * 100, 0, 100)}% - 1px)" title="Target"></span>` : ''}</span><span class="bv">${esc(r.txt ?? F.n(r.v))}</span></div>`).join('')}</div>`;
}
function tallSeg(parts) {
  const tot = sum(parts.map(p => p.v)) || 1;
  return `<div class="tallseg" role="img" aria-label="${esc(parts.map(p => p.l + ' ' + F.p(p.v / tot)).join(', '))}">${parts.map(p => { const sh = p.v / tot; return sh <= 0 ? '' : `<div style="flex:${sh} 1 0;background:var(--${p.c})" class="${p.c === 's4' ? 'dk' : ''}" title="${esc(p.l)}: ${F.n(p.v)} (${F.p(sh)})">${sh > .09 ? F.p(sh) : ''}</div>`; }).join('')}</div>`;
}
function legend(items, line) { return `<div class="lg">${items.map(i => `<span><i class="${line ? 'line' : ''}" style="background:var(--${i.c})"></i>${esc(i.l)}</span>`).join('')}</div>`; }
function tableView(head, rows) { return `<div class="scroll"><table class="ttable"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; }
