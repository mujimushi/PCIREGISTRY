'use strict';
/* Today's sample cases at Peshawar, filled the way the admission desk, the ward and the doctor would have filled them.
   Seven extra sample patients join the generated ones; none of them is a real person. */
const DEMO_VER = 7;
const DEMO_DOC = 'Dr. Hamza Khattak';
const DEMO_P = [];
const MIN = 6e4;
const dtS = t => ymd(t) + ' ' + hm(t);
const r5 = t => { const d = new Date(t); d.setSeconds(0, 0); d.setMinutes(Math.round(d.getMinutes() / 5) * 5); return d.getTime(); };

function addDemoPatients() {
  const R = mulberry(31337), c = CENTRES[0], y = TODAY.getFullYear(), yy = String(y).slice(2);
  const spec = [[0, 58, 'Peshawar'], [1, 61, 'Nowshera'], [0, 52, 'Charsadda'], [1, 79, 'Peshawar'], [0, 57, 'Mardan'], [0, 63, 'Kohat'], [0, 49, 'Khyber']];
  spec.forEach(([sex, age, city], i) => {
    const first = NAMES[sex ? 'f' : 'm'];
    let last; do { last = NAMES.kp[Math.floor(R() * NAMES.kp.length)]; } while (last === 'Khattak');
    const p = {
      id: DB.pats.length, c: 0, sex, by: y - age, bd: Math.floor(R() * 300), name: first[Math.floor(R() * first.length)] + ' ' + last,
      mr: c.code + '-' + yy + '-' + String(91000 + i * 37 + Math.floor(R() * 30)).padStart(6, '0'),
      cnic: '1' + String(7101 + Math.floor(R() * 800)) + '-•••••••-' + (sex ? [2, 4, 6, 8][i % 4] : [1, 3, 5, 7, 9][i % 5]),
      phone: '0300-•••••' + String(10 + Math.floor(R() * 89)), city, lang: i % 3 ? 'Pashto' : 'Urdu', recs: [], demo: true,
    };
    DB.pats.push(p); DB.byCentre[0].push(p.id); DEMO_P.push(p.id);
  });
}

