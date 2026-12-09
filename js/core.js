'use strict';
/* Shared helpers: DOM, escaping, seeded random, dates, formatting, icons, tooltip, toast, dialog, state */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = a => a.reduce((s, v) => s + v, 0);
const median = a => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

const DAY = 864e5;
const TODAY = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; })();
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad = n => String(n).padStart(2, '0');
const mkey = t => { const d = new Date(t); return d.getFullYear() * 12 + d.getMonth(); };
const mstart = k => new Date(Math.floor(k / 12), k % 12, 1).getTime();
const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
const ymd = t => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const hm = t => { const d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const parseYmd = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : NaN; };
const parseDT = s => { const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime() : NaN; };
const CUR_KEY = mkey(TODAY.getTime());
const LAST_FULL = CUR_KEY - 1;

const F = {
  n: v => Math.round(v).toLocaleString('en-US'),
  n1: v => (Math.round(v * 10) / 10).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  p: (v, d = 0) => (v * 100).toFixed(d) + '%',
  pkr: v => v >= 1e9 ? 'PKR ' + (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? 'PKR ' + (v / 1e6).toFixed(v >= 1e8 ? 0 : 1) + 'M' : 'PKR ' + Math.round(v / 1e3) + 'K',
  pkrS: v => v >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(v >= 1e8 ? 0 : 1) + 'M' : Math.round(v / 1e3) + 'K',
  d: t => { const d = new Date(t); return d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear(); },
  dm: t => { const d = new Date(t); return d.getDate() + ' ' + MON[d.getMonth()]; },
  my: k => MON[k % 12] + ' ' + Math.floor(k / 12),
  myl: k => MONL[k % 12] + ' ' + Math.floor(k / 12),
  m: k => MON[k % 12],
  dt: t => F.d(t) + ', ' + hm(t),
  ago: t => { const d = Math.round((TODAY.getTime() - new Date(t).setHours(0, 0, 0, 0)) / DAY); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 45 ? d + ' days ago' : d < 400 ? Math.round(d / 30.4) + ' months ago' : (d / 365).toFixed(1) + ' years ago'; },
  sign: (v, d = 0) => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v * 100).toFixed(d) + '%',
  pts: (v, d = 1) => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v * 100).toFixed(d) + ' pts',
};

/* icons: 24px stroke set, drawn for this prototype */
const IC = {
  today: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M8 3v4M16 3v4M3.5 10h17M8 14h3"/>',
  overview: '<path d="M4 20h16M7 16.5v-5M12 16.5V6M17 16.5v-8"/>',
  quality: '<path d="M12 20.5s-7.5-4.6-8.9-9.6A4.8 4.8 0 0 1 12 6.7a4.8 4.8 0 0 1 8.9 4.2C19.5 15.9 12 20.5 12 20.5Z"/><path d="M6.5 12.5h3l1.4-2.6 2.2 5 1.4-2.4h3"/>',
  patients: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18.2 14a6.5 6.5 0 0 1 3.3 6"/>',
  phone: '<path d="M5.2 3.8h3.6l1.9 4.8-2.4 1.5a11.4 11.4 0 0 0 5.4 5.4l1.5-2.4 4.8 1.9v3.6a2 2 0 0 1-2.2 2A16.6 16.6 0 0 1 3.2 6a2 2 0 0 1 2-2.2Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  checkc: '<circle cx="12" cy="12" r="8.5"/><path d="m8.2 12.3 2.6 2.6 5-5.3"/>',
  alert: '<path d="M12 4 2.8 19.5h18.4L12 4Z"/><path d="M12 10v4.4M12 17.2v.1"/>',
  dot: '<circle cx="12" cy="12" r="4.5" fill="currentColor" stroke="none"/>',
  pencil: '<path d="M4 20h4L19.4 8.6a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="m14.5 7.5 3 3"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  scan: '<path d="M4 7.5V5h3M17 5h3v2.5M20 16.5V19h-3M7 19H4v-2.5M8 9v6M10.5 9v6M13.5 9v6M16 9v6"/>',
  flask: '<path d="M9 3h6M10 3v6L4.6 18.4A1.8 1.8 0 0 0 6.2 21h11.6a1.8 1.8 0 0 0 1.6-2.6L14 9V3"/><path d="M7.4 15h9.2"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.2A1.2 1.2 0 0 0 14.8 4H5.2A1.2 1.2 0 0 0 4 5.2v9.6A1.2 1.2 0 0 0 5.2 16H8"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  chevl: '<path d="m15 6-6 6 6 6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  doc: '<path d="M6 3h8l4 4v14H6Z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  sheet: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M8 7.5h8M8 11.5h8M8 15.5h5"/>',
  bolt: '<path d="M13 3 5 13.5h6l-1 7.5 8-10.5h-6l1-7.5Z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
  swap: '<path d="M15 4h3.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H15M10 16l4-4-4-4M14 12H4"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.1"/>',
  up: '<path d="M12 19V5M6.5 10.5 12 5l5.5 5.5"/>',
  down: '<path d="M12 5v14M6.5 13.5 12 19l5.5-5.5"/>',
  flat: '<path d="M5 12h14"/>',
  wand: '<path d="m4 20 11-11M14 4l1 2.5L17.5 7.5 15 8.5 14 11l-1-2.5L10.5 7.5 13 6.5 14 4ZM19 12l.6 1.4 1.4.6-1.4.6L19 16l-.6-1.4-1.4-.6 1.4-.6L19 12Z"/>',
  table: '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M3.5 10h17M3.5 14.5h17M9.5 10v9"/>',
  heart: '<path d="M12 20.5s-7.5-4.6-8.9-9.6A4.8 4.8 0 0 1 12 6.7a4.8 4.8 0 0 1 8.9 4.2C19.5 15.9 12 20.5 12 20.5Z"/>',
  play: '<path d="M7 5v14l11-7Z"/>',
};
const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${IC[n] || ''}</svg>`;
const LOGO = `<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="10" fill="#ffffff" fill-opacity=".14"/><path d="M20 31s-10-6-11.8-12.6A6.3 6.3 0 0 1 20 13a6.3 6.3 0 0 1 11.8 5.4C30 25 20 31 20 31Z" fill="#ff6f8f"/><path d="M6 21h7l2-4 3.5 9 3-7 1.6 2H34" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* tooltip: rows built as text */
const TIP = {
  el: null,
  show(e, title, rows) {
    const t = this.el || (this.el = $('#tip'));
    t.textContent = '';
    if (title) { const h = document.createElement('div'); h.className = 'tt'; h.textContent = title; t.append(h); }
    for (const r of rows) {
      const d = document.createElement('div'); d.className = 'tr';
      if (r.c) { const k = document.createElement('i'); k.className = 'k'; k.style.background = r.c; d.append(k); }
      const l = document.createElement('span'); l.textContent = r.l; d.append(l);
      if (r.v != null) { const b = document.createElement('b'); b.textContent = r.v; d.append(b); }
      t.append(d);
    }
    t.hidden = false;
    this.move(e);
  },
  move(e) {
    const t = this.el; if (!t || t.hidden) return;
    let x, y;
    if (e && e.clientX != null && !(e.type === 'focus' || e.type === 'focusin')) { x = e.clientX; y = e.clientY; }
    else { const r = (e && e.target || document.body).getBoundingClientRect(); x = r.left + r.width / 2; y = r.top; }
    const w = t.offsetWidth, h = t.offsetHeight, vw = innerWidth;
    let lx = x + 14, ly = y - h - 12;
    if (lx + w > vw - 8) lx = x - w - 14;
    if (lx < 8) lx = 8;
    if (ly < 8) ly = y + 18;
    t.style.left = lx + 'px'; t.style.top = ly + 'px';
  },
  hide() { if (this.el) this.el.hidden = true; },
};

