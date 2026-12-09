'use strict';
/* Sample data only: ten centres and about two years of procedures, generated from a fixed seed.
   No real patient appears here; names are random combinations of common names. */
const CENTRES = [
  { code: 'PSH', name: 'Peshawar', prov: 'Khyber Pakhtunkhwa', labs: 4, w: 1.0, ins: .74, corp: .05, wel: .09, tavi: 5.0, d2b: 64, rad: .80, risk: .95, reg: 'kp', pd: '1', cities: ['Peshawar', 'Charsadda', 'Nowshera', 'Mardan', 'Kohat', 'Khyber'] },
  { code: 'ISB', name: 'Islamabad', prov: 'Islamabad', labs: 3, w: .78, ins: .40, corp: .18, wel: .06, tavi: 2.2, d2b: 69, rad: .84, risk: .82, reg: 'isb', pd: '6', cities: ['Islamabad', 'Rawalpindi', 'Attock', 'Taxila', 'Murree'] },
  { code: 'LHR', name: 'Lahore', prov: 'Punjab', labs: 3, w: .86, ins: .38, corp: .14, wel: .08, tavi: 2.8, d2b: 72, rad: .76, risk: 1.0, reg: 'pb', pd: '3', cities: ['Lahore', 'Kasur', 'Sheikhupura', 'Gujranwala', 'Okara'] },
  { code: 'KHI', name: 'Karachi', prov: 'Sindh', labs: 3, w: .92, ins: .26, corp: .20, wel: .10, tavi: 3.0, d2b: 75, rad: .70, risk: 1.06, reg: 'sd', pd: '4', cities: ['Karachi', 'Thatta', 'Hub'] },
  { code: 'MUX', name: 'Multan', prov: 'Punjab', labs: 2, w: .55, ins: .44, corp: .06, wel: .12, tavi: 0, d2b: 83, rad: .66, risk: 1.12, reg: 'pb', pd: '3', cities: ['Multan', 'Khanewal', 'Bahawalpur', 'Vehari', 'Muzaffargarh'] },
  { code: 'FSD', name: 'Faisalabad', prov: 'Punjab', labs: 2, w: .50, ins: .42, corp: .08, wel: .10, tavi: 0, d2b: 77, rad: .72, risk: .98, reg: 'pb', pd: '3', cities: ['Faisalabad', 'Jhang', 'Toba Tek Singh', 'Chiniot', 'Sargodha'] },
  { code: 'UET', name: 'Quetta', prov: 'Balochistan', labs: 1, w: .30, ins: .22, corp: .06, wel: .18, tavi: 0, d2b: 96, rad: .58, risk: 1.5, reg: 'bl', pd: '5', cities: ['Quetta', 'Pishin', 'Mastung', 'Sibi', 'Loralai'] },
  { code: 'HDD', name: 'Hyderabad', prov: 'Sindh', labs: 1, w: .36, ins: .28, corp: .07, wel: .14, tavi: 0, d2b: 88, rad: .62, risk: 1.18, reg: 'sd', pd: '4', cities: ['Hyderabad', 'Jamshoro', 'Mirpurkhas', 'Tando Allahyar', 'Nawabshah'] },
  { code: 'ABT', name: 'Abbottabad', prov: 'Khyber Pakhtunkhwa', labs: 1, w: .34, ins: .76, corp: .04, wel: .08, tavi: 0, d2b: 73, rad: .78, risk: .9, reg: 'kp', pd: '1', cities: ['Abbottabad', 'Mansehra', 'Haripur', 'Battagram'] },
  { code: 'SWT', name: 'Swat', prov: 'Khyber Pakhtunkhwa', labs: 1, w: .30, ins: .78, corp: .03, wel: .08, tavi: 0, d2b: 79, rad: .74, risk: 1.0, reg: 'kp', pd: '1', cities: ['Mingora', 'Saidu Sharif', 'Shangla', 'Dir', 'Chitral'] },
];
const NLABS = sum(CENTRES.map(c => c.labs));
const PTYPES = [
  { k: 'dx', name: 'Diagnostic angiography', short: 'Diagnostic', c: 's1' },
  { k: 'pci', name: 'PCI, elective and urgent', short: 'PCI', c: 's2' },
  { k: 'ppci', name: 'Primary PCI for STEMI', short: 'Primary PCI', c: 's3' },
  { k: 'tavi', name: 'TAVI', short: 'TAVI', c: 's4' },
];
const PRES = ['STEMI', 'Non-STEMI', 'Unstable angina', 'Stable angina', 'Valve disease or other'];
const PAYERS = ['Health insurance', 'Private (self-pay)', 'Corporate', 'Welfare'];
const VALVES = [['Evolut PRO+', 'Self-expanding'], ['Hydra', 'Self-expanding'], ['ACURATE neo2', 'Self-expanding'], ['SAPIEN 3 Ultra', 'Balloon-expandable'], ['Myval', 'Balloon-expandable']];
const DOCS = {
  PSH: ['Dr. Hamza Khattak', 'Dr. Nadia Orakzai', 'Dr. Waqar Afridi', 'Dr. Sadia Bangash'], ISB: ['Dr. Kamran Abbasi', 'Dr. Hina Janjua', 'Dr. Bilal Kayani'],
  LHR: ['Dr. Asif Cheema', 'Dr. Sana Gilani', 'Dr. Usman Bajwa'], KHI: ['Dr. Faisal Memon', 'Dr. Ayesha Siddiqui', 'Dr. Imran Ansari'],
  MUX: ['Dr. Tariq Hashmi', 'Dr. Shazia Qureshi'], FSD: ['Dr. Naveed Arain', 'Dr. Saima Virk'], UET: ['Dr. Zubair Kakar', 'Dr. Mehmood Tareen'],
  HDD: ['Dr. Adnan Talpur', 'Dr. Uzma Shaikh'], ABT: ['Dr. Javed Jadoon', 'Dr. Amina Tanoli'], SWT: ['Dr. Sohail Swati', 'Dr. Hamid Shinwari'],
};
const NAMES = {
  m: ['Muhammad', 'Ahmed', 'Ali', 'Hassan', 'Hussain', 'Imran', 'Bilal', 'Usman', 'Farooq', 'Tariq', 'Asif', 'Javed', 'Nadeem', 'Shahid', 'Zahid', 'Waqar', 'Sajid', 'Rashid', 'Naveed', 'Irfan', 'Kamran', 'Adnan', 'Faisal', 'Zubair', 'Gul Zaman', 'Sher Afzal', 'Amjad', 'Iqbal', 'Noor Muhammad', 'Wali', 'Akbar', 'Anwar', 'Hamid', 'Saleem', 'Younas', 'Qasim', 'Haroon', 'Shakeel', 'Arshad', 'Liaqat', 'Mumtaz', 'Bashir', 'Nasir', 'Riaz', 'Sohail', 'Tahir', 'Yasir', 'Ghulam Nabi', 'Abdul Qadir', 'Mehboob'],
  f: ['Fatima', 'Ayesha', 'Khadija', 'Zainab', 'Maryam', 'Amina', 'Sadia', 'Nazia', 'Shazia', 'Samina', 'Farzana', 'Bushra', 'Saima', 'Asma', 'Parveen', 'Shabana', 'Kausar', 'Rehana', 'Tahira', 'Gulnaz', 'Nargis', 'Hina', 'Sana', 'Uzma', 'Ruqia', 'Shamim', 'Zubaida', 'Robina', 'Naseem', 'Jamila', 'Salma', 'Razia', 'Firdous', 'Mehnaz', 'Gul Bano'],
  kp: ['Khan', 'Afridi', 'Khattak', 'Bangash', 'Orakzai', 'Mohmand', 'Marwat', 'Shah', 'Jadoon', 'Swati', 'Tanoli', 'Durrani', 'Wazir', 'Shinwari', 'Mahsud', 'Gandapur', 'Kundi', 'Babar'],
  pb: ['Malik', 'Butt', 'Chaudhry', 'Awan', 'Rajput', 'Bhatti', 'Gondal', 'Mirza', 'Hashmi', 'Gilani', 'Qureshi', 'Ahmed', 'Sheikh', 'Cheema', 'Warraich', 'Virk', 'Bajwa', 'Arain'],
  sd: ['Memon', 'Shaikh', 'Soomro', 'Jatoi', 'Siddiqui', 'Qureshi', 'Khan', 'Ansari', 'Abbasi', 'Chandio', 'Laghari', 'Talpur', 'Junejo', 'Mirani', 'Baig'],
  bl: ['Baloch', 'Mengal', 'Kakar', 'Achakzai', 'Khan', 'Bugti', 'Marri', 'Raisani', 'Zehri', 'Tareen', 'Mandokhel', 'Kasi'],
  isb: ['Abbasi', 'Khan', 'Raja', 'Malik', 'Satti', 'Qureshi', 'Ahmed', 'Kayani', 'Janjua', 'Awan', 'Mughal', 'Shah', 'Hashmi', 'Butt'],
};
const LANGS = {
  kp: [['Pashto', .72], ['Hindko', .14], ['Urdu', .14]], pb: [['Punjabi', .62], ['Urdu', .26], ['Saraiki', .12]], sd: [['Sindhi', .45], ['Urdu', .5], ['Balochi', .05]],
  bl: [['Balochi', .4], ['Pashto', .38], ['Brahui', .12], ['Urdu', .1]], isb: [['Urdu', .55], ['Punjabi', .25], ['Pashto', .2]],
};
const RAMADAN = [['2024-03-11', '2024-04-09'], ['2025-03-01', '2025-03-30'], ['2026-02-18', '2026-03-19'], ['2027-02-08', '2027-03-09'], ['2028-01-28', '2028-02-26']];
const EID = new Set(['2025-03-31', '2025-04-01', '2025-04-02', '2025-06-07', '2025-06-08', '2025-06-09', '2026-03-20', '2026-03-21', '2026-03-22', '2026-05-27', '2026-05-28', '2026-05-29', '2027-03-10', '2027-03-11', '2027-03-12', '2027-05-17', '2027-05-18', '2027-05-19']);
const BIT = { bleed: 1, vasc: 2, aki: 4, stroke: 8, tamp: 16, st: 32, hf: 64, mi: 128 };
const COMPL = [['bleed', 'Bleeding'], ['aki', 'Acute kidney injury'], ['vasc', 'Vascular complication'], ['hf', 'Heart failure'], ['mi', 'Myocardial infarction'], ['st', 'Stent thrombosis'], ['stroke', 'Stroke'], ['tamp', 'Tamponade']];