/* ---------- what each team would have entered ---------- */
function fAdmission(rec, tArr, admFor) {
  const d = rec.data;
  d.arrival = dtS(tArr); d.admit = dtS(tArr + 14 * MIN); rec.auto.arrival = rec.auto.admit = 'his';
  d.admFor = admFor; d.xfer = 'No';
}
function fHistory(rec, R, o) {
  const d = rec.data, p = patientById(rec.pid), prior = p.recs.map(i => DB.recs[i]), female = d.gender === 'Female';
  d.ht = String(female ? 152 + Math.floor(R() * 12) : 164 + Math.floor(R() * 13));
  d.wt = String(female ? 60 + Math.floor(R() * 18) : 68 + Math.floor(R() * 20));
  d.tob = o.tob || (female ? 'Never' : 'Former');
  if (/Current/.test(d.tob)) { d.tobType = ['Cigarettes']; if (d.tob === 'Current – every day') d.tobAmt = 'Heavy (≥10 a day)'; }
  Object.assign(d, { dyslip: 'Yes', htn: o.htn || 'Yes', dialysis: 'No', af: 'No', cld: 'No', liver: 'No', priorHF: 'No', pad: 'No', priorValve: 'No', famHx: o.fam || 'No', cvd: 'No', priorCABG: 'No' });
  d.dm = o.dm || 'No'; if (d.dm === 'Yes') d.dmTx = o.dmTx || 'Oral';
  const pp = prior.filter(isPCI), mi = prior.filter(r => r.pres <= 1);
  d.priorPCI = pp.length ? 'Yes' : 'No'; if (pp.length) d.priorPCIDate = ymd(pp[pp.length - 1].t);
  d.priorMI = mi.length ? 'Yes' : 'No'; if (mi.length) d.priorMIDate = ymd(mi[mi.length - 1].t);
  d.priorCAD = prior.length ? 'Yes' : 'No';
  Object.assign(d, { hf2w: 'No', shock24: 'No', arrest24: 'No', cmp: 'No', preop: 'No', stress: 'No', cac: 'No' }, o.pres);
  MEDS.forEach(([k]) => { d['mh_' + k] = 'No'; });
  const on = o.meds || (prior.length ? ['asa', 'statin', 'bb'] : []);
  if (d.htn === 'Yes' && !on.includes('ace')) on.push('arb');
  on.forEach(k => { d['mh_' + k] = 'Yes'; });
}
function fLab(rec, o) {
  const d = rec.data, stemi = o.pciInd === 'Immediate PCI for STEMI';
  Object.assign(d, { procStart: dtS(o.t), fluoro: o.fluoro, contrast: o.contrast, dxcath: 'Yes', pci: o.pci ? 'Yes' : 'No', otherProc: 'No', access: 'Radial', iabp: 'No', mvsO: 'No', vent: 'No', shockStart: 'No', op1: DEMO_DOC, dca: 'Yes', lhc: o.lhc || 'No', dxStatus: o.status, rx: o.rx, dom: 'Right', lvef: o.lvef });
  d.sten = {}; TERR.forEach(T => { const v = o.sten[T.id]; d.sten[T.id] = v === 'na' ? { na: 1 } : { n: String(v ?? 0) }; });
  d.nves = ['None', 'Single', 'Double', 'Triple'][vesselCount(d.sten).n]; rec.auto.nves = 'def';
  if (o.pci) {
    Object.assign(d, { pciOp: DEMO_DOC, pciReg: '23817-P', pciStatus: o.status, prePciLvef: o.lvef, shockPci: 'No', pciInd: o.pciInd });
    if (stemi) Object.assign(d, { stemiNoted: 'First ECG', device: dtS(o.device), xferPci: 'No', delay: 'None' });
    d.lesions = o.lesions.map(L => ({ ...L }));
    d.devices = o.devices.map(x => ({ ...x }));
    const set = stemi ? ['ufh', 'asa', 'tica'] : ['ufh', 'asa', 'clop'];
    PMEDS.forEach(([k]) => { d['mp_' + k] = set.includes(k) ? 'Yes' : 'No'; });
  }
  EVENTS.forEach(([k]) => { d['ev_' + k] = 'No'; });
}
function fLabsPre(rec, R, acs) {
  const d = rec.data; d.lab = d.lab || {};
  Object.assign(d.lab, { creat_pre: (.8 + R() * .4).toFixed(2), hb_pre: (12.6 + R() * 2.4).toFixed(1), tnI_pre: acs ? (1.5 + R() * 14).toFixed(2) : 'ND', tnT_pre: 'ND', ckmb_pre: acs ? (18 + R() * 40).toFixed(1) : 'ND' });
}
function fWard(rec, R) {
  const d = rec.data;
  Object.assign(d.lab, { creat_post: (+d.lab.creat_pre + .04).toFixed(2), hb_post: (+d.lab.hb_pre - .5).toFixed(1), tnI_post: d.lab.tnI_pre === 'ND' ? (.02 + R() * .2).toFixed(2) : (+d.lab.tnI_pre * 1.8).toFixed(2), tnT_post: 'ND', ckmb_post: 'ND' });
  d.anyComp = 'No';
}
function fDischarge(rec, tDc) {
  const d = rec.data;
  Object.assign(d, { cabg: 'No', otherSurg: 'No', dcAt: dtS(tDc), dcLvef: d.lvef, dcStatus: 'Alive', dcLoc: 'Home', rehab: 'Yes', hospStatus: 'Inpatient' });
  const p2 = d.mp_tica === 'Yes' ? 'tica' : 'clop', yes = ['asa', p2, 'statin', 'bb', d.htn === 'Yes' || d.dm === 'Yes' || +d.lvef < 40 ? 'ace' : ''];
  MEDS.forEach(([k]) => { d['md_' + k] = yes.includes(k) ? 'Yes' : 'No'; });
}
function fOPD(rec) {
  const d = rec.data;
  Object.assign(d, { refFrom: 'Private cardiologist', ckd: 'No', htn: 'Yes', dm: 'Yes', dmTx: 'Oral', ihd: 'No', priorPCI: 'No', priorCABG: 'No', priorStroke: 'No', copd: 'No', pad: 'No', af: 'No', ppmPrior: 'No',
    nyha: 'III', sym: ['Breathlessness', 'Syncope'], cfs: '4', sts: '4.2', euro: '3.6', asSev: 'Severe, high gradient', ar: 'Mild', mr: 'Mild', ms: 'None', lvh: 'Yes', lvef: '55', vmax: '4.6', mg: '52', ava: '0.6', pasp: '38', rhythm: 'Sinus', cond: 'Normal' });
  d.lab = Object.assign(d.lab || {}, { hb_b: '12.4', creat_b: '1.10', alb_b: '3.8', bnp_b: '1840', plt_b: '212', a1c_b: '7.1' });
}
function fCT(rec) {
  Object.assign(rec.data, { annP: '76.4', annA: '448', dmin: '21.8', dmax: '26.6', lvot: '74', sov: '31', stj: '27', hLM: '12.6', hRCA: '15.1', morph: 'Tricuspid', avc: '2840', lvotCa: 'Mild',
    ilR: '7.4', ilL: '6.8', acCa: 'Mild', tort: 'Mild', acPlan: 'Transfemoral right', teamDate: ymd(TODAY.getTime() - 9 * DAY), teamDec: 'TAVI', valvePlan: 'Evolut PRO+', sizePlan: '29' });
}
/* anything required that the scenario did not name: the plainest answer, so a finished stage reads as finished */
function fillRest(rec, stages) {
  const reg = REGS[rec.reg], d = rec.data;
  for (let pass = 0; pass < 5; pass++) {
    let changed = false;
    stages.forEach(si => reg.stages[si].secs.forEach(sec => {
      if (!secVis(sec, d)) return;
      sec.fields.forEach(f => {
        if (!f.req || f.type === 'calc' || f.type === 'widget' || !vis(f, d, d) || fieldDone(f, d, d)) return;
        const v = f.type === 'yn' ? 'No' : f.type === 'seg' ? optV(f.opts[0]) : f.type === 'multi' ? [optV(f.opts[0])] : f.type === 'num' ? String(f.quick ? f.quick[(f.quick.length - 1) >> 1] : 1) : f.type === 'date' ? ymd(TODAY.getTime() - 30 * DAY) : '';
        if (has(v)) { d[f.id] = v; changed = true; }
      });
    }));
    if (!changed) break;
  }
}

