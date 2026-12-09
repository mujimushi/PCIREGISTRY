'use strict';
/* Shell, router and start-up */
const PAGE = { today: pgToday, overview: pgOverview, quality: pgQuality, patients: pgPatients, followups: pgFollowups, new: pgNew };
let LAST_ROUTE = null;

function shell(cur, inner) {
  const u = S.user, nav = NAV[u.id] || NAV.exec, where = u.centre === 'all' ? 'All centres' : CENTRES[u.centre].name;
  const fuN = u.id === 'exec' ? 0 : fuItems(userScope()).filter(x => x.due < TODAY.getTime() + DAY).length;
  const todayN = u.id === 'doc' ? Object.values(S.recs).filter(r => r.sched).length : u.id === 'reg' ? Object.values(S.recs).filter(r => r.status !== 'complete' && labIdx(REGS[r.reg]) !== firstOpen(r).i).length : 0;
  const cnt = h => h === 'followups' && fuN ? `<span class="cnt">${fuN}</span>` : h === 'today' && todayN ? `<span class="cnt">${todayN}</span>` : '';
  return `<div class="app">
  <aside class="side" id="side" aria-label="Main menu">
    <a class="brand" href="#${u.home}">${LOGO}<span><b>Cardiac Registry</b><small>Prototype · sample data</small></span></a>
    ${u.id !== 'exec' ? `<a class="newbtn" href="#new" title="New record">${ic('plus')}<span class="nl">New record</span></a>` : ''}
    ${nav.map(([h, l, i]) => `<a class="nav" href="#${h}" title="${esc(l)}" ${cur === h ? 'aria-current="page"' : ''}>${ic(i)}<span class="nl">${esc(l)}</span>${cnt(h)}</a>`).join('')}
    <div class="me"><div class="mt"><b>${esc(u.name)}</b><small>${esc(u.role)} · ${esc(where)}</small></div><a href="#signin" title="Switch role">${ic('swap')}<span class="nl">Switch role</span></a></div>
  </aside>
  <div class="main">
    <header class="top"><button type="button" data-menu aria-label="Open the menu">${ic('menu')}</button><a class="brand" href="#${u.home}">${LOGO}<span><b>Cardiac Registry</b></span></a></header>
    <main class="view" id="main">${inner}</main>
  </div></div>`;
}
function openMenu(on) {
  const side = $('#side'); if (!side) return;
  side.classList.toggle('open', on);
  let sc = $('.scrim');
  if (on && !sc) { sc = document.createElement('div'); sc.className = 'scrim'; sc.addEventListener('click', () => openMenu(false)); document.body.append(sc); const f = side.querySelector('a'); if (f) f.focus(); }
  else if (!on && sc) sc.remove();
}
function go(hash) { if (location.hash === '#' + hash) route(); else location.hash = hash; }

function route() {
  clearView(); openMenu(false);
  if (DLG.isOpen) DLG.close();
  const h = location.hash.replace(/^#/, ''), app = $('#app'), moved = h !== LAST_ROUTE;
  LAST_ROUTE = h;
  if (!S.user || h === 'signin') {
    app.innerHTML = signinHTML();
    $$('[data-persona]').forEach(b => b.addEventListener('click', () => signIn(b.dataset.persona)));
    if (moved) scrollTo(0, 0);
    return;
  }
  let m = /^rec-(r\d+)$/.exec(h);
  if (m) {
    if (!S.recs[m[1]]) { location.replace('#' + S.user.home); return; }
    app.innerHTML = shell('', renderEntry(m[1]));
    bindEntry(m[1]);
    if (moved) scrollTo(0, 0);
    return;
  }
  m = /^patient-(\d+)$/.exec(h);
  const fn = m ? () => pgPatient(+m[1]) : PAGE[h];
  if (!fn) { location.replace('#' + S.user.home); return; }
  const pg = fn();
  app.innerHTML = shell(pg.nav, pg.html);
  if (pg.mount) pg.mount();
  if (moved) scrollTo(0, 0);
}

/* controls that appear on several pages, handled once */
document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('[data-menu]')) { openMenu(true); return; }
  if (t.closest('.side.open a')) { openMenu(false); }
  const tv = t.closest('[data-tv]');
  if (tv) { const c = tv.closest('.card'), on = !c.classList.contains('show-table'); c.classList.toggle('show-table', on); tv.setAttribute('aria-pressed', String(on)); tv.lastChild.textContent = on ? 'Chart' : 'Table'; return; }
  const op = t.closest('[data-open]');
  if (op && !t.closest('a')) { const rec = S.recs[op.dataset.open]; if (rec) { if (op.dataset.st != null) rec.stage = +op.dataset.st; persist(); go('rec-' + rec.id); } return; }
  const call = t.closest('[data-call]');
  if (call) { callDialog(call.dataset.call); return; }
  const cq = t.closest('#dlg [data-cq]');
  if (cq) {
    CALL.taps++; const k = cq.dataset.cq; CALL.st[k] = CALL.st[k] === cq.dataset.v ? undefined : cq.dataset.v;
    const keep = new Set(callQ().map(x => x[0])); for (const x of Object.keys(CALL.st)) if (!keep.has(x) || CALL.st[x] === undefined) delete CALL.st[x];
    callRender(cq); return;
  }
  if (t.closest('#dlg [data-callall]')) { CALL.taps++; callQ().forEach(([k]) => { if (k.startsWith('m_')) CALL.st[k] = 'Yes'; }); callRender(null); return; }
  if (t.closest('#dlg [data-callsave]')) { callSave(); return; }
  const nf = t.closest('[data-newfor]');
  if (nf) { newForDialog(+nf.dataset.newfor); return; }
  const nr = t.closest('#dlg [data-newrec]');
  if (nr) { const rec = newRecord(nr.dataset.newrec, +nr.dataset.pid); DLG.close(); go('rec-' + rec.id); }
});

function start(hot) {
  genData();
  addDemoPatients();
  restore(hot);
  if (S.user) { const p = PERSONAS.find(x => x.id === S.user.id); if (p) { S.user = { ...p }; seedDemo(); } else S.user = null; }
  if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => snapshot());
  addEventListener('hashchange', route);
  route();
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