const DB = { pats: [], recs: [], byCentre: [] };

function genData() {
  const R = mulberry(20261209);
  const pick = a => a[Math.floor(R() * a.length)];
  const wpick = pairs => { const x = R(); let s = 0; for (const [v, w] of pairs) { s += w; if (x < s) return v; } return pairs[pairs.length - 1][0]; };
  const norm = () => { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const pois = l => { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= R(); } while (p > L); return k - 1; };
  const start = new Date(TODAY.getFullYear(), TODAY.getMonth() - 24, 1);
  const ndays = Math.round((TODAY.getTime() - start.getTime()) / DAY);
  const pats = DB.pats, recs = DB.recs, byC = DB.byCentre = CENTRES.map(() => []);
  const recentDx = CENTRES.map(() => []), mrSeq = CENTRES.map(() => ({}));
  const STH = [2, 2, 2, 2, 3, 4, 6, 7, 7, 7, 6, 6, 5, 5, 5, 5, 5, 5, 5, 4, 4, 3, 3, 2];
  const isRam = s => RAMADAN.some(([a, b]) => s >= a && s <= b);

  function newPatient(ci, kind, t0) {
    const c = CENTRES[ci];
    const sex = R() < (kind === 'tavi' ? .42 : kind === 'stemi' ? .17 : .27) ? 1 : 0;
    const mean = kind === 'tavi' ? 75 : kind === 'stemi' ? 55 : 57;
    const age0 = clamp(Math.round(mean + (kind === 'tavi' ? 6 : 11) * norm()), 24, 94);
    const y = new Date(t0).getFullYear(), yy = String(y).slice(2);
    const sq = (mrSeq[ci][yy] = (mrSeq[ci][yy] || 0) + 1);
    const p = {
      id: pats.length, c: ci, sex, by: y - age0, bd: Math.floor(R() * 365),
      name: pick(NAMES[sex ? 'f' : 'm']) + ' ' + pick(NAMES[c.reg]),
      mr: c.code + '-' + yy + '-' + String(10000 + sq * 3 + Math.floor(R() * 3)).padStart(6, '0'),
      cnic: c.pd + String(1000 + Math.floor(R() * 9000)) + '-•••••••-' + (sex ? pick([2, 4, 6, 8]) : pick([1, 3, 5, 7, 9])),
      phone: '03' + pick(['00', '01', '04', '05', '11', '13', '14', '15', '21', '23', '33', '34', '36', '45', '46']) + '-•••••' + String(10 + Math.floor(R() * 89)),
      city: pick(c.cities), lang: wpick(LANGS[c.reg]), recs: [],
    };
    pats.push(p); byC[ci].push(p.id);
    return p.id;
  }
  function ageAt(p, t) { const d = new Date(t), doy = Math.floor((t - new Date(d.getFullYear(), 0, 1).getTime()) / DAY); return d.getFullYear() - p.by - (doy < p.bd ? 1 : 0); }

  function add(ci, t0, kind, prog, wd) {
    const c = CENTRES[ci];
    let type, pres;
    if (kind === 'el') { pres = R() < .9 ? 3 : 4; type = R() < .3 ? 1 : 0; }
    else if (kind === 'ur') { pres = R() < .62 ? 1 : 2; type = R() < .56 ? 1 : 0; }
    else if (kind === 'st') { pres = 0; type = R() < .9 ? 2 : 0; }
    else { pres = 4; type = 3; }
    let pid;
    if (type === 1 && kind === 'el' && recentDx[ci].length && R() < .5) {
      const j = Math.floor(R() * recentDx[ci].length); pid = recentDx[ci][j].pid; recentDx[ci].splice(j, 1);
    } else if (byC[ci].length > 400 && R() < .05) {
      pid = byC[ci][Math.floor(R() * byC[ci].length * .7)];
    } else pid = newPatient(ci, kind === 'ta' ? 'tavi' : pres === 0 ? 'stemi' : 'cad', t0);
    const P = pats[pid];
    let h;
    if (kind === 'st') h = wpick(STH.map((w, i) => [i, w / sum(STH)]));
    else if (kind === 'ur') h = 8 + Math.floor(R() * 11);
    else if (kind === 'ta') h = 9 + Math.floor(R() * 4);
    else if (wd === 5) h = R() < .82 ? 8 + Math.floor(R() * 4) : 14 + Math.floor(R() * 3);
    else if (wd === 6) h = 8 + Math.floor(R() * 5);
    else if (wd === 0) h = 9 + Math.floor(R() * 4);
    else h = wpick([[8, .12], [9, .17], [10, .17], [11, .15], [12, .12], [13, .09], [14, .08], [15, .06], [16, .04]]);
    const t = t0 + h * 36e5 + Math.floor(R() * 60) * 6e4;
    const age = ageAt(P, t);
    const x = R();
    const payer = x < c.ins ? 0 : x < c.ins + c.corp ? 2 : x < c.ins + c.corp + c.wel ? 3 : 1;
    const access = type === 3 ? (R() < .97 ? 1 : 2) : (R() < clamp(c.rad - .07 + .12 * prog + (type === 0 ? .04 : 0), .3, .95) ? 0 : 1);
    let d2b = null;
    if (type === 2) d2b = clamp(Math.round(c.d2b * (1.1 - .18 * prog) * Math.exp(.36 * norm()) * (h < 6 || h > 21 ? 1.1 : 1)), 18, 400);
    const vessels = type === 3 ? (R() < .35 ? 1 : 0) : pres === 0 ? wpick([[1, .5], [2, .32], [3, .18]]) : type === 0 ? wpick([[0, .28], [1, .32], [2, .22], [3, .18]]) : wpick([[1, .48], [2, .36], [3, .16]]);
    const lvef = clamp(Math.round((type === 3 ? 52 : pres === 0 ? 44 : pres === 1 ? 50 : 56) + (type === 3 ? 12 : 8) * norm()), 15, 75);
    const stents = type === 1 ? wpick([[1, .55], [2, .35], [3, .10]]) : type === 2 ? wpick([[1, .68], [2, .26], [3, .06]]) : 0;
    let p = [.0015, .005, .04, .028][type];
    if (type === 1 && pres <= 2) p *= 2.2;
    if (type === 0 && pres <= 1) p *= 6;
    p *= Math.exp(.045 * (age - 60)); if (P.sex) p *= 1.15;
    const shock = (pres === 0 && R() < .07) || (pres === 1 && R() < .02);
    if (shock) p = Math.min(.55, p * 9);
    if (lvef < 35) p *= 1.8;
    p = Math.min(p, .6);
    const death = R() < p * c.risk;
    const fem = access !== 0, old = age > 75 ? 1.7 : 1;
    let comp = 0;
    const cr = (b, pr) => { if (R() < pr) comp |= b; };
    if (type === 1 || type === 2) {
      cr(BIT.bleed, (fem ? .02 : .006) * (type === 2 ? 1.6 : 1) * old); cr(BIT.vasc, fem ? .009 : .002); cr(BIT.aki, .018 * (age > 70 ? 1.8 : 1));
      cr(BIT.stroke, .003); cr(BIT.tamp, .0015); cr(BIT.st, type === 2 ? .009 : .004); cr(BIT.hf, pres === 0 ? .03 : .012); cr(BIT.mi, .006);
    } else if (type === 0) { cr(BIT.bleed, .002); cr(BIT.vasc, .003); cr(BIT.aki, .006); cr(BIT.stroke, .001); }
    else { cr(BIT.bleed, .05); cr(BIT.vasc, .06); cr(BIT.aki, .07); cr(BIT.stroke, .022); cr(BIT.tamp, .008); }
    if (death) comp |= R() < .4 ? BIT.hf : 0;
    let los = type === 0 ? (pres <= 2 ? 2 + Math.floor(R() * 3) : R() < .7 ? 0 : 1) : type === 1 ? (pres <= 2 ? 3 : 1 + Math.floor(R() * 2)) : type === 2 ? 3 + Math.floor(R() * 3) : 4 + Math.floor(R() * 4);
    if (comp) los += 2 + Math.floor(R() * 3);
    if (death) los = Math.floor(R() * Math.max(1, los));
    const pf = [.96, 1, 1.06, .55][payer];
    const rev = Math.round((type === 0 ? 42e3 + R() * 26e3 : type === 1 ? 340e3 + 150e3 * (stents - 1) + R() * 6e4 : type === 2 ? 420e3 + 150e3 * (stents - 1) + R() * 7e4 : 6.4e6 + R() * 2.2e6) * pf + (los > 3 ? (los - 3) * 14e3 : 0));
    const ageD = (TODAY.getTime() - t) / DAY;
    let status = 0;
    if (ageD > 10) { const y = R(); status = y < .93 + .055 * prog ? 0 : y < .975 + .02 * prog ? 2 : 1; }
    else status = R() < .45 + .045 * ageD ? 0 : R() < .8 ? 1 : 2;
    const c72 = status === 0 && R() < .6 + .32 * prog;
    let gd = 0;
    if ((type === 1 || type === 2) && !death) {
      if (R() < .985) gd |= 1; if (R() < .975) gd |= 2; if (R() < .92 + .05 * prog) gd |= 4;
      if (R() < (lvef < 40 ? .9 : .8)) gd |= 8; if (R() < (lvef < 40 ? .86 : .68)) gd |= 16;
    }
    const fuSt = due => { if (due > TODAY.getTime() - 7 * DAY) return 0; const y = R(); return y < .86 + .06 * prog ? 1 : y < .975 ? 2 : 0; };
    const fu = type === 0 || death ? null : { d30: t + 30 * DAY, s30: fuSt(t + 30 * DAY), d1y: t + 365 * DAY, s1y: fuSt(t + 365 * DAY), att: Math.floor(R() * 3) };
    const docs = DOCS[c.code];
    const op = type === 3 ? Math.floor(R() * 2) : wpick(docs.map((d, i) => [i, i === 0 ? .36 : (.64 / (docs.length - 1))]));
    let tav = null;
    if (type === 3) {
      const v = VALVES[Math.floor(R() * VALVES.length)];
      tav = { valve: v[0], kind: v[1], size: pick([23, 26, 29, 26, 26, 29, 30, 34]), ppm: R() < (v[1] === 'Self-expanding' ? .16 : .07), pvl: wpick([[0, .55], [1, .2], [2, .21], [3, .035], [4, .005]]), grad: clamp(Math.round(7.5 + 2.5 * norm()), 3, 20) };
    }
    const r = { id: recs.length, pid, c: ci, t, type, pres, age, sex: P.sex, payer, access, d2b, vessels, lvef, stents, exp: p, death, comp, shock, los, rev, status, c72, gd, fu, op, tav, hr: h, wd: new Date(t).getDay() };
    recs.push(r); P.recs.push(r.id);
    if (type === 0 && pres >= 3) { recentDx[ci].push({ pid, t }); if (recentDx[ci].length > 60) recentDx[ci].shift(); }
  }

  for (let i = 0; i < ndays; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const t0 = d.getTime(), wd = d.getDay(), m = d.getMonth(), s = ymd(t0);
    const prog = i / ndays, growth = .9 + .2 * prog;
    const eid = EID.has(s), ram = isRam(s);
    const wdF = [.16, 1.12, 1.15, 1.15, 1.08, .72, .9][wd];
    const elF = eid ? .12 : ram ? .8 : 1;
    const winter = (m === 11 || m === 0 || m === 1) ? 1.22 : (m >= 5 && m <= 7) ? .9 : 1;
    CENTRES.forEach((c, ci) => {
      const nEl = pois(c.w * 4.6 * wdF * elF * growth);
      const nUr = pois(c.w * 1.5 * growth * (wd === 0 ? .6 : 1) * (eid ? .6 : 1));
      const nSt = pois(c.w * .95 * growth * winter);
      const nTa = (wd === 0 || eid) ? 0 : pois(c.tavi / 26 * growth);
      for (let k = 0; k < nEl; k++) add(ci, t0, 'el', prog, wd);
      for (let k = 0; k < nUr; k++) add(ci, t0, 'ur', prog, wd);
      for (let k = 0; k < nSt; k++) add(ci, t0, 'st', prog, wd);
      for (let k = 0; k < nTa; k++) add(ci, t0, 'ta', prog, wd);
    });
  }
  DB.recs.sort((a, b) => a.t - b.t);
  DB.recs.forEach((r, i) => { r.id = i; });
  for (const p of DB.pats) p.recs = [];
  for (const r of DB.recs) DB.pats[r.pid].recs.push(r.id);
}

