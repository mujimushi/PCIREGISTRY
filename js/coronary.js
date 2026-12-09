'use strict';
/* Schematic coronary tree with the six territories of the CathPCI form. Tap a vessel to set its stenosis. */
const TERR = [
  { id: 'lm', t: 'Left main', short: 'LM', d: ['M194 46 C206 52 216 58 226 66'], px: 226, py: 36 },
  { id: 'plad', t: 'Proximal LAD', short: 'Prox LAD', d: ['M226 66 C231 82 236 96 240 112'], px: 190, py: 100 },
  { id: 'mlad', t: 'Mid/distal LAD, diagonals', short: 'Mid LAD', d: ['M240 112 C248 150 252 190 246 228 C242 250 234 266 224 278', 'M243 130 C260 140 276 150 290 162', 'M248 172 C262 182 276 192 288 206'], px: 284, py: 250 },
  { id: 'ramus', t: 'Ramus', short: 'Ramus', d: ['M226 66 C244 82 258 96 270 112'], px: 296, py: 134 },
  { id: 'lcx', t: 'Circumflex, OMs, LPDA, LPL', short: 'LCx', d: ['M226 66 C256 62 290 76 310 100 C326 122 330 160 318 196', 'M300 90 C318 104 330 122 338 140', 'M326 150 C336 164 342 180 344 196'], px: 330, py: 222 },
  { id: 'rca', t: 'RCA, RPDA, RPL, AM', short: 'RCA', d: ['M170 46 C138 50 108 70 92 100 C76 130 72 170 86 202 C100 230 124 248 152 256', 'M152 256 C176 264 200 270 222 276', 'M80 160 C94 170 106 180 118 194', 'M152 256 C162 244 172 232 180 222'], px: 58, py: 118 },
];
const STEN_Q = [0, 30, 50, 70, 80, 90, 95, 99, 100];
const stTxt = v => v == null || v === '' ? '' : v === 'na' ? 'N/A' : v + '%';

/* state: { sten: {lm:{n:'95', g:'', na:false}, ...}, stents: {mlad:true} }; opts: {edit, cur, graft} */
function coronarySVG(st = {}, opts = {}) {
  const sten = st.sten || {}, stents = st.stents || {};
  let s = `<svg viewBox="40 6 320 290" role="group" aria-label="Coronary arteries, tap a vessel to record stenosis"><defs><pattern id="stent" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--ink2)"/><line x1="0" y1="0" x2="0" y2="7" stroke="var(--bg)" stroke-width="3"/></pattern></defs>`;
  s += `<path class="ao" d="M170 8 V38 A12 12 0 0 0 194 38 V8"/><text class="lab" x="182" y="24" text-anchor="middle">Ao</text>`;
  let pills = '';
  for (const T of TERR) {
    const v = sten[T.id] || {}, n = v.na ? 'na' : v.n, hasL = n !== '' && n != null && n !== 'na' && +n >= 50;
    const cls = 'terr' + (opts.cur === T.id ? ' cur' : '');
    s += `<g class="${cls}" data-terr="${T.id}" ${opts.edit ? `tabindex="0" role="button" aria-label="${esc(T.t)}${n ? ', ' + stTxt(n) : ''}"` : ''}>`;
    for (const d of T.d) s += `<path class="vs${hasL ? ' lz' : ''}" d="${d}"/>`;
    if (stents[T.id]) s += `<path class="vs st" d="${T.d[0]}" stroke-width="7"/>`;
    if (opts.edit) for (const d of T.d) s += `<path class="vh" d="${d}"/>`;
    s += `</g>`;
    const label = n ? stTxt(n) : (opts.edit ? T.short : '');
    if (label) {
      const w = Math.max(34, label.length * 7.4 + 12);
      pills += `<g class="pill" pointer-events="none"><rect x="${T.px - w / 2}" y="${T.py - 10}" width="${w}" height="20" rx="10" ${n ? '' : 'style="stroke:var(--line2)"'}/><text x="${T.px}" y="${T.py + .5}" ${n ? '' : 'style="font-weight:400;fill:var(--ink2)"'}>${esc(label)}</text></g>`;
    }
  }
  return s + pills + '</svg>';
}
/* diseased vessels by the usual rule: >=70% in LAD, LCx (ramus counts with LCx) or RCA; left main >=50% counts LAD and LCx */
function vesselCount(sten = {}) {
  const v = id => { const x = sten[id]; return x && !x.na && x.n !== '' && x.n != null ? +x.n : 0; };
  const lad = v('plad') >= 70 || v('mlad') >= 70, lcx = v('lcx') >= 70 || v('ramus') >= 70, rca = v('rca') >= 70, lm = v('lm') >= 50;
  const set = new Set(); if (lad || lm) set.add('LAD'); if (lcx || lm) set.add('LCx'); if (rca) set.add('RCA');
  return { n: set.size, names: [...set], lm };
}