function seedDemo() {
  const today = ymd(TODAY.getTime());
  if (S.demo === DEMO_VER && S.demoDay === today && Object.values(S.recs).some(r => r.demo)) return;
  for (const k of Object.keys(S.recs)) if (S.recs[k].demo) delete S.recs[k];
  const R = mulberry(9122026), now = Date.now(), day = TODAY.getTime();
  const anchor = clamp(now, day + 10.5 * 36e5, day + 16 * 36e5);
  const P = DEMO_P;
  const mk = (reg, pid, o) => { const rec = newRecord(reg, pid); Object.assign(rec, { demo: true, centre: 0, by: 'desk', op: DEMO_DOC, lab: 'Cath lab 2' }, o); return rec; };

  /* A: elective PCI this morning, the operator's part done */
  { const t = r5(anchor - 150 * MIN), rec = mk('cathpci', P[0], { sched: true, time: t, plan: 'Elective PCI', clicks: 31, ms: 238000 });
    fAdmission(rec, t - 170 * MIN, 'Angiography ± PCI');
    fHistory(rec, R, { tob: 'Former', pres: { cadp: 'Stable angina', ccs: 'CCS III', stress: 'Yes', st_ex: 'Yes', st_ex_r: 'Positive', st_ex_k: 'High' } });
    fLab(rec, { t, fluoro: '9.5', contrast: '120', status: 'Elective', rx: 'PCI without planned CABG', lvef: '55', pci: true, pciInd: 'Other',
      sten: { lm: 0, plad: 90, mlad: 30, ramus: 'na', lcx: 40, rca: 20 },
      lesions: [{ _terr: 'plad', segs: 'Prox LAD', sten: '90', timiPre: '3', prev: 'No', cx: 'High/C', len: '18', thromb: 'No', bif: 'No', gw: 'Yes', post: '0', timiPost: '3', dev: 'Yes' }],
      devices: [{ name: 'Xience Sierra', lesion: 1, serial: '7024118', dia: '3.0', len: '23' }] });
    fLabsPre(rec, R, false); fillRest(rec, [0, 1, 2]); rec.stage = 2; }

  /* B: diagnostic angiography, three-vessel disease, sent for surgery */
  { const t = r5(anchor - 80 * MIN), rec = mk('cathpci', P[1], { sched: true, time: t, plan: 'Diagnostic angiography', clicks: 22, ms: 171000 });
    fAdmission(rec, t - 150 * MIN, 'Coronary angiography');
    fHistory(rec, R, { dm: 'Yes', dmTx: 'Insulin', fam: 'Yes', pres: { cadp: 'Unstable angina', ccs: 'CCS III' } });
    fLab(rec, { t, fluoro: '4.2', contrast: '60', status: 'Urgent', rx: 'CABG without planned PCI', lvef: '45', pci: false, lhc: 'Yes', sten: { lm: 60, plad: 80, mlad: 70, ramus: 0, lcx: 90, rca: 95 } });
    fLabsPre(rec, R, true); fillRest(rec, [0, 1, 2]); rec.stage = 2; }

  /* C: STEMI from the emergency room, in the lab now; desk and ER doctor have filled their parts */
  { const tArr = r5(now - 41 * MIN), rec = mk('cathpci', P[2], { sched: true, now: true, time: r5(now - 18 * MIN), plan: 'Primary PCI (STEMI)' });
    fAdmission(rec, tArr, 'Primary PCI');
    fHistory(rec, R, { tob: 'Current – every day', dm: 'Yes', pres: { cadp: 'STEMI', ccs: 'CCS IV', onset: dtS(r5(now - 190 * MIN)), onset_flags: ['Time estimated'], lytics: 'No' } });
    fLabsPre(rec, R, true); fillRest(rec, [0, 1]); rec.stage = 2;
    rec.notes = { 2: 'The emergency desk and the ER doctor have filled admission and history. The cath-lab part is yours: try the Primary PCI template, then tap the diagram.' }; }

  /* D: staged PCI after an angiogram a few weeks ago; ready for the lab */
  { const t = r5(anchor + 60 * MIN), lo = day - 60 * DAY, hi = day - 10 * DAY;
    const cand = DB.byCentre[0].map(id => DB.pats[id]).find(p => { const r = p.recs.length ? DB.recs[p.recs[p.recs.length - 1]] : null; const a = ageOf(p); return r && r.type === 0 && r.vessels >= 2 && r.t > lo && r.t < hi && a >= 45 && a <= 72; });
    if (cand) {
      const dx = DB.recs[cand.recs[cand.recs.length - 1]], rec = mk('cathpci', cand.id, { sched: true, time: t, plan: 'Staged PCI' });
      fAdmission(rec, r5(now - 55 * MIN), 'Staged PCI');
      fHistory(rec, R, { pres: { cadp: 'Stable angina', ccs: 'CCS II' }, meds: ['asa', 'clop', 'statin', 'bb'] });
      fLabsPre(rec, R, false); fillRest(rec, [0, 1]); rec.stage = 2;
      rec.notes = { 2: `Angiography on ${F.d(dx.t)} at Peshawar showed ${dx.vessels}-vessel disease with LVEF ${dx.lvef}%; the heart team advised staged PCI.` };
    } }

  /* E: TAVI; the structural clinic has filled the OPD visit and the CT */
  { const t = r5(anchor + 120 * MIN), rec = mk('tavi', P[3], { sched: true, time: t, plan: 'TAVI' });
    fOPD(rec); fCT(rec); fillRest(rec, [0, 1]); rec.stage = 2;
    rec.notes = { 2: 'OPD visit and CT were filled by the structural clinic. The heart team chose a 29 mm self-expanding valve.' }; }

  /* F: diagnostic angiography this afternoon; the ward is still taking the history */
  { const t = r5(anchor + 200 * MIN), rec = mk('cathpci', P[4], { sched: true, time: t, plan: 'Diagnostic angiography' });
    fAdmission(rec, r5(now - 30 * MIN), 'Coronary angiography');
    const d = rec.data; Object.assign(d, { ht: '171', wt: '82', tob: 'Never', dyslip: 'Yes', htn: 'Yes', dialysis: 'No', af: 'No', cld: 'No', liver: 'No' });
    fillRest(rec, [0]); rec.stage = 1; }

  /* G: yesterday's elective PCI; the operator left two numbers blank */
  { const t = r5(day - DAY + 11.3 * 36e5), rec = mk('cathpci', P[5], { time: t, created: t, plan: 'Elective PCI', by: 'doc', clicks: 27, ms: 205000 });
    fAdmission(rec, t - 140 * MIN, 'Angiography ± PCI');
    fHistory(rec, R, { tob: 'Former', pres: { cadp: 'Stable angina', ccs: 'CCS II' } });
    fLab(rec, { t, fluoro: '', contrast: '', status: 'Elective', rx: 'PCI without planned CABG', lvef: '50', pci: true, pciInd: 'Other',
      sten: { lm: 0, plad: 40, mlad: 0, ramus: 'na', lcx: 85, rca: 30 },
      lesions: [{ _terr: 'lcx', segs: 'LCx', sten: '85', timiPre: '3', prev: 'No', cx: 'Non-high/non-C', len: '15', thromb: 'No', bif: 'No', gw: 'Yes', post: '0', timiPost: '3', dev: 'Yes' }],
      devices: [{ name: 'Synergy XD', lesion: 1, serial: '', dia: '2.75', len: '16' }] });
    delete rec.data.fluoro; delete rec.data.contrast;
    fLabsPre(rec, R, false); fWard(rec, R); fillRest(rec, [0, 1, 3]); rec.stage = 2; }

  /* H: primary PCI three nights ago; only the discharge is left, for the registry officer */
  { const t = r5(day - 3 * DAY + 2.6 * 36e5), rec = mk('cathpci', P[6], { time: t, created: t, plan: 'Primary PCI (STEMI)', by: 'doc', clicks: 36, ms: 262000 });
    fAdmission(rec, t - 47 * MIN, 'Primary PCI');
    fHistory(rec, R, { tob: 'Current – every day', pres: { cadp: 'STEMI', ccs: 'CCS IV', onset: dtS(t - 160 * MIN), lytics: 'No' } });
    fLab(rec, { t, device: t + 23 * MIN, fluoro: '11', contrast: '160', status: 'Emergency', rx: 'PCI without planned CABG', lvef: '40', pci: true, pciInd: 'Immediate PCI for STEMI',
      sten: { lm: 0, plad: 100, mlad: 50, ramus: 'na', lcx: 30, rca: 70 },
      lesions: [{ _terr: 'plad', segs: 'Prox LAD', culprit: 'Yes', sten: '100', cto: 'No', timiPre: '0', prev: 'No', cx: 'High/C', len: '24', thromb: 'Yes', bif: 'No', gw: 'Yes', post: '0', timiPost: '3', dev: 'Yes' }],
      devices: [{ name: 'Resolute Onyx', lesion: 1, serial: '5530971', dia: '3.5', len: '26' }] });
    fLabsPre(rec, R, true); fWard(rec, R); fillRest(rec, [0, 1, 2, 3]); rec.stage = 4; }

  S.demo = DEMO_VER; S.demoDay = today;
  persist();
}
