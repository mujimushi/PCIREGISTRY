'use strict';
/* Pages: sign-in, today (doctor), worklist (registry officer), overview, quality, patients, patient, follow-ups, new record.
   Each page returns { nav, html, mount }: mount() draws the charts and binds the controls once the HTML is in place. */
const PERSONAS = [
  { id: 'doc', name: DEMO_DOC, first: 'Dr. Hamza', role: 'Interventional cardiologist', centre: 0, doc: true, pmdc: '23817-P', home: 'today', av: 'HK',
    blurb: 'Between cases he fills only the cath-lab part. Admission and history arrive filled by the desk and the ward.' },
  { id: 'reg', name: 'Sana Gul', first: 'Sana', role: 'Registry officer', centre: 0, home: 'today', av: 'SG',
    blurb: 'Completes ward and discharge details, chases what is missing, and makes the 30-day and 1-year follow-up calls.' },
  { id: 'exec', name: 'Dr. Farhan Qazi', first: 'Dr. Farhan', role: 'Network medical director', centre: 'all', home: 'overview', av: 'FQ',
    blurb: 'Follows volumes, revenue and outcomes across the ten centres, and sees which centre needs help.' },
];
const NAV = {
  doc: [['today', 'Today', 'today'], ['patients', 'Patients', 'patients'], ['followups', 'Follow-ups', 'phone'], ['quality', 'Quality', 'quality'], ['overview', 'Business', 'overview']],
  reg: [['today', 'Worklist', 'today'], ['followups', 'Follow-ups', 'phone'], ['patients', 'Patients', 'patients'], ['quality', 'Quality', 'quality'], ['overview', 'Business', 'overview']],
  exec: [['overview', 'Overview', 'overview'], ['quality', 'Quality', 'quality'], ['patients', 'Patients', 'patients'], ['followups', 'Follow-ups', 'phone']],
};
const SAMPLE = `<span class="badge" title="Every name and number here is generated for the prototype">Sample data</span>`;
const VS = { '1m': () => 'vs ' + F.my(LAST_FULL - 12), '3m': () => 'vs a year earlier', '12m': () => 'vs the 12 months before', ytd: () => 'vs the same days last year' };
const WDO = [1, 2, 3, 4, 5, 6, 0], WDS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const userScope = () => !S.user || S.user.centre === 'all' ? 'all' : String(S.user.centre);
const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const dayLabel = t => { const n = Math.round((TODAY.getTime() - new Date(t).setHours(0, 0, 0, 0)) / DAY); return n === 0 ? 'Today ' + hm(t) : n === 1 ? 'Yesterday' : F.dm(t); };
const k12range = () => { const k = ctxKeys(); return { keys: k, from: mstart(k[0]), to: mstart(LAST_FULL + 1) }; };