function toast(msg, ms = 3200) {
  const box = $('#toast'), d = document.createElement('div');
  d.textContent = msg; while (box.children.length > 1) box.firstChild.remove(); box.append(d);
  setTimeout(() => d.remove(), ms);
}

/* dialog built into the page (no alert/confirm in the sandbox) */
const DLG = {
  prev: null,
  open(html, cls = '') {
    const el = $('#dlg');
    this.prev = document.activeElement;
    el.innerHTML = `<div class="dlg ${cls}" role="dialog" aria-modal="true" aria-labelledby="dlg-t">${html}</div>`;
    el.hidden = false;
    const f = el.querySelector('[autofocus]') || el.querySelector('button, input, select, a[href]');
    if (f) f.focus();
  },
  close() {
    const el = $('#dlg'); el.hidden = true; el.innerHTML = '';
    if (this.prev && this.prev.isConnected) this.prev.focus();
  },
  get isOpen() { return !$('#dlg').hidden; },
};
document.addEventListener('keydown', e => { if (e.key === 'Escape' && DLG.isOpen) DLG.close(); });
document.addEventListener('click', e => { if (e.target.id === 'dlg') DLG.close(); if (e.target.closest('[data-close]')) DLG.close(); });

/* charts register their observers here so a page change can drop them */
const VIEW = { obs: [], timers: [] };
function clearView() { for (const o of VIEW.obs) o.disconnect(); VIEW.obs = []; for (const t of VIEW.timers) clearInterval(t); VIEW.timers = []; TIP.hide(); }

/* app state: role, filters, records being filled; kept in this browser only */
const S = {
  user: null,
  filter: { period: '12m', centre: 'all' },
  recs: {},      // record id -> { id, reg, pid, data, stage, created, updated, status, clicks, ms }
  seq: 1,
  fudone: {},    // follow-up calls logged in this demo
  fuatt: {},     // unanswered call attempts logged in this demo
  view: 'quick', // quick | paper
  demo: 0, demoDay: '',
};
const STORE = 'cardiac-registry-proto-1';
const snapshot = () => ({ user: S.user, filter: S.filter, recs: S.recs, seq: S.seq, fudone: S.fudone, fuatt: S.fuatt, view: S.view, demo: S.demo, demoDay: S.demoDay });
function persist() {
  try { localStorage.setItem(STORE, JSON.stringify(snapshot())); } catch (e) { /* storage may be blocked */ }
}
function restore(hot) {
  let snap = hot && hot.recs ? hot : null;
  if (!snap) { try { snap = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { snap = null; } }
  if (!snap) return;
  S.user = snap.user || null; S.recs = snap.recs || {}; S.seq = snap.seq || 1; S.fudone = snap.fudone || {}; S.fuatt = snap.fuatt || {};
  S.view = snap.view || 'quick'; S.demo = snap.demo || 0; S.demoDay = snap.demoDay || '';
  if (snap.filter && snap.filter.period) S.filter = { period: snap.filter.period, centre: snap.filter.centre ?? 'all' };
}