/* periods and selections used by every dashboard */
const PERIODS = [['1m', 'Last month'], ['3m', 'Last 3 months'], ['12m', 'Last 12 months'], ['ytd', 'This year']];
function period(k) {
  const L = LAST_FULL;
  if (k === '1m') return { from: mstart(L), to: mstart(L + 1), cf: mstart(L - 12), ct: mstart(L - 11), label: F.myl(L), cl: F.myl(L - 12), keys: [L] };
  if (k === '3m') return { from: mstart(L - 2), to: mstart(L + 1), cf: mstart(L - 14), ct: mstart(L - 11), label: F.m(L - 2) + '–' + F.my(L), cl: 'the same months a year earlier', keys: [L - 2, L - 1, L] };
  if (k === 'ytd') {
    const y = TODAY.getFullYear(), f = new Date(y, 0, 1).getTime();
    const keys = []; for (let q = y * 12; q <= L; q++) keys.push(q);
    return { from: f, to: TODAY.getTime(), cf: new Date(y - 1, 0, 1).getTime(), ct: new Date(y - 1, TODAY.getMonth(), TODAY.getDate()).getTime(), label: y + ' to date', cl: 'the same days of ' + (y - 1), keys };
  }
  const keys = []; for (let q = L - 11; q <= L; q++) keys.push(q);
  return { from: mstart(L - 11), to: mstart(L + 1), cf: mstart(L - 23), ct: mstart(L - 11), label: 'the 12 months to ' + F.my(L), cl: 'the 12 months before', keys };
}
function recsIn(f, from, to, extra) {
  const ci = f.centre === 'all' ? -1 : +f.centre;
  const out = [];
  for (const r of DB.recs) {
    if (r.t < from) continue;
    if (r.t >= to) break;
    if (ci >= 0 && r.c !== ci) continue;
    if (extra && !extra(r)) continue;
    out.push(r);
  }
  return out;
}
const ctxKeys = () => { const a = []; for (let q = LAST_FULL - 11; q <= LAST_FULL; q++) a.push(q); return a; };
function byMonth(recs, keys, fn) {
  const idx = new Map(keys.map((k, i) => [k, i]));
  const groups = keys.map(() => []);
  for (const r of recs) { const i = idx.get(mkey(r.t)); if (i != null) groups[i].push(r); }
  return groups.map(fn);
}
const isPCI = r => r.type === 1 || r.type === 2;
const share = (a, fn) => a.length ? a.filter(fn).length / a.length : NaN;
function kpis(a) {
  const pci = a.filter(isPCI), pp = a.filter(r => r.type === 2);
  const alive = pci.filter(r => !r.death);
  return {
    n: a.length, rev: sum(a.map(r => r.rev)), tavi: a.filter(r => r.type === 3).length,
    d2b90: share(pp, r => r.d2b <= 90), d2bMed: median(pp.map(r => r.d2b)), npp: pp.length,
    mort: share(pci, r => r.death), mortAll: share(a, r => r.death),
    rad: share(pci, r => r.access === 0), bleed: share(pci, r => r.comp & BIT.bleed),
    gdmt: share(alive, r => (r.gd & 7) === 7), c72: share(a, r => r.c72), npci: pci.length,
    los: a.length ? sum(a.map(r => r.los)) / a.length : NaN,
  };
}
/* Byar's approximation for an O/E ratio's 95% interval */
function oeCI(o, e) {
  const lo = o === 0 ? 0 : o * (1 - 1 / (9 * o) - 1.96 / (3 * Math.sqrt(o))) ** 3 / e;
  const o1 = o + 1, hi = o1 * (1 - 1 / (9 * o1) + 1.96 / (3 * Math.sqrt(o1))) ** 3 / e;
  return [lo, hi];
}
const patientById = id => DB.pats[id] || null;
function ageOf(p, t = TODAY.getTime()) { const d = new Date(t), doy = Math.floor((t - new Date(d.getFullYear(), 0, 1).getTime()) / DAY); return d.getFullYear() - p.by - (doy < p.bd ? 1 : 0); }