/* ---------- small builders ---------- */
function pageHead(title, lead, right = '') {
  return `<div class="ph"><div><h1>${title}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}</div>${right ? `<div class="btns">${right}</div>` : ''}</div>`;
}
function filterBar() {
  const f = S.filter, P = period(f.period);
  return `<div class="filters" role="group" aria-label="Filters">
    <label>Period <select class="sel" data-filter="period">${PERIODS.map(([k, l]) => `<option value="${k}" ${f.period === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
    <label>Centre <select class="sel" data-filter="centre"><option value="all">All ten centres</option>${CENTRES.map((c, i) => `<option value="${i}" ${String(f.centre) === String(i) ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    <span class="muted" style="font-size:13.5px">${esc(P.label)}, compared with ${esc(P.cl)}</span><span style="margin-left:auto">${SAMPLE}</span></div>`;
}
function bindFilters() { $$('[data-filter]').forEach(s => s.addEventListener('change', () => { S.filter[s.dataset.filter] = s.value; persist(); route(); })); }
function delta(a, b, kind = 'pct', up = true) {
  if (!Number.isFinite(a) || !Number.isFinite(b) || (kind === 'pct' && !b)) return { t: '–', cls: '', icon: 'flat' };
  const v = kind === 'pct' ? a / b - 1 : a - b;
  const t = kind === 'pct' ? F.sign(v, 1) : kind === 'pts' ? F.pts(v) : (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(kind === 'abs2' ? 2 : 0);
  const flat = Math.abs(v) < (kind === 'abs' ? .5 : kind === 'abs2' ? .005 : .0005);
  return { t, cls: flat ? '' : (v > 0) === up ? 'good' : 'bad', icon: flat ? 'flat' : v > 0 ? 'up' : 'down' };
}
function kpi(o) {
  return `<div class="kpi${o.hero ? ' hero' : ''}"><span class="k-l">${esc(o.l)}</span><span class="k-v">${o.pre ? `<small style="margin:0 4px 0 0">${esc(o.pre)}</small>` : ''}${esc(o.v)}${o.unit ? `<small>${esc(o.unit)}</small>` : ''}</span>${o.dl ? `<span class="k-d"><span class="dl ${o.dl.cls}">${ic(o.dl.icon)}<b>${esc(o.dl.t)}</b></span><span class="k-vs">${esc(o.vs || '')}</span></span>` : o.note ? `<span class="k-d">${esc(o.note)}</span>` : ''}${o.sp || ''}</div>`;
}
function card(o) {
  return `<section class="card${o.cls ? ' ' + o.cls : ''}"><div class="card-h"><div><h3>${esc(o.t)}</h3>${o.sub ? `<p class="sub">${esc(o.sub)}</p>` : ''}</div>${o.table ? `<button type="button" class="btn sm ghost tv-btn" data-tv aria-pressed="false">${ic('table')}Table</button>` : ''}</div><div class="cv">${o.body}</div>${o.table ? `<div class="tvw">${tableView(o.table[0], o.table[1])}</div>` : ''}${o.foot ? `<p class="foot">${o.foot}</p>` : ''}</section>`;
}
const fig = (id, h = '') => `<div class="fig ${h}" id="${id}"></div>`;
const heatKey = () => `<div class="heat-sc">Fewer ${['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7'].map(q => `<i style="background:var(--${q})"></i>`).join('')} More</div>`;
const statusTag = (cls, label) => `<span class="tag ${cls}">${ic(cls === 'good' ? 'checkc' : cls === 'brand' ? 'dot' : cls ? 'alert' : 'clock')}${esc(label)}</span>`;

/* ---------- sign in ---------- */
function ecgSVG() {
  let d = 'M0 70';
  for (let i = 0; i < 6; i++) { const x = i * 200 + 100; d += ` L${x - 44} 70 Q${x - 34} 58 ${x - 24} 70 L${x - 10} 70 L${x - 5} 78 L${x} 12 L${x + 6} 90 L${x + 12} 70 L${x + 28} 70 Q${x + 42} 50 ${x + 56} 70`; }
  d += ' L1200 70';
  return `<svg class="ecg" viewBox="0 0 1200 100" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="#ff8fa8" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
}
function signinHTML() {
  const steps = [['OPD / admission', 'Desk, from the hospital system'], ['History', 'Ward or ER doctor'], ['Cath lab', 'Operator, between cases'], ['Ward and labs', 'Ward team; labs fetched'], ['Discharge', 'Ward doctor'], ['Follow-up', 'Registry officer, by phone']];
  return `<div class="signin"><section class="si-band"><div class="si-in">
    <div class="si-top"><span class="brand">${LOGO}<span><b>Cardiac Registry Portal</b><small>Prototype for review</small></span></span><span class="badge si-badge">Sample data</span></div>
    <h1>One record per patient, filled by whoever has the answer</h1>
    <p>From the first OPD visit to the 1-year follow-up, across ten centres. Each person fills only their own part, in as few taps as the answers allow.</p>
    ${ecgSVG()}<ol class="si-steps">${steps.map(([t, w], i) => `<li><b>${i + 1}. ${esc(t)}</b><small>${esc(w)}</small></li>`).join('')}</ol>
  </div></section>
  <div class="personas">${PERSONAS.map(p => `<article class="persona"><div class="av" aria-hidden="true">${p.av}</div><h3>${esc(p.name)}</h3><p><b>${esc(p.role)}</b> · ${p.centre === 'all' ? 'all centres' : esc(CENTRES[p.centre].name)}</p><p>${esc(p.blurb)}</p><button type="button" class="btn pri" data-persona="${p.id}">Sign in as ${esc(p.first)}</button></article>`).join('')}</div>
  <p class="si-note">A clickable prototype. Every name, number and record is generated sample data; no real patient appears. What you enter stays in this browser.</p></div>`;
}
function signIn(id) {
  const p = PERSONAS.find(x => x.id === id);
  S.user = { ...p };
  S.filter = { period: S.filter.period || '12m', centre: p.centre === 'all' ? 'all' : String(p.centre) };
  PS.scope = null; PS.q = ''; PS.page = 0;
  seedDemo(); persist();
  const target = '#' + p.home;
  if (location.hash === target) route(); else location.hash = target;
}

/* ---------- today: the doctor's cath-lab list ---------- */
function pgToday() {
  if (S.user.id === 'reg') return pgWorklist();
  const u = S.user, ci = u.centre === 'all' ? 0 : u.centre, c = CENTRES[ci], all = Object.values(S.recs);
  const sched = all.filter(r => r.sched).sort((a, b) => a.time - b.time);
  const mine = all.filter(r => !r.sched && r.status !== 'complete' && (r.by === u.id || r.op === u.name)).sort((a, b) => (b.time || b.created) - (a.time || a.created));
  let nDone = 0;
  const rows = sched.map(rec => {
    const reg = REGS[rec.reg], fo = firstOpen(rec), li = labIdx(reg), lab = fo.pr.st[li], labDone = lab.n > 0 && lab.ok === lab.n, p = recPatient(rec), d = rec.data;
    if (labDone) nDone++;
    const tag = labDone ? statusTag('good', 'Your part done') : rec.now ? statusTag('brand', 'In the lab now') : fo.i < li ? statusTag('', `${reg.stages[fo.i].t}: ${reg.stages[fo.i].by}`) : statusTag('', 'Ready for the lab');
    const who = [d.ptId, p ? `${ageOf(p)} y ${p.sex ? 'F' : 'M'}` : '', rec.plan].filter(Boolean).join(' · ');
    return `<div class="case${rec.now && !labDone ? ' now' : ''}"><time>${hm(rec.time)}</time><div class="who"><b>${esc(d.name || (p && p.name) || 'New patient')}</b><small>${esc(who)}</small>${stageDots(rec, fo.pr)}</div><div class="st">${tag}<button type="button" class="btn sm${rec.now && !labDone ? ' pri' : ''}" data-open="${rec.id}" data-st="${labDone ? li : fo.i}">${labDone ? 'View' : 'Open record'}</button></div></div>`;
  }).join('');
  const drafts = mine.length ? `<div class="mini">${mine.map(rec => { const fo = firstOpen(rec), st = REGS[rec.reg].stages[fo.i], left = fo.pr.st[fo.i].n - fo.pr.st[fo.i].ok; return `<button type="button" data-open="${rec.id}" data-st="${fo.i}"><span><b>${esc(rec.data.name || 'New record')}</b><br><small>${esc(dayLabel(rec.time || rec.created))} · ${esc(rec.plan || REGS[rec.reg].short)}</small></span><small>${fo.done ? 'Ready to finish' : `${esc(st.t)}: ${left} left`}</small></button>`; }).join('')}</div>` : '<p class="muted">Nothing waiting. Records you start appear here until they are finished.</p>';
  const R12 = k12range(), oi = DOCS[c.code].indexOf(u.name), mineDB = recsIn({ centre: ci }, R12.from, R12.to, r => r.op === oi), cen = recsIn({ centre: ci }, R12.from, R12.to);
  const pp = mineDB.filter(r => r.type === 2), pci = mineDB.filter(isPCI);
  const fuDue = fuItems(String(ci)).filter(x => x.due < TODAY.getTime() + DAY).length;
  const html = pageHead(`${greet()}, ${esc(u.first)}`, `${WD[TODAY.getDay()]} ${esc(F.d(TODAY.getTime()))} · Cath lab 2, ${esc(c.name)}. ${sched.length} cases today; your part is done for ${nDone}.`, `<a class="btn pri" href="#new">${ic('plus')}New record</a>`)
    + `<div class="row r21">${card({ t: 'Today in Cath lab 2', sub: 'Admission and history arrive filled. Open a case to fill only the cath-lab part.', body: `<div class="sched">${rows}</div>` })}
      <div class="stackv">${card({ t: 'Your records to finish', body: drafts })}
      ${card({ t: 'Your last 12 months', sub: `${c.name}, ${F.my(R12.keys[0])} to ${F.my(LAST_FULL)} · sample data`, body: `<div class="mystat"><div><b>${F.n(mineDB.length)}</b><span>procedures as operator</span></div><div><b>${F.p(share(pp, r => r.d2b <= 90))}</b><span>primary PCI within 90 min (centre ${F.p(share(cen.filter(r => r.type === 2), r => r.d2b <= 90))})</span></div><div><b>${F.p(share(pci, r => r.access === 0))}</b><span>PCI by the wrist (centre ${F.p(share(cen.filter(isPCI), r => r.access === 0))})</span></div></div>`, foot: '<a href="#quality">Centre quality</a>' })}
      ${card({ t: 'Follow-up calls', body: `<p style="margin-bottom:10px"><b>${fuDue}</b> calls due at ${esc(c.name)}. The registry officer makes them; the answers appear on each patient's page.</p><a class="btn sm" href="#followups">${ic('phone')}Open follow-ups</a>` })}</div></div>`;
  return { nav: 'today', html };
}

/* ---------- worklist: the registry officer's day ---------- */
function pgWorklist() {
  const u = S.user, ci = u.centre, c = CENTRES[ci];
  const open = Object.values(S.recs).filter(r => r.status !== 'complete' && (r.centre ?? ci) === ci).map(rec => ({ rec, fo: firstOpen(rec) })).sort((a, b) => (a.rec.time || a.rec.created) - (b.rec.time || b.rec.created));
  const forMe = open.filter(x => x.fo.i !== labIdx(REGS[x.rec.reg])), withDocs = open.filter(x => x.fo.i === labIdx(REGS[x.rec.reg]));
  const fu = fuItems(String(ci)), T = TODAY.getTime(), fuNow = fu.filter(x => x.due < T + DAY);
  const lm = recsIn({ centre: ci }, mstart(LAST_FULL), mstart(LAST_FULL + 1)), lp = recsIn({ centre: ci }, mstart(LAST_FULL - 1), mstart(LAST_FULL));
  const row = ({ rec, fo }) => { const reg = REGS[rec.reg], st = reg.stages[fo.i], left = fo.pr.st[fo.i].n - fo.pr.st[fo.i].ok, p = recPatient(rec); return `<div class="case"><time style="font-size:16px;line-height:1.25">${esc(dayLabel(rec.time || rec.created))}</time><div class="who"><b>${esc(rec.data.name || 'New patient')}</b><small>${esc([rec.data.ptId, p ? `${ageOf(p)} y ${p.sex ? 'F' : 'M'}` : '', rec.plan || reg.short].filter(Boolean).join(' · '))}</small>${stageDots(rec, fo.pr)}</div><div class="st"><span class="tag">${esc(st.t)}: ${left} left</span><button type="button" class="btn sm" data-open="${rec.id}" data-st="${fo.i}">Continue</button></div></div>`; };
  const html = pageHead('Worklist', `${esc(c.name)} · ${WD[TODAY.getDay()]} ${esc(F.d(T))}. Records waiting for ward or discharge details, and follow-up calls due.`, `<a class="btn pri" href="#new">${ic('plus')}New record</a>`)
    + `<div class="kpis">${kpi({ l: 'Records waiting for you', v: String(forMe.length), note: `${withDocs.length} more are with the operators` })}${kpi({ l: 'Follow-up calls due now', v: String(fuNow.length), note: `${fu.length - fuNow.length} more in the next 7 days` })}${kpi({ l: `Records complete within 72 hours, ${F.myl(LAST_FULL)}`, v: F.p(share(lm, r => r.c72)), dl: delta(share(lm, r => r.c72), share(lp, r => r.c72), 'pts'), vs: 'vs ' + F.m(LAST_FULL - 1) })}</div>`
    + `<div class="row r21">${card({ t: 'Records waiting for you', sub: 'Oldest first. Continue opens the stage that needs you.', body: forMe.length ? `<div class="sched">${forMe.map(row).join('')}</div>` : '<p class="muted">All caught up.</p>' })}
      <div class="stackv">${card({ t: 'Follow-up calls', sub: 'Due now, oldest first', body: fuNow.length ? `<div class="mini">${fuNow.slice(0, 6).map(x => { const p = DB.pats[x.r.pid]; return `<button type="button" data-call="${x.key}"><span><b>${esc(p.name)}</b><br><small>${esc(x.kind)} call · ${esc(PTYPES[x.r.type].short)} on ${esc(F.dm(x.r.t))}</small></span><small>${x.due < T ? 'due ' + esc(F.dm(x.due)) : 'today'}</small></button>`; }).join('')}</div><div class="btns" style="margin-top:10px"><a class="btn sm" href="#followups">All ${fu.length} calls</a></div>` : '<p class="muted">No calls due.</p>' })}
      ${card({ t: 'With the operators', sub: 'Cath-lab part not finished yet', body: withDocs.length ? `<div class="mini">${withDocs.map(({ rec, fo }) => `<button type="button" data-open="${rec.id}" data-st="${fo.i}"><span><b>${esc(rec.data.name || 'New patient')}</b><br><small>${esc(rec.plan || '')} · ${esc(rec.op || '')}</small></span><small>${fo.pr.st[fo.i].n - fo.pr.st[fo.i].ok} left</small></button>`).join('')}</div>` : '<p class="muted">None.</p>' })}</div></div>`;
  return { nav: 'today', html };
}

/* ---------- overview: business value ---------- */
function pgOverview() {
  const f = S.filter, P = period(f.period), vs = VS[f.period]();
  const cur = recsIn(f, P.from, P.to), prev = recsIn(f, P.cf, P.ct), K = kpis(cur), Q = kpis(prev);
  const R12 = k12range(), g12 = byMonth(recsIn(f, R12.from, R12.to), R12.keys, g => g), sp = fn => spark(g12.map(fn));
  const labs = f.centre === 'all' ? NLABS : CENTRES[+f.centre].labs, wdays = (a, b) => Math.max(1, (b - a) / DAY * 6 / 7);
  const perLab = K.n / labs / wdays(P.from, P.to), perLabQ = Q.n / labs / wdays(P.cf, P.ct), uniq = a => new Set(a.map(r => r.pid)).size;
  const tiles = [
    kpi({ l: 'Procedures', v: F.n(K.n), dl: delta(K.n, Q.n), vs, sp: sp(g => g.length), hero: 1 }),
    kpi({ l: 'Revenue', pre: 'PKR', v: F.pkrS(K.rev), dl: delta(K.rev, Q.rev), vs, sp: sp(g => sum(g.map(r => r.rev))) }),
    kpi({ l: 'Patients treated', v: F.n(uniq(cur)), dl: delta(uniq(cur), uniq(prev)), vs, sp: sp(g => uniq(g)) }),
    kpi({ l: 'Procedures per lab per working day', v: F.n1(perLab), dl: delta(perLab, perLabQ), vs, sp: sp(g => g.length / labs / 26) }),
    kpi({ l: 'Primary PCI within 90 minutes', v: F.p(K.d2b90), dl: delta(K.d2b90, Q.d2b90, 'pts'), vs, sp: sp(g => share(g.filter(r => r.type === 2), r => r.d2b <= 90)) }),
    kpi({ l: 'Records complete within 72 hours', v: F.p(K.c72), dl: delta(K.c72, Q.c72, 'pts'), vs, sp: sp(g => share(g, r => r.c72)) }),
  ].join('');
  const k24 = []; for (let q = LAST_FULL - 23; q <= LAST_FULL; q++) k24.push(q);
  const rows24 = byMonth(recsIn(f, mstart(k24[0]), R12.to), k24, g => PTYPES.map((_, i) => g.filter(r => r.type === i).length));
  const hi = new Set(P.keys), series = PTYPES.map(t => ({ name: t.short, c: t.c }));
  const rev12 = g12.map(g => sum(g.map(r => r.rev)));
  const plan = byMonth(recsIn(f, mstart(R12.keys[0] - 12), R12.from), R12.keys.map(k => k - 12), g => sum(g.map(r => r.rev)) * 1.12);
  const split = f.centre === 'all'
    ? CENTRES.map((c, i) => { const a = cur.filter(r => r.c === i); return { l: c.name, v: sum(a.map(r => r.rev)), n: a.length }; }).sort((a, b) => b.v - a.v)
    : PTYPES.map((t, i) => { const a = cur.filter(r => r.type === i); return { l: t.short, v: sum(a.map(r => r.rev)), n: a.length, c: t.c }; });
  const pay = PAYERS.map((l, i) => { const a = cur.filter(r => r.payer === i); return { l, v: a.length, rev: sum(a.map(r => r.rev)), c: 's' + (i + 1) }; });
  const weeks = Math.max(1, (P.to - P.from) / (7 * DAY)), heat = WDO.map(() => new Array(24).fill(0));
  cur.forEach(r => { heat[WDO.indexOf(r.wd)][r.hr] += 1 / weeks; });
  const ctab = CENTRES.map((c, i) => { const a = recsIn({ centre: i }, P.from, P.to), b = recsIn({ centre: i }, P.cf, P.ct), k = kpis(a); return { i, c, n: a.length, ch: b.length ? a.length / b.length - 1 : NaN, rev: k.rev, perLab: a.length / c.labs / wdays(P.from, P.to), d2b: k.d2b90, c72: k.c72 }; });
  const scope = f.centre === 'all' ? 'All ten centres' : CENTRES[+f.centre].name;
  const html = pageHead('Business overview', `${esc(scope)}: procedures, revenue and how busy the labs are.`) + filterBar()
    + `<div class="kpis">${tiles}</div>`
    + `<div class="row r21">${card({ t: 'Procedures by month', sub: `Last 24 months; the selected period is darker. ${scope}.`, body: legend(PTYPES.map(t => ({ l: t.short, c: t.c }))) + fig('ov-mix', 'h320'), table: [['Month', ...PTYPES.map(t => t.short), 'Total'], k24.map((k, i) => [F.my(k), ...rows24[i].map(F.n), F.n(sum(rows24[i]))])] })}
      ${card({ t: f.centre === 'all' ? 'Revenue by centre' : 'Revenue by procedure', sub: `${P.label}`, body: barsHTML(split.map(x => ({ l: x.l, v: x.v, txt: F.pkr(x.v), c: x.c }))) + `<h4 class="minih">Who pays</h4>${tallSeg(pay)}${legend(pay.map(x => ({ l: x.l, c: x.c })))}` + (f.centre === 'all' ? '' : `<h4 class="minih">Average per procedure</h4><dl class="avg">${split.filter(x => x.n).map(x => `<div><dt>${esc(x.l)}</dt><dd>${esc(F.pkr(x.v / x.n))}</dd></div>`).join('')}</dl>`), table: [[f.centre === 'all' ? 'Centre' : 'Procedure', 'Procedures', 'Revenue'], split.map(x => [x.l, F.n(x.n), F.pkr(x.v)]).concat(pay.map(x => ['Paid by: ' + x.l, F.n(x.v), F.pkr(x.rev)]))] })}</div>`
    + `<div class="row r11">${card({ t: 'Revenue against plan', sub: 'Plan: the same month last year plus 12%. Bars: revenue; ticks: plan.', body: fig('ov-plan', 'h320'), table: [['Month', 'Revenue', 'Plan', 'Against plan'], R12.keys.map((k, i) => [F.my(k), F.pkr(rev12[i]), F.pkr(plan[i]), F.sign(rev12[i] / plan[i] - 1, 1)])] })}
      ${card({ t: 'When the labs are busy', sub: `Average procedures per week, by weekday and hour; ${P.label}`, body: fig('ov-heat', 'h320') + heatKey(), table: [['Day', ...Array.from({ length: 24 }, (_, h) => pad(h))], WDS.map((w, i) => [w, ...heat[i].map(v => v.toFixed(1))])] })}</div>`
    + (f.centre === 'all' ? card({ t: 'Centres', sub: `${P.label}. Select a centre to see only its numbers.`, body: `<div class="scroll"><table class="tbl"><thead><tr><th>Centre</th><th class="r">Labs</th><th class="r">Procedures</th><th class="r">Change</th><th class="r">Revenue</th><th class="r">Per lab per day</th><th class="r">Primary PCI ≤ 90 min</th><th class="r">Complete ≤ 72 h</th></tr></thead><tbody>${ctab.map(x => `<tr data-centre="${x.i}" tabindex="0"><td><b>${esc(x.c.name)}</b><br><small class="muted">${esc(x.c.prov)}</small></td><td class="r">${x.c.labs}</td><td class="r">${F.n(x.n)}</td><td class="r">${Number.isFinite(x.ch) ? F.sign(x.ch, 1) : '–'}</td><td class="r">${F.pkr(x.rev)}</td><td class="r">${F.n1(x.perLab)}</td><td class="r">${Number.isFinite(x.d2b) ? F.p(x.d2b) : '–'}</td><td class="r">${F.p(x.c72)}</td></tr>`).join('')}</tbody></table></div>` }) : '');
  const mountFn = () => {
    bindFilters();
    chartStack($('#ov-mix'), { keys: k24, series, rows: rows24, hi, label: 'Procedures by month and type' });
    chartPlan($('#ov-plan'), { keys: R12.keys, vals: rev12, plan, label: 'Revenue against plan by month' });
    chartHeat($('#ov-heat'), { rows: WDS, cols: Array.from({ length: 24 }, (_, h) => h), vals: heat, unit: 'Procedures per week', label: 'Procedures by weekday and hour' });
    $$('[data-centre]').forEach(tr => { const go = () => { S.filter.centre = tr.dataset.centre; persist(); route(); scrollTo(0, 0); }; tr.addEventListener('click', go); tr.addEventListener('keydown', e => { if (e.key === 'Enter') go(); }); });
  };
  return { nav: 'overview', html, mount: mountFn };
}

/* ---------- quality: patients' outcomes and the registry's own health ---------- */
function pgQuality() {
  const f = S.filter, P = period(f.period), vs = VS[f.period]();
  const cur = recsIn(f, P.from, P.to), prev = recsIn(f, P.cf, P.ct), K = kpis(cur), Q = kpis(prev);
  const pci = cur.filter(isPCI), pciQ = prev.filter(isPCI), pp = cur.filter(r => r.type === 2);
  const oe = a => { const e = sum(a.map(r => r.exp)); return e ? a.filter(r => r.death).length / e : NaN; };
  const fu = a => { const x = a.filter(r => r.fu && r.fu.s30 > 0); return share(x, r => r.fu.s30 === 1); };
  const R12 = k12range(), net = { centre: 'all' }, sel = f.centre !== 'all';
  const g12 = byMonth(recsIn(f, R12.from, R12.to), R12.keys, g => g), n12 = sel ? byMonth(recsIn(net, R12.from, R12.to), R12.keys, g => g) : null;
  const sp = fn => spark(g12.map(fn));
  const tiles = [
    kpi({ l: 'Primary PCI within 90 minutes', v: F.p(K.d2b90), dl: delta(K.d2b90, Q.d2b90, 'pts'), vs, sp: sp(g => share(g.filter(r => r.type === 2), r => r.d2b <= 90)), hero: 1 }),
    kpi({ l: 'Median door-to-device', v: Number.isFinite(K.d2bMed) ? F.n(K.d2bMed) : '–', unit: 'min', dl: delta(K.d2bMed, Q.d2bMed, 'abs', false), vs, sp: sp(g => median(g.filter(r => r.type === 2).map(r => r.d2b))) }),
    kpi({ l: 'Deaths after PCI, observed ÷ expected', v: Number.isFinite(oe(pci)) ? oe(pci).toFixed(2) : '–', dl: delta(oe(pci), oe(pciQ), 'abs2', false), vs, sp: sp(g => oe(g.filter(isPCI))) }),
    kpi({ l: 'Bleeding after PCI', v: F.p(K.bleed, 1), dl: delta(K.bleed, Q.bleed, 'pts', false), vs, sp: sp(g => share(g.filter(isPCI), r => r.comp & BIT.bleed)) }),
    kpi({ l: 'Discharged on aspirin, P2Y12 and statin', v: F.p(K.gdmt), dl: delta(K.gdmt, Q.gdmt, 'pts'), vs, sp: sp(g => share(g.filter(r => isPCI(r) && !r.death), r => (r.gd & 7) === 7)) }),
    kpi({ l: 'Reached at 30 days', v: F.p(fu(cur)), dl: delta(fu(cur), fu(prev), 'pts'), vs, sp: sp(g => fu(g)) }),
  ].join('');
  const bins = []; for (let x = 0; x < 180; x += 10) bins.push({ x0: x, x1: x + 10, n: 0 }); bins.push({ x0: 180, x1: 999, n: 0, last: true });
  pp.forEach(r => { bins[Math.min(18, Math.floor(r.d2b / 10))].n++; });
  const d2bS = g => share(g.filter(r => r.type === 2), r => r.d2b <= 90), radS = g => share(g.filter(isPCI), r => r.access === 0);
  const scopeName = sel ? CENTRES[+f.centre].name : 'All centres';
  const lineSeries = fn => sel ? [{ name: scopeName, c: 's1', vals: g12.map(fn) }, { name: 'Network', c: 's2', vals: n12.map(fn) }] : [{ name: 'Network', c: 's1', vals: g12.map(fn) }];
  const frows = CENTRES.map((c, i) => { const a = recsIn({ centre: i }, R12.from, R12.to, isPCI), o = a.filter(r => r.death).length, e = sum(a.map(r => r.exp)), [lo, hiv] = oeCI(o, e); return { name: c.name, oe: o / e, lo, hi: hiv, o, e, n: a.length, flag: lo > 1 }; }).sort((a, b) => b.oe - a.oe);
  const comp = COMPL.map(([k, l]) => ({ l, v: share(pci, r => r.comp & BIT[k]) })).map(x => ({ ...x, txt: F.p(x.v, 1) }));
  const alive = pci.filter(r => !r.death);
  const md = [['Aspirin', 1, .95], ['P2Y12 inhibitor', 2, .95], ['Statin', 4, .95], ['Beta blocker', 8, null], ['ACE inhibitor or ARB', 16, null]].map(([l, b, k]) => { const v = share(alive, r => r.gd & b); return { l, v, txt: F.p(v), k }; });
  const dq = sel ? R12.keys.map((k, i) => ({ l: F.my(k), v: share(g12[i], r => r.c72), n: g12[i].length })) : CENTRES.map((_, i) => { const a = cur.filter(r => r.c === i); return { l: CENTRES[i].name, v: share(a, r => r.c72), n: a.length }; }).sort((a, b) => b.v - a.v);
  const sts = [['Complete', 0, 's1'], ['Draft', 1, 's4'], ['Needs review', 2, 's2']].map(([l, s, c]) => ({ l, v: cur.filter(r => r.status === s).length, c }));
  const flagged = frows.filter(r => r.flag).map(r => r.name);
  const html = pageHead('Clinical quality', `Outcomes for patients treated at ${esc(sel ? CENTRES[+f.centre].name : 'all ten centres')}, with the national quality measures for primary PCI.`) + filterBar()
    + `<div class="kpis">${tiles}</div>`
    + `<div class="row r11">${card({ t: 'Door-to-device time, primary PCI', sub: `${F.n(pp.length)} patients with STEMI, ${P.label}. Target: within 90 minutes of arrival.`, body: legend([{ l: 'Within 90 minutes', c: 's1' }, { l: 'Over 90 minutes', c: 's2' }]) + fig('q-hist', 'h320'), table: [['Minutes', 'Patients'], bins.map(b => [b.last ? '180 or more' : `${b.x0}–${b.x1 - 1}`, F.n(b.n)])] })}
      ${card({ t: 'Primary PCI within 90 minutes, by month', sub: `Last 12 months. Network target 80%.`, body: legend([...(sel ? [{ l: scopeName, c: 's1' }, { l: 'Network', c: 's2' }] : []), { l: 'Target 80%', c: 'ink' }], true) + fig('q-d2b', 'h320'), table: [['Month', ...lineSeries(d2bS).map(s => s.name)], R12.keys.map((k, i) => [F.my(k), ...lineSeries(d2bS).map(s => Number.isFinite(s.vals[i]) ? F.p(s.vals[i]) : '–')])] })}</div>`
    + `<div class="row r21">${card({ t: 'Deaths after PCI against expected, by centre', sub: `Risk-adjusted for age, sex, presentation, shock and heart function; last 12 months. A ratio above 1 means more deaths than the patients' risk predicts.`, body: fig('q-forest', 'h360'), foot: flagged.length ? `${ic('alert')} Whole interval above 1: <b>${flagged.map(esc).join(', ')}</b>. Worth a case review.` : 'No centre is clearly above expected.', table: [['Centre', 'PCIs', 'Deaths', 'Expected', 'Ratio', '95% interval'], frows.map(r => [r.name, F.n(r.n), F.n(r.o), F.n1(r.e), r.oe.toFixed(2), `${r.lo.toFixed(2)}–${r.hi.toFixed(2)}`])] })}
      ${card({ t: 'Complications after PCI', sub: `${F.n(pci.length)} PCIs, ${P.label}`, body: barsHTML(comp), table: [['Complication', 'Share of PCIs'], comp.map(x => [x.l, x.txt])] })}</div>`
    + `<div class="row r11">${card({ t: 'PCI by the wrist (radial access), by month', sub: 'Radial access bleeds less than femoral.', body: (sel ? legend([{ l: scopeName, c: 's1' }, { l: 'Network', c: 's2' }], true) : '') + fig('q-rad', 'h220'), table: [['Month', ...lineSeries(radS).map(s => s.name)], R12.keys.map((k, i) => [F.my(k), ...lineSeries(radS).map(s => Number.isFinite(s.vals[i]) ? F.p(s.vals[i]) : '–')])] })}
      ${card({ t: 'Medicines at discharge after PCI', sub: `${F.n(alive.length)} patients discharged alive. Tick: 95% target.`, body: barsHTML(md, { max: 1 }), table: [['Medicine', 'Prescribed', 'Target'], md.map(x => [x.l, x.txt, x.k ? F.p(x.k) : '–'])] })}</div>`
    + `<div class="row r11">${card({ t: 'Records complete within 72 hours', sub: sel ? `The registry's own health at ${scopeName}, by month. Tick: 90% target.` : `The registry's own health; ${P.label}. Tick: 90% target.`, body: barsHTML(dq.map(x => ({ l: x.l, v: x.v, txt: Number.isFinite(x.v) ? F.p(x.v) : '–', k: .9 })), { max: 1 }), table: [[sel ? 'Month' : 'Centre', 'Records', 'Complete within 72 h'], dq.map(x => [x.l, F.n(x.n), F.p(x.v)])] })}
      ${card({ t: 'Where records stand', sub: `${F.n(cur.length)} records, ${P.label}`, body: tallSeg(sts) + legend(sts.map(x => ({ l: x.l, c: x.c }))) + `<p class="muted" style="margin-top:10px;font-size:14px">Drafts wait on a worklist with the stage that is missing; “needs review” marks answers that disagree, such as a death with no cause.</p>`, table: [['Status', 'Records'], sts.map(x => [x.l, F.n(x.v)])] })}</div>`;
  const mountFn = () => {
    bindFilters();
    chartHist($('#q-hist'), { bins, cut: 90, cutLabel: '90 min', xLabel: 'minutes from arrival', label: 'Door-to-device time histogram' });
    chartLine($('#q-d2b'), { keys: R12.keys, series: lineSeries(d2bS), yMin: .4, yMax: 1, fmt: v => F.p(v), target: { v: .8, label: 'Target 80%' }, endLabel: 1, label: 'Primary PCI within 90 minutes by month' });
    chartForest($('#q-forest'), { rows: frows, label: 'Observed over expected deaths by centre' });
    chartLine($('#q-rad'), { keys: R12.keys, series: lineSeries(radS), yMin: .4, yMax: 1, fmt: v => F.p(v), endLabel: 1, label: 'Radial access by month' });
  };
  return { nav: 'quality', html, mount: mountFn };
}

/* ---------- patients ---------- */
const PS = { q: '', scope: null, page: 0, cache: {} };
const lastRec = p => p.recs.length ? DB.recs[p.recs[p.recs.length - 1]] : null;
const draftOf = p => Object.values(S.recs).filter(x => x.pid === p.id).sort((a, b) => (b.time || b.created) - (a.time || a.created))[0] || null;
const lastT = p => { const r = lastRec(p), d = draftOf(p); return Math.max(r ? r.t : 0, d ? (d.time || d.created) : 0); };
function ptSorted(scope) {
  const key = scope + ':' + Object.keys(S.recs).length;
  if (PS.cache[key]) return PS.cache[key];
  const base = scope === 'all' ? DB.pats : DB.byCentre[+scope].map(i => DB.pats[i]);
  return (PS.cache[key] = base.slice().sort((a, b) => lastT(b) - lastT(a)));
}
function lastCell(p) {
  const r = lastRec(p), d = draftOf(p);
  if (d && (!r || (d.time || d.created) >= r.t)) return `${esc(d.plan || REGS[d.reg].long)}<br><small class="muted">${esc(dayLabel(d.time || d.created))}</small>`;
  return r ? `${esc(PTYPES[r.type].short)}<br><small class="muted">${esc(F.d(r.t))}</small>` : '–';
}
function nextStep(p) {
  const r = lastRec(p), T = TODAY.getTime();
  const draft = Object.values(S.recs).find(x => x.pid === p.id && x.status !== 'complete');
  if (draft) return statusTag('brand', 'Record in progress');
  if (!r) return '–';
  if (r.death) return 'Died in hospital, ' + esc(F.d(r.t));
  if (r.fu) {
    for (const [d, s, key, l] of [[r.fu.d30, r.fu.s30, r.id + '-30', '30-day call'], [r.fu.d1y, r.fu.s1y, r.id + '-1y', '1-year call']]) {
      if (s === 0 && !S.fudone[key] && d < T + 8 * DAY) return d < T - 7 * DAY ? statusTag('warn', `${l} overdue`) : statusTag('', `${l} due ${F.dm(d)}`);
    }
    if (r.fu.d1y > T) return '1-year call ' + esc(F.my(mkey(r.fu.d1y)));
    if (r.fu.s1y === 1) return statusTag('good', 'Alive at 1 year');
    if (r.fu.s1y === 2) return 'Not reached at 1 year';
  }
  return '–';
}
function pgPatients() {
  if (PS.scope == null) PS.scope = userScope();
  const u = S.user, mineC = u.centre !== 'all';
  const prog = Object.values(S.recs).filter(r => r.status !== 'complete' && r.pid != null).sort((a, b) => (b.updated || 0) - (a.updated || 0)).slice(0, 6);
  const html = pageHead('Patients', 'Everyone treated across the network, most recent first. Search by name, MR number or CNIC.', `<a class="btn pri" href="#new">${ic('plus')}New record</a>`)
    + `<div class="filters"><div class="search"><span>${ic('search')}</span><input id="pt-q" type="search" placeholder="Name, MR no. or CNIC" value="${esc(PS.q)}" aria-label="Search patients" autocomplete="off"></div>${mineC ? `<div class="seg-f" role="group" aria-label="Which centres"><button type="button" data-scope="${u.centre}" aria-pressed="${PS.scope !== 'all'}">${esc(CENTRES[u.centre].name)}</button><button type="button" data-scope="all" aria-pressed="${PS.scope === 'all'}">All centres</button></div>` : ''}<span style="margin-left:auto">${SAMPLE}</span></div>`
    + (prog.length ? card({ t: 'Records in progress', body: `<div class="mini">${prog.map(rec => { const fo = firstOpen(rec); return `<button type="button" data-open="${rec.id}" data-st="${fo.i}"><span><b>${esc(rec.data.name || 'New patient')}</b><br><small>${esc(rec.plan || REGS[rec.reg].long)} · ${esc(dayLabel(rec.time || rec.created))}</small></span><small>${Math.round(fo.pr.pct * 100)}% done</small></button>`; }).join('')}</div>` }) : '')
    + `<div id="pt-list" style="margin-top:16px"></div>`;
  const mountFn = () => {
    const inp = $('#pt-q'); let tm = null;
    inp.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { PS.q = inp.value; PS.page = 0; ptList(); }, 120); });
    $$('[data-scope]').forEach(b => b.addEventListener('click', () => { PS.scope = b.dataset.scope; PS.page = 0; $$('[data-scope]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); ptList(); }));
    ptList();
  };
  return { nav: 'patients', html, mount: mountFn };
}
function ptList() {
  const box = $('#pt-list'); if (!box) return;
  const q = PS.q.trim().toLowerCase(), digits = q.replace(/\D/g, ''), all = PS.scope === 'all';
  let list = ptSorted(PS.scope);
  if (q) list = list.filter(p => p.name.toLowerCase().includes(q) || p.mr.toLowerCase().includes(q) || (digits.length >= 4 && p.cnic.replace(/\D/g, '').startsWith(digits)));
  const per = 25, pages = Math.max(1, Math.ceil(list.length / per)); PS.page = clamp(PS.page, 0, pages - 1);
  const rows = list.slice(PS.page * per, PS.page * per + per);
  box.innerHTML = `<div class="scroll"><table class="tbl stack"><thead><tr><th>Patient</th><th>Age · sex</th><th class="hide-s">City</th><th>Last procedure</th>${all ? '<th>Centre</th>' : ''}<th>Next step</th></tr></thead><tbody>${rows.map(p => { return `<tr data-pt="${p.id}"><td class="who"><a href="#patient-${p.id}"><b>${esc(p.name)}</b></a><small>${esc(p.mr)}</small></td><td>${ageOf(p)} · ${p.sex ? 'F' : 'M'}</td><td class="hide-s">${esc(p.city)}</td><td>${lastCell(p)}</td>${all ? `<td class="hide-s">${esc(CENTRES[p.c].name)}</td>` : ''}<td>${nextStep(p)}</td></tr>`; }).join('') || `<tr><td colspan="6" class="muted">No patient matches “${esc(PS.q)}”.</td></tr>`}</tbody></table></div>
    <div class="pager"><span>${list.length ? `${F.n(PS.page * per + 1)}–${F.n(Math.min(list.length, PS.page * per + per))} of ${F.n(list.length)} patients` : 'No patients'}</span><span class="btns"><button type="button" class="btn sm" data-pg="-1" ${PS.page ? '' : 'disabled'}>${ic('chevl')}Newer</button><button type="button" class="btn sm" data-pg="1" ${PS.page < pages - 1 ? '' : 'disabled'}>Older${ic('chev')}</button></span></div>`;
  $$('[data-pg]', box).forEach(b => b.addEventListener('click', () => { PS.page += +b.dataset.pg; ptList(); box.scrollIntoView({ block: 'start' }); }));
  $$('tr[data-pt]', box).forEach(tr => tr.addEventListener('click', e => { if (!e.target.closest('a')) location.hash = 'patient-' + tr.dataset.pt; }));
}

/* ---------- one patient's health ---------- */
function health(p, recs) {
  const R = mulberry(p.id * 7919 + 17), T = Date.now();
  const rf = { dm: R() < .38, htn: R() < .56, smoke: p.sex ? R() < .03 : R() < .34, dys: R() < .5, fam: R() < .24, ckd: R() < .09 };
  const ht = p.sex ? 150 + R() * 14 : 162 + R() * 16;
  let wt = p.sex ? 60 + R() * 22 : 66 + R() * 24, sbp = 132 + R() * 22 + (rf.htn ? 10 : 0), ldl = 118 + R() * 55, a1c = rf.dm ? 7.4 + R() * 1.6 : null, cr = rf.ckd ? 1.6 + R() * .7 : .78 + R() * .4, lvef = null, treat = false;
  const ev = [];
  const first = recs.length ? recs[0].t : T;
  ev.push({ t: first - (25 + Math.floor(R() * 30)) * DAY, kind: 'OPD visit' });
  recs.forEach(r => {
    ev.push({ t: r.t, kind: PTYPES[r.type].short, r });
    if (r.fu && r.fu.s30 === 1 && r.fu.d30 < T) ev.push({ t: r.fu.d30, kind: '30-day visit' });
    if (r.fu && r.fu.s1y === 1 && r.fu.d1y < T) ev.push({ t: r.fu.d1y, kind: '1-year visit', echo: true });
  });
  Object.values(S.recs).filter(x => x.pid === p.id).forEach(x => ev.push({ t: Math.min(x.time || x.created, T), kind: 'Today', draft: x }));
  ev.sort((a, b) => a.t - b.t);
  const visits = ev.map(e => {
    if (e.r) { lvef = e.r.lvef; if (e.r.type !== 0) treat = true; if (e.r.comp & BIT.aki) cr *= 1.5; }
    else if (e.echo && lvef) lvef = clamp(Math.round(lvef + R() * 9 - 2), 15, 75);
    else if (e.draft && e.draft.data.lvef) lvef = +e.draft.data.lvef;
    if (treat) { ldl += (68 + R() * 32 - ldl) * .55; sbp += (124 + R() * 12 - sbp) * .5; if (a1c) a1c += (6.9 + R() * .8 - a1c) * .4; cr += (.95 - cr) * .3; }
    sbp += R() * 6 - 3; wt += R() * 2.4 - 1.2;
    return { t: e.t, kind: e.kind, lvef, sbp: Math.round(sbp), dbp: Math.round(sbp * .58 + R() * 8), ldl: Math.round(ldl), a1c: a1c ? +a1c.toFixed(1) : null, cr: +cr.toFixed(2), wt: Math.round(wt) };
  });
  return { rf, ht, visits };
}
function egfrOf(cr, age, female) { const k = female ? .7 : .9, a = female ? -.241 : -.302; return Math.round(142 * Math.min(cr / k, 1) ** a * Math.max(cr / k, 1) ** -1.2 * .9938 ** age * (female ? 1.012 : 1)); }
function htile(l, v, unit, st, sub) {
  return `<div class="ht"><div class="k-l">${esc(l)}</div><div class="k-v">${esc(v)}<small>${esc(unit)}</small></div><div class="k-d">${st ? statusTag(st[0], st[1]) : ''}</div><div class="k-d" style="margin-top:4px">${esc(sub)}</div></div>`;
}
function pgPatient(id) {
  const p = DB.pats[id];
  if (!p) return { nav: 'patients', html: pageHead('Patient not found', 'This sample patient does not exist.', '<a class="btn" href="#patients">Patients</a>') };
  const recs = p.recs.map(i => DB.recs[i]), last = recs[recs.length - 1], T = Date.now();
  const drafts = Object.values(S.recs).filter(r => r.pid === id);
  const H = health(p, recs), V = H.visits, lv = V[V.length - 1], age = ageOf(p), female = !!p.sex;
  const lastWith = k => { for (let i = V.length - 1; i >= 0; i--) if (V[i][k] != null) return V[i]; return null; };
  const firstWith = k => V.find(v => v[k] != null);
  const ch = (k, dp = 0) => { const a = firstWith(k), b = lastWith(k); if (!a || !b || a === b) return 'First value'; const d = b[k] - a[k]; return `${d > 0 ? '+' : d < 0 ? '−' : '±'}${Math.abs(d).toFixed(dp)} since ${F.my(mkey(a.t))}`; };
  const ef = lastWith('lvef'), eg = egfrOf(lv.cr, age, female), bmi = lv.wt / (H.ht / 100) ** 2;
  const tiles = [
    ef ? htile('Heart pumping (LVEF)', String(ef.lvef), '%', ef.lvef >= 50 ? ['good', 'Normal'] : ef.lvef >= 40 ? ['warn', 'Mildly reduced'] : ['serious', 'Reduced'], ch('lvef')) : '',
    htile('Blood pressure', `${lv.sbp}/${lv.dbp}`, 'mmHg', lv.sbp < 130 ? ['good', 'At target'] : ['warn', 'Above 130'], ch('sbp')),
    htile('LDL cholesterol', String(lv.ldl), 'mg/dL', lv.ldl < 70 ? ['good', 'Below 70'] : ['warn', 'Above 70'], ch('ldl')),
    H.rf.dm ? htile('HbA1c', String(lv.a1c), '%', lv.a1c < 7 ? ['good', 'At target'] : ['warn', 'Above 7%'], ch('a1c', 1)) : '',
    htile('Kidney function (eGFR)', String(eg), 'mL/min', eg >= 60 ? ['good', 'Normal'] : eg >= 30 ? ['warn', 'Reduced'] : ['serious', 'Severely reduced'], `Creatinine ${lv.cr} mg/dL`),
    htile('Body mass index', bmi.toFixed(1), '', bmi < 23 ? ['good', 'Healthy'] : bmi < 27.5 ? ['warn', 'Overweight'] : ['warn', 'Obese'], `${lv.wt} kg, cut-offs for South Asians`),
  ].join('');
  const rfChips = [[H.rf.dm, 'Diabetes'], [H.rf.htn, 'High blood pressure'], [H.rf.dys, 'High cholesterol'], [H.rf.smoke, 'Smoker'], [H.rf.fam, 'Family history'], [H.rf.ckd, 'Kidney disease']].filter(x => x[0]).map(x => `<span class="tag">${esc(x[1])}</span>`).join('');
  const ev = [];
  recs.forEach(r => {
    ev.push({ t: r.t, label: PTYPES[r.type].short, sub: F.dm(r.t) + ' ' + new Date(r.t).getFullYear(), c: PTYPES[r.type].c, big: r.type !== 0, more: [CENTRES[r.c].name + ' · ' + DOCS[CENTRES[r.c].code][r.op], r.death ? 'Died in hospital' : `Home after ${r.los} day${r.los === 1 ? '' : 's'}`] });
    if (r.fu) {
      if (r.fu.s30 && r.fu.d30 < T) ev.push({ t: r.fu.d30, label: '30-day call', c: 'ink2', more: [r.fu.s30 === 1 ? 'Reached: alive' : 'Not reached'] });
      else if (!r.fu.s30 && !S.fudone[r.id + '-30']) ev.push({ t: r.fu.d30, label: '30-day call', sub: 'due ' + F.dm(r.fu.d30) });
      if (r.fu.s1y && r.fu.d1y < T) ev.push({ t: r.fu.d1y, label: '1-year visit', c: 'ink2', more: [r.fu.s1y === 1 ? 'Seen: alive' : 'Not reached'] });
      else if (!r.fu.s1y && r.fu.d1y < T + 400 * DAY) ev.push({ t: r.fu.d1y, label: '1-year visit', sub: 'due ' + F.my(mkey(r.fu.d1y)) });
    }
  });
  drafts.forEach(x => ev.push({ t: Math.min(x.time || x.created, TODAY.getTime()), label: (x.time || x.created) >= TODAY.getTime() ? 'Today' : F.dm(x.time || x.created), sub: x.plan || REGS[x.reg].short, c: 's1', big: true, more: [x.status === 'complete' ? 'Record complete' : 'Record in progress'] }));
  ev.sort((a, b) => a.t - b.t);
  const jFrom = (ev.length ? ev[0].t : T) - 40 * DAY, jTo = Math.max(ev.length ? ev[ev.length - 1].t : T, T) + 50 * DAY;
  const lastPci = [...recs].reverse().find(r => r.type !== 0 && !r.death);
  const meds = lastPci ? (lastPci.type === 3 ? [[1, 'Aspirin 75 mg', 'once a day']] : [[lastPci.gd & 1, 'Aspirin 75 mg', 'once a day'], [lastPci.gd & 2, lastPci.type === 2 ? 'Ticagrelor 90 mg' : 'Clopidogrel 75 mg', lastPci.type === 2 ? 'twice a day, for 12 months' : 'once a day, for 12 months'], [lastPci.gd & 4, 'Atorvastatin 40 mg', 'at night'], [lastPci.gd & 8, 'Bisoprolol 2.5 mg', 'once a day'], [lastPci.gd & 16, 'Ramipril 2.5 mg', 'once a day']]) : [];
  const medHTML = lastPci ? `<div class="medlist">${meds.map(([on, n, how]) => on ? `<div><span>${esc(n)}<br><small>${esc(how)}</small></span><small></small></div>` : `<div><span>${esc(n.split(' ')[0])}<br><small>not prescribed at discharge</small></span>${statusTag('warn', 'Check')}</div>`).join('')}</div><p class="foot">From the discharge on ${esc(F.d(lastPci.t))}.</p>` : '<p class="muted">No discharge medicines recorded yet.</p>';
  const recRows = drafts.map(x => `<tr data-open="${x.id}" data-st="${firstOpen(x).i}"><td>${esc(F.d(x.time || x.created))}</td><td>${esc(x.plan || REGS[x.reg].long)}</td><td class="hide-s">${esc(CENTRES[x.centre ?? 0].name)}</td><td class="hide-s">${esc(x.op || '')}</td><td>${x.status === 'complete' ? statusTag('good', 'Complete') : statusTag('brand', Math.round(firstOpen(x).pr.pct * 100) + '% done')}</td></tr>`).join('')
    + [...recs].reverse().map(r => `<tr data-hist="${r.id}"><td>${esc(F.d(r.t))}</td><td>${esc(PTYPES[r.type].name)}</td><td class="hide-s">${esc(CENTRES[r.c].name)}</td><td class="hide-s">${esc(DOCS[CENTRES[r.c].code][r.op])}</td><td>${r.death ? 'Died in hospital' : `Home, day ${r.los}`}</td></tr>`).join('');
  const chart = (id, t, k, unit, band, bandLabel, yMin) => ({ id, t, k, unit, band, bandLabel, yMin });
  const smalls = [chart('pt-ef', 'LVEF, %', 'lvef', '%', [50, 75], 'shaded: normal, 50 or more', 10), chart('pt-ldl', 'LDL cholesterol, mg/dL', 'ldl', 'mg/dL', [0, 70], 'shaded: target, below 70', 0), chart('pt-bp', 'Systolic blood pressure, mmHg', 'sbp', 'mmHg', [90, 130], 'shaded: target, below 130', 80), chart('pt-cr', 'Creatinine, mg/dL', 'cr', 'mg/dL', [.6, 1.2], 'shaded: normal range', 0)];
  const pay = last ? PAYERS[last.payer] : '';
  const html = `<div class="pt-head"><div><p class="muted" style="margin-bottom:6px"><a href="#patients">Patients</a> / ${esc(p.mr)}</p><h1>${esc(p.name)}</h1><div class="facts"><span><b>${age}</b> years, ${female ? 'female' : 'male'}</span><span>MR <b>${esc(p.mr)}</b></span><span>CNIC <b>${esc(p.cnic)}</b></span><span>${esc(p.phone)}</span><span>${esc(p.city)} · ${esc(p.lang)}</span><span>${esc(CENTRES[p.c].name)}</span>${pay ? `<span>${esc(pay)}</span>` : ''}</div><div class="chips">${rfChips}${SAMPLE}</div></div><div class="btns"><button type="button" class="btn pri" data-newfor="${p.id}">${ic('plus')}New record</button></div></div>`
    + `<div class="htiles">${tiles}</div>`
    + card({ t: 'Journey', sub: 'Every visit, procedure and follow-up at true time scale. Open circles are still to come.', body: `<div class="fig journey" id="pt-journey"></div>`, table: [['Date', 'Event', 'Detail'], ev.map(e => [F.d(e.t), e.label, (e.more || [e.sub || '']).join('; ')])] })
    + `<div class="row r21" style="margin-top:16px">${card({ t: 'Health over time', sub: 'Values from each visit; the latest is labelled.', body: `<div class="smalls">${smalls.map(s => `<div><h4>${esc(s.t)} <small>${esc(s.bandLabel)}</small></h4><div class="fig" id="${s.id}"></div></div>`).join('')}</div>`, table: [['Date', 'Visit', 'LVEF %', 'BP', 'LDL', 'Creatinine'], V.map(v => [F.d(v.t), v.kind, v.lvef ?? '–', `${v.sbp}/${v.dbp}`, String(v.ldl), String(v.cr)])] })}
      ${card({ t: 'Medicines', body: medHTML })}</div>`
    + card({ t: 'Records', body: `<div class="scroll"><table class="tbl stack"><thead><tr><th>Date</th><th>Procedure</th><th class="hide-s">Centre</th><th class="hide-s">Operator</th><th>Result</th></tr></thead><tbody>${recRows}</tbody></table></div>` });
  const mountFn = () => {
    chartJourney($('#pt-journey'), { from: jFrom, to: jTo, events: ev });
    const from = V.length ? V[0].t - 20 * DAY : T - 30 * DAY, to = T + 10 * DAY;
    smalls.forEach(s => chartTime($('#' + s.id), { pts: V.filter(v => v[s.k] != null).map(v => ({ t: v.t, v: v[s.k], note: v.kind })), name: s.t.split(',')[0], unit: s.unit, band: s.band, bandLabel: s.bandLabel, from, to, yMin: s.yMin, label: s.t }));
    $$('tr[data-hist]').forEach(tr => tr.addEventListener('click', () => histDialog(DB.recs[+tr.dataset.hist])));
  };
  return { nav: 'patients', html, mount: mountFn };
}
function histDialog(r) {
  const c = CENTRES[r.c], comps = COMPL.filter(([k]) => r.comp & BIT[k]).map(x => x[1]).join(', ');
  const rows = [['Date', F.dt(r.t)], ['Centre', c.name], ['Procedure', PTYPES[r.type].name], ['Presentation', PRES[r.pres]], ['Operator', DOCS[c.code][r.op]],
    ['Access', r.type === 3 ? (r.access === 1 ? 'Transfemoral' : 'Other') : r.access === 0 ? 'Radial (wrist)' : 'Femoral'],
    ...(r.type === 3 ? [['Valve', `${r.tav.valve} ${r.tav.size} mm, ${r.tav.kind.toLowerCase()}`], ['Paravalvular leak', PVL[r.tav.pvl]], ['Mean gradient after', r.tav.grad + ' mmHg'], ['New pacemaker', r.tav.ppm ? 'Yes' : 'No']] : [['Diseased vessels', String(r.vessels)], ['Stents', String(r.stents)]]),
    ['LVEF', r.lvef + '%'], ...(r.type === 2 ? [['Door-to-device', r.d2b + ' min']] : []), ['Complications', comps || 'None'],
    ['Outcome', r.death ? 'Died in hospital' : `Discharged home, day ${r.los}`], ['Paid by', PAYERS[r.payer]], ['Registry record', ['Complete', 'Draft', 'Needs review'][r.status]]];
  DLG.open(`<header><h2 id="dlg-t">${esc(PTYPES[r.type].name)}, ${esc(F.d(r.t))}</h2><button type="button" class="btn sm ghost" data-close aria-label="Close">${ic('x')}</button></header><table class="ttable"><tbody>${rows.map(([a, b]) => `<tr><th scope="row" style="text-align:left">${esc(a)}</th><td style="text-align:left;white-space:normal">${esc(b)}</td></tr>`).join('')}</tbody></table><p class="proto" style="margin-top:10px">A record from the sample registry.</p>`);
}
function newForDialog(pid) {
  const p = DB.pats[pid];
  DLG.open(`<header><h2 id="dlg-t">New record for ${esc(p.name)}</h2><button type="button" class="btn sm ghost" data-close aria-label="Close">${ic('x')}</button></header><p class="muted" style="margin-bottom:14px">Patient details come from the hospital system.</p><div class="btns"><button type="button" class="btn pri" data-newrec="cathpci" data-pid="${pid}">${ic('heart')}Diagnostic cath &amp; PCI</button><button type="button" class="btn" data-newrec="tavi" data-pid="${pid}">${ic('heart')}TAVI</button></div>`);
}

/* ---------- follow-ups ---------- */
function fuItems(scope) {
  const T = TODAY.getTime(), lo = T - 21 * DAY, hi = T + 8 * DAY, out = [];
  for (const r of DB.recs) {
    if (r.t > hi) break;
    if (!r.fu || r.death || (scope !== 'all' && r.c !== +scope)) continue;
    for (const [kind, due, s, key] of [['30-day', r.fu.d30, r.fu.s30, r.id + '-30'], ['1-year', r.fu.d1y, r.fu.s1y, r.id + '-1y']]) {
      if (s === 0 && due >= lo && due < hi && !S.fudone[key]) out.push({ key, r, due, kind, att: r.fu.att + (S.fuatt[key] || 0) });
    }
  }
  return out.sort((a, b) => a.due - b.due);
}
const FU = { more: false };
function pgFollowups() {
  const sc = userScope(), list = fuItems(sc), T = TODAY.getTime();
  const over = list.filter(x => x.due < T - 7 * DAY), now = list.filter(x => x.due >= T - 7 * DAY && x.due < T + DAY), soon = list.filter(x => x.due >= T + DAY);
  const R3 = recsIn({ centre: sc }, mstart(LAST_FULL - 2), mstart(LAST_FULL + 1)), f30 = R3.filter(r => r.fu && r.fu.s30 > 0), f1 = recsIn({ centre: sc }, mstart(LAST_FULL - 14), mstart(LAST_FULL - 11)).filter(r => r.fu && r.fu.s1y > 0);
  const pOr = v => Number.isFinite(v) ? F.p(v) : '–';
  const doneToday = Object.values(S.fudone).filter(x => x.at >= T).length;
  const all = sc === 'all';
  const row = x => { const p = DB.pats[x.r.pid]; return `<tr><td class="who"><a href="#patient-${p.id}"><b>${esc(p.name)}</b></a><small>${esc(p.mr)}${all ? ' · ' + esc(CENTRES[p.c].name) : ''}</small></td><td>${esc(x.kind)}</td><td class="hide-s">${esc(PTYPES[x.r.type].short)}, ${esc(F.dm(x.r.t))}</td><td>${esc(F.dm(x.due))}</td><td class="r hide-s">${x.att ? x.att + ' tried' : ''}</td><td class="r"><button type="button" class="btn sm" data-call="${x.key}">${ic('phone')}Log call</button></td></tr>`; };
  const table = (a, n) => `<div class="scroll"><table class="tbl stack"><thead><tr><th>Patient</th><th>Call</th><th class="hide-s">After</th><th>Due</th><th class="r hide-s">Attempts</th><th></th></tr></thead><tbody>${a.slice(0, n).map(row).join('')}</tbody></table></div>`;
  const html = pageHead('Follow-up calls', `${esc(all ? 'All centres' : CENTRES[+sc].name)}. A call is due 30 days and 1 year after each PCI or TAVI; it can be made up to a week either side.`)
    + `<div class="kpis">${kpi({ l: 'Due now', v: String(now.length), note: 'window open' })}${kpi({ l: 'Overdue', v: String(over.length), note: 'window closed, still unreached' })}${kpi({ l: 'Reached at 30 days', v: pOr(share(f30, r => r.fu.s30 === 1)), note: 'PCI and TAVI, last 3 months' })}${kpi({ l: 'Seen at 1 year', v: pOr(share(f1, r => r.fu.s1y === 1)), note: 'PCI and TAVI a year earlier' })}${kpi({ l: 'Calls logged today', v: String(doneToday), note: 'in this browser' })}</div>`
    + (over.length ? card({ t: `Overdue (${over.length})`, body: table(over, 99) }) : '')
    + `<div style="height:16px"></div>` + card({ t: `Due now (${now.length})`, sub: 'Oldest first', body: now.length ? table(now, FU.more ? 999 : 12) + (now.length > 12 && !FU.more ? `<div class="btns" style="margin-top:10px"><button type="button" class="btn sm" data-fumore>Show all ${now.length}</button></div>` : '') : '<p class="muted">Nothing due now.</p>' })
    + `<div style="height:16px"></div>` + card({ t: `Next 7 days (${soon.length})`, body: soon.length ? table(soon, 8) + (soon.length > 8 ? `<p class="foot">and ${soon.length - 8} more</p>` : '') : '<p class="muted">None.</p>' });
  const mountFn = () => { const m = $('[data-fumore]'); if (m) m.addEventListener('click', () => { FU.more = true; route(); }); };
  return { nav: 'followups', html, mount: mountFn };
}
/* the call itself: a few taps, then save */
const CALL = { key: null, it: null, st: {}, taps: 0 };
function callDialog(key) {
  const [rid, kind] = key.split('-'), r = DB.recs[+rid], p = DB.pats[r.pid];
  CALL.key = key; CALL.it = { r, kind: kind === '30' ? '30-day' : '1-year' }; CALL.st = {}; CALL.taps = 0;
  DLG.open(`<header><h2 id="dlg-t">${esc(CALL.it.kind)} call: ${esc(p.name)}</h2><button type="button" class="btn sm ghost" data-close aria-label="Close">${ic('x')}</button></header><p class="muted" style="margin-bottom:6px">${esc(p.mr)} · ${esc(PTYPES[r.type].name)} on ${esc(F.d(r.t))} at ${esc(CENTRES[r.c].name)} · ${esc(p.phone)}</p><div id="call-body"></div>`, 'wide');
  callRender();
}
function callQ() {
  const s = CALL.st, tavi = CALL.it.r.type === 3, reached = s.who === 'Patient' || s.who === 'Family member';
  const q = [['who', 'Who answered', ['Patient', 'Family member', 'No answer', 'Wrong number']]];
  if (reached) q.push(['alive', 'Status', ['Alive', 'Died']]);
  if (reached && s.alive === 'Alive') {
    q.push(['adm', 'Admitted to any hospital since discharge', ['No', 'Yes']], ['cp', 'Chest pain', ['None', 'On exertion', 'At rest']], ['sob', 'Breathlessness', ['None', 'On exertion', 'At rest']], ['bl', 'Any bleeding', ['No', 'Yes']]);
    (tavi ? [['m_asa', 'aspirin']] : [['m_asa', 'aspirin'], ['m_p2', 'clopidogrel or ticagrelor'], ['m_st', 'statin']]).forEach(([k, l]) => q.push([k, 'Taking ' + l, ['Yes', 'No', 'Stopped by a doctor']]));
  }
  if (reached && s.alive === 'Died') q.push(['dcause', 'Cause, as the family tells it', ['Heart', 'Other illness', 'Accident', 'Not known']]);
  return q;
}
function callRender(focusEl) {
  const box = $('#call-body'); if (!box) return;
  const s = CALL.st, q = callQ(), ready = q.every(([k]) => s[k]), firstMed = q.findIndex(([k]) => k.startsWith('m_')), miss = s.who === 'No answer' || s.who === 'Wrong number';
  const fk = focusEl ? `[data-cq="${focusEl.dataset.cq}"][data-v="${CSS.escape(focusEl.dataset.v)}"]` : focusEl === undefined ? null : '[data-callall]';
  box.innerHTML = `<div class="qf">${q.map(([k, l, opts], i) => `${i === firstMed ? `<div class="btns"><button type="button" class="btn sm" data-callall>${ic('check')}Taking all as prescribed</button></div>` : ''}<div><span class="fl">${esc(l)}</span><div class="opts">${opts.map(o => `<button type="button" class="o sm${o === 'No' || o === 'None' ? ' no' : ''}" data-cq="${k}" data-v="${esc(o)}" aria-pressed="${s[k] === o}">${esc(o)}</button>`).join('')}</div></div>`).join('')}</div>
    <div class="btns" style="justify-content:space-between"><span class="muted">${CALL.taps} tap${CALL.taps === 1 ? '' : 's'} so far</span><span class="btns"><button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn pri" data-callsave ${ready ? '' : 'disabled'}>${miss ? 'Save attempt' : 'Save call'}</button></span></div>`;
  if (fk) { const el = $(fk, box); if (el) el.focus(); }
}
function callSave() {
  const s = CALL.st, key = CALL.key, p = DB.pats[CALL.it.r.pid];
  if (s.who === 'No answer' || s.who === 'Wrong number') { S.fuatt[key] = (S.fuatt[key] || 0) + 1; toast(s.who === 'Wrong number' ? `Wrong number for ${p.name}: flagged for the desk to update.` : `No answer from ${p.name}. The call stays on the list for tomorrow.`); }
  else { S.fudone[key] = { at: Date.now(), by: S.user.id, ...s }; toast(`Call with ${p.name} saved in ${CALL.taps + 1} taps.`); }
  persist(); DLG.close(); route();
}

/* ---------- new record ---------- */
function pgNew() {
  const steps = { cathpci: CATH.stages.map(s => s.t), tavi: TAVI.stages.map(s => s.t) };
  const html = pageHead('New record', 'Pick the registry. Then type an MR number, CNIC or name, and the hospital system fills the patient’s details.')
    + `<div class="row r11 newcards">${[['cathpci', CATH, 'For angiography and PCI, including primary PCI for STEMI. Follows the national CathPCI sheet, page by page in the paper view.'], ['tavi', TAVI, 'For transcatheter aortic valve implantation, from the first OPD visit and CT to the 1-year follow-up.']].map(([k, reg, blurb]) => `<section class="card"><h3>${esc(reg.long)}</h3><p class="sub">${esc(blurb)}</p><ol class="stagelist">${steps[k].map(t => `<li>${esc(t)}</li>`).join('')}</ol><button type="button" class="btn pri" data-start="${k}">${ic('plus')}Start ${esc(reg.short)} record</button></section>`).join('')}</div>`;
  const mountFn = () => $$('[data-start]').forEach(b => b.addEventListener('click', () => { const rec = newRecord(b.dataset.start, null); location.hash = 'rec-' + rec.id; }));
  return { nav: '', html, mount: mountFn };
}
