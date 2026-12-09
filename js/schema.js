'use strict';
/* The two registries as data. One schema drives the quick form, the paper view, completeness and the report.
   CathPCI follows the sheet's own fields and order; TAVI follows the clinic's stages (OPD, CT, procedure, CCU/ICU, discharge, follow-up). */
const yn = (id, label, o = {}) => ({ id, label, type: 'yn', ...o });
const seg = (id, label, opts, o = {}) => ({ id, label, type: 'seg', opts, ...o });
const multi = (id, label, opts, o = {}) => ({ id, label, type: 'multi', opts, ...o });
const num = (id, label, unit, o = {}) => ({ id, label, type: 'num', unit, ...o });
const txt = (id, label, o = {}) => ({ id, label, type: 'text', ...o });
const dt = (id, label, o = {}) => ({ id, label, type: 'dt', ...o });
const dte = (id, label, o = {}) => ({ id, label, type: 'date', ...o });
const calc = (id, label, fn, o = {}) => ({ id, label, type: 'calc', fn, ...o });
const wid = (id, label, widget, o = {}) => ({ id, label, type: 'widget', widget, ...o });
const isY = k => d => d[k] === 'Yes';
const R = { req: 1 };
const TIMING = ['In place at start of procedure', 'Inserted during procedure, before PCI', 'Inserted after PCI began'];
const SEV = ['None', 'Mild', 'Moderate', 'Severe'];
const PVL = ['None', 'Trace', 'Mild', 'Moderate', 'Severe'];
const STENTS = ['Xience Sierra', 'Xience Prime', 'Resolute Onyx', 'Synergy XD', 'Orsiro', 'Firehawk', 'BioMime', 'Ultimaster', 'NC Euphora (balloon)', 'NC Emerge (balloon)', 'Sapphire II NC (balloon)', 'Pantera Pro (balloon)'];
const TAVI_VALVES = ['Evolut PRO+', 'Evolut FX', 'Hydra', 'ACURATE neo2', 'Navitor', 'SAPIEN 3 Ultra', 'Myval'];
const CITIES = [...new Set(CENTRES.flatMap(c => c.cities))].sort();
const immSTEMI = d => d.pci === 'Yes' && d.pciInd === 'Immediate PCI for STEMI';
const alive = d => d.dcStatus === 'Alive';
const dead = d => d.dcStatus === 'Deceased';
const minutes = (a, b) => { const x = parseDT(a), y = parseDT(b); return Number.isFinite(x) && Number.isFinite(y) ? Math.round((y - x) / 6e4) : NaN; };

const MEDS = [['ace', 'ACE inhibitor (any)'], ['arb', 'ARB (any)'], ['asa', 'Aspirin (any)'], ['bb', 'Beta blocker (any)'], ['statin', 'Statin (any)'], ['nonstatin', 'Non-statin lipid lowering (any)'], ['clop', 'Clopidogrel'], ['ticl', 'Ticlopidine'], ['pras', 'Prasugrel'], ['tica', 'Ticagrelor']];
const PMEDS = [['fonda', 'Fondaparinux', 'Anticoagulants'], ['lmwh', 'Low molecular weight heparin (any)', 'Anticoagulants'], ['ufh', 'Unfractionated heparin (any)', 'Anticoagulants'], ['asa', 'Aspirin (any)', 'Aspirin'], ['biv', 'Bivalirudin', 'Direct thrombin inhibitors'], ['dti', 'Direct thrombin inhibitor (other)', 'Direct thrombin inhibitors'], ['gp', 'GP IIb/IIIa (any)', 'GP IIb/IIIa inhibitors'], ['clop', 'Clopidogrel', 'Thienopyridines / P2Y12'], ['ticl', 'Ticlopidine', 'Thienopyridines / P2Y12'], ['pras', 'Prasugrel', 'Thienopyridines / P2Y12'], ['tica', 'Ticagrelor', 'Thienopyridines / P2Y12']];
const LABS_CATH = [['tnI', 'Troponin I', 'ng/mL'], ['tnT', 'Troponin T', 'ng/mL'], ['ckmb', 'CK-MB', 'ng/mL'], ['creat', 'Creatinine', 'mg/dL'], ['hb', 'Hemoglobin', 'g/dL']];
const EVENTS = [['dissect', 'Significant dissection'], ['perf', 'Perforation'], ['abrupt', 'Abrupt closure requiring treatment'], ['noreflow', 'No reflow / distal embolism'], ['ptamp', 'Tamponade'], ['stentloss', 'Loss of stent (intracoronary)'], ['hemo', 'Hemodynamic instability requiring treatment'], ['wire', 'Retained guide wire'], ['arrh', 'Arrhythmia requiring treatment'], ['contrastrx', 'Major contrast reaction'], ['arrestlab', 'Cardiac arrest in cath lab']];

const PATIENT_FIELDS = (pg) => [
  txt('name', 'Name of the patient', { req: 1, auto: 1, w: 'l' }),
  dte('dob', 'Date of birth', { req: 1, auto: 1 }),
  calc('age', 'Age', d => { const b = parseYmd(d.dob), a = parseDT(d.admit) || TODAY.getTime(); if (!Number.isFinite(b)) return ''; const y = Math.floor((a - b) / (365.25 * DAY)); return y + ' years'; }),
  seg('gender', 'Gender', ['Male', 'Female'], { req: 1, auto: 1 }),
  txt('cnic', 'CNIC', { ph: '00000-0000000-0', mask: 'cnic', auto: 1, hint: 'Gender is read from the last digit' }),
  txt('cell', 'Cell phone', { ph: '03xx-xxxxxxx', mask: 'phone', req: 1, auto: 1 }),
  void pg,
].filter(Boolean);

const CATH = {
  key: 'cathpci', short: 'CathPCI', long: 'Diagnostic cath & PCI',
  sheet: 'Diagnostic Cath & Percutaneous Coronary Intervention Registry (CathPCI)',
  stages: [
    { id: 'adm', t: 'Admission', by: 'the admission desk', who: 'Admission desk, filled from the hospital system', secs: [
      { id: 'ids', t: 'Patient and admission', page: 1, fields: [
        txt('admId', 'Admission ID', { req: 1, auto: 1 }), txt('ptId', 'Patient ID (MR no.)', { req: 1, auto: 1 }), txt('cathId', 'Cath ID', { auto: 1 }),
        dt('arrival', 'Arrival date/time', { req: 1, auto: 1 }), dt('admit', 'Admission date/time', { req: 1, auto: 1 }),
      ] },
      { id: 'pt', t: 'Patient details', page: 1, fields: [
        ...PATIENT_FIELDS(1),
        seg('lang', 'Language', ['Urdu', 'Pashto', 'Punjabi', 'Sindhi', 'Saraiki', 'Balochi', 'Hindko', 'English', 'Other'], { auto: 1 }),
        txt('city', 'City', { list: 'cities', auto: 1 }), txt('town', 'Town'), txt('landline', 'Landline', { ph: '091-0000000' }),
      ] },
      { id: 'src', t: 'Admit source and payment', page: 1, fields: [
        seg('admFor', 'Admit source', ['Coronary angiography', 'Angiography ± PCI', 'Primary PCI', 'Staged PCI', 'Other'], { req: 1 }),
        seg('payer', 'Payment', ['Private health insurance', 'Corporate', 'Private', 'Welfare'], { req: 1, auto: 1 }),
        yn('xfer', 'Transferred from another facility', { req: 1 }),
        txt('xferFac', 'Name of the facility', { show: isY('xfer'), ifp: 'If transferred', w: 'l' }),
        dt('xferArr', 'Arrival at outside facility', { show: isY('xfer'), ifp: 'If transferred' }),
        dt('xferOut', 'Transfer from outside facility', { show: isY('xfer'), ifp: 'If transferred' }),
      ] },
    ] },
    { id: 'hx', t: 'History', by: 'the ward', who: 'Ward doctor or registry officer, before the lab', secs: [
      { id: 'body', t: 'Height, weight and tobacco', page: 2, fields: [
        num('ht', 'Height', 'cm', { req: 1, min: 100, max: 220 }), num('wt', 'Weight', 'kg', { req: 1, min: 25, max: 250 }),
        calc('bmi', 'BMI', d => { const h = +d.ht / 100, w = +d.wt; if (!(h > 0 && w > 0)) return ''; const b = w / h / h; return b.toFixed(1) + (b < 18.5 ? ' · underweight' : b < 23 ? ' · normal for South Asians' : b < 27.5 ? ' · overweight' : ' · obese'); }),
        seg('tob', 'Tobacco use', ['Never', 'Former', 'Current – every day', 'Current – some days', 'Current – frequency unknown'], { req: 1 }),
        multi('tobType', 'Tobacco type', ['Cigarettes', 'Cigars', 'Pipe', 'Smokeless', 'Naswar / snuff'], { show: d => /Current/.test(d.tob || ''), ifp: 'If any current' }),
        seg('tobAmt', 'Amount', ['Light (<10 a day)', 'Heavy (≥10 a day)'], { show: d => d.tob === 'Current – every day' && (d.tobType || []).includes('Cigarettes'), ifp: 'If every day and cigarettes' }),
      ] },
      { id: 'rf', t: 'Risk factors', page: 2, two: 1, allNo: 1, fields: [
        yn('dyslip', 'Dyslipidemia', R), yn('htn', 'Hypertension', R), yn('dialysis', 'Currently on dialysis', R), yn('af', 'A-fib or flutter (past two weeks)', R),
        yn('cld', 'Chronic lung disease', R), yn('liver', 'Chronic liver disease', R), yn('priorHF', 'Prior heart failure', R), yn('pad', 'Peripheral arterial disease', R),
        yn('priorValve', 'Prior valve surgery', R), yn('priorCAD', 'Prior known CAD', R),
        yn('dm', 'Diabetes mellitus', R), seg('dmTx', 'Diabetes therapy', ['None', 'Diet', 'Oral', 'Insulin', 'Other'], { show: isY('dm'), ifp: 'If Yes', req: 1 }),
        yn('famHx', 'Family history of CAD', R), yn('cvd', 'Cerebrovascular disease', R),
        yn('priorPCI', 'Prior PCI', R), dte('priorPCIDate', 'Most recent PCI date', { show: isY('priorPCI'), ifp: 'If Yes' }),
        yn('priorCABG', 'Prior CABG', R), dte('priorCABGDate', 'Most recent CABG date', { show: isY('priorCABG'), ifp: 'If Yes' }),
        yn('priorMI', 'Prior MI', R), dte('priorMIDate', 'Most recent MI date', { show: isY('priorMI'), ifp: 'If Yes' }),
      ] },
      { id: 'pres', t: 'Presentation for this cath-lab visit', page: 2, fields: [
        seg('cadp', 'CAD presentation', ['No symptoms, no angina', 'Symptoms unlikely ischemic', 'Stable angina', 'Unstable angina', 'Non-STEMI', 'STEMI'], { req: 1, big: 1 }),
        dt('onset', 'Symptom onset', { show: d => d.cadp === 'STEMI' || d.cadp === 'Non-STEMI', ifp: 'If STEMI or Non-STEMI', req: 1, flags: ['Time estimated', 'Time not available'] }),
        yn('lytics', 'Thrombolytics', { show: d => d.cadp === 'STEMI', ifp: 'If STEMI', req: 1 }),
        dt('lyticsAt', 'Thrombolytics start', { show: d => d.cadp === 'STEMI' && d.lytics === 'Yes', ifp: 'If Yes' }),
        seg('ccs', 'Anginal classification within 2 weeks', ['No symptoms', 'CCS I', 'CCS II', 'CCS III', 'CCS IV'], { req: 1 }),
        yn('hf2w', 'Heart failure within 2 weeks', R),
        seg('nyha', 'NYHA class within 2 weeks', ['Class I', 'Class II', 'Class III', 'Class IV'], { show: isY('hf2w'), ifp: 'If Yes', req: 1 }),
        yn('shock24', 'Cardiogenic shock within 24 hours', R), yn('arrest24', 'Cardiac arrest within 24 hours', R),
        yn('cmp', 'Cardiomyopathy or LV systolic dysfunction', R),
        yn('preop', 'Evaluation before a non-coronary procedure', R),
        seg('preopType', 'Non-coronary procedure type', ['Valve', 'Structural', 'EP', 'Other'], { show: isY('preop'), ifp: 'If Yes' }),
      ] },
      { id: 'stress', t: 'Stress or imaging studies', page: 2, fields: [
        yn('stress', 'Stress or imaging studies performed', R),
        wid('stressT', 'Tests performed', 'stress', { show: isY('stress') }),
        yn('cac', 'Coronary calcium score done'),
        num('cacScore', 'Calcium score', 'AU', { show: isY('cac'), ifp: 'If Yes' }),
      ] },
      { id: 'mhome', t: 'Home medicines', page: 6, fields: [wid('medsHome', 'Home medicines', 'meds', { col: 'h', req: 1 })] },
    ] },
    { id: 'lab', t: 'Cath lab', by: 'the operator', who: 'Operator, in the lab', secs: [
      { id: 'proc', t: 'Procedure', page: 3, fields: [
        dt('procStart', 'Procedure start', { req: 1, now: 1 }),
        num('fluoro', 'Fluoro time', 'min', { min: 0, max: 300, quick: [5, 10, 15, 20, 30] }), num('dose', 'or dose', 'mGy', { min: 0, max: 20000 }),
        num('contrast', 'Contrast volume', 'mL', { req: 1, min: 0, max: 1000, quick: [50, 80, 100, 150, 200] }),
        yn('dxcath', 'Diagnostic cath', R), yn('pci', 'PCI', R), yn('otherProc', 'Other procedure (with Dx cath or PCI)', R),
        seg('access', 'Arterial access site', ['Femoral', 'Brachial', 'Radial', 'Other'], { req: 1 }),
      ] },
      { id: 'mvs', t: 'Mechanical support and stability', page: 3, allNo: 1, fields: [
        yn('iabp', 'IABP', R), seg('iabpT', 'IABP timing', TIMING, { show: isY('iabp'), ifp: 'If Yes' }),
        yn('mvsO', 'Other mechanical ventricular support', R), seg('mvsT', 'Timing', TIMING, { show: isY('mvsO'), ifp: 'If Yes' }),
        yn('vent', 'Ventilator support', R), yn('shockStart', 'Cardiogenic shock at start of procedure', R),
      ] },
      { id: 'dx', t: 'Diagnostic catheterization', page: 3, show: isY('dxcath'), fields: [
        txt('op1', 'Operator', { req: 1, list: 'docs', def: () => S.user && S.user.doc ? S.user.name : '' }), txt('op2', '2nd operator', { list: 'docs' }),
        yn('dca', 'Diagnostic coronary angiography', R), yn('lhc', 'Left heart cath', R),
        seg('dxStatus', 'Diagnostic cath status', ['Elective', 'Urgent', 'Emergency', 'Salvage'], { req: 1 }),
        seg('rx', 'Treatment recommendation', ['None', 'Medical therapy and/or counselling', 'PCI without planned CABG', 'CABG without planned PCI', 'CABG (planned hybrid CABG/PCI)', 'Other cardiac therapy without CABG or PCI'], { req: 1 }),
      ] },
      { id: 'anat', t: 'Coronary anatomy', page: 3, show: isY('dxcath'), fields: [
        seg('dom', 'Dominance', ['Left', 'Right', 'Co-dominant'], { req: 1 }),
        num('lvef', 'LVEF', '%', { req: 1, min: 5, max: 85, quick: [25, 35, 45, 55, 60] }),
        wid('sten', 'Stenosis by territory', 'sten', { req: 1 }),
        seg('nves', 'Number of diseased vessels', ['None', 'Single', 'Double', 'Triple'], { req: 1, autoNves: 1 }),
      ] },
      { id: 'pci1', t: 'PCI', page: 3, show: isY('pci'), fields: [
        txt('pciOp', 'PCI operator', { req: 1, list: 'docs', def: d => d.op1 || (S.user && S.user.doc ? S.user.name : '') }),
        txt('pciReg', 'Operator PMDC no.', { def: () => S.user && S.user.doc ? S.user.pmdc : '' }),
        seg('pciStatus', 'PCI status', ['Elective', 'Urgent', 'Emergency', 'Salvage'], { req: 1, def: d => d.dxStatus || '' }),
        num('prePciLvef', 'Pre-PCI LVEF', '%', { min: 5, max: 85, def: d => d.lvef || '' }),
        yn('shockPci', 'Cardiogenic shock at start of PCI', { req: 1, def: d => d.shockStart || '' }),
      ] },
      { id: 'pci2', t: 'PCI indication and timing', page: 4, show: isY('pci'), fields: [
        seg('pciInd', 'PCI indication', ['Immediate PCI for STEMI', 'PCI for STEMI (unstable, >12 h from onset)', 'PCI for STEMI (stable, >12 h from onset)', 'PCI for STEMI (stable after successful full-dose lytics)', 'Rescue PCI for STEMI (after failed full-dose lytics)', 'PCI for high-risk Non-STEMI or unstable angina', 'Staged PCI', 'Other'], { req: 1 }),
        seg('stemiNoted', 'STEMI or STEMI equivalent first noted', ['First ECG', 'Subsequent ECG'], { show: immSTEMI, ifp: 'If immediate PCI for STEMI', req: 1 }),
        dt('subEcg', 'Subsequent ECG with STEMI', { show: d => immSTEMI(d) && d.stemiNoted === 'Subsequent ECG', ifp: 'If subsequent ECG' }),
        dt('device', 'First device activation', { show: immSTEMI, ifp: 'If immediate PCI for STEMI', req: 1, now: 1 }),
        calc('d2b', 'Door-to-device time', d => { const m = minutes(d.arrival || d.admit, d.device); return Number.isFinite(m) && m >= 0 ? m : ''; }, { show: immSTEMI, d2b: 1 }),
        yn('xferPci', 'Transferred in for immediate PCI', { show: immSTEMI, ifp: 'If immediate PCI for STEMI', req: 1 }),
        dt('edRef', 'ED presentation at referring facility', { show: d => immSTEMI(d) && d.xferPci === 'Yes', ifp: 'If Yes' }),
        seg('delay', 'Non-system reason for delay in PCI', ['Difficult vascular access', 'Cardiac arrest and/or intubation before PCI', 'Patient delayed consent', 'Difficulty crossing the culprit lesion', 'Other', 'None'], { show: immSTEMI, ifp: 'If immediate PCI for STEMI', req: 1 }),
      ] },
      { id: 'les', t: 'Lesions and devices', page: 5, show: isY('pci'), fields: [wid('lesions', 'Lesions', 'lesions', { req: 1 }), wid('devices', 'Devices used', 'devices')] },
      { id: 'pmeds', t: 'Procedure medicines', note: 'Given within 24 hours before and during PCI', page: 4, show: isY('pci'), fields: [wid('medsProc', 'Procedure medicines', 'pmeds', { req: 1 })] },
      { id: 'ipe', t: 'Intraprocedure events', page: 6, two: 1, allNo: 'No events', outcome: 1, fields: EVENTS.map(([k, l]) => yn('ev_' + k, l, R)) },
    ] },
    { id: 'ward', t: 'Ward and labs', by: 'the ward team', who: 'Ward doctor or registry officer', secs: [
      { id: 'labs', t: 'Labs', page: 6, lis: 1, fields: [wid('labs', 'Labs', 'labs', { rows: LABS_CATH, cols: [['pre', 'Pre-procedure'], ['post', 'Post-procedure']], req: ['creat_pre', 'hb_pre'] })] },
      { id: 'ihe', t: 'In-hospital events', page: 7, two: 1, allNo: 'All others No', outcome: 1, fields: [
        yn('anyComp', 'Any complications', { req: 1, w: 'l' }),
        ...[['eMI', 'Myocardial infarction (positive biomarkers)'], ['eShock', 'Cardiogenic shock'], ['eHF', 'Heart failure'], ['eStroke', 'CVA / stroke'], ['eTamp', 'Tamponade'], ['eDial', 'New requirement for dialysis'], ['eVasc', 'Other vascular complication requiring treatment'], ['eST', 'Stent thrombosis']].map(([k, l]) => yn(k, l, { show: isY('anyComp'), ifp: 'If Yes', req: 1 })),
        yn('eHemStroke', 'Hemorrhagic stroke', { show: d => d.anyComp === 'Yes' && d.eStroke === 'Yes', ifp: 'If stroke' }),
        yn('bleed72', 'Bleeding event within 72 hours', { show: isY('anyComp'), ifp: 'If Yes', req: 1 }),
        ...[['bAccess', 'Bleeding at access site'], ['bGI', 'GI bleed'], ['bGU', 'GU bleed'], ['bRetro', 'Retroperitoneal bleeding'], ['bHema', 'Hematoma at access site'], ['bOther', 'Other bleed']].map(([k, l]) => yn(k, l, { show: d => d.anyComp === 'Yes' && d.bleed72 === 'Yes', ifp: 'If bleeding' })),
        seg('bHemaSize', 'Hematoma size', ['<3 cm', '3–5 cm', '>5–10 cm', '>10 cm'], { show: d => d.anyComp === 'Yes' && d.bHema === 'Yes', ifp: 'If hematoma' }),
        yn('transf', 'RBC / whole blood transfusion', { show: isY('anyComp'), ifp: 'If Yes' }),
        num('hbPreTx', 'Hgb before transfusion', 'g/dL', { show: d => d.anyComp === 'Yes' && d.transf === 'Yes', ifp: 'If transfused' }),
      ] },
    ] },
    { id: 'dc', t: 'Discharge', by: 'the ward doctor or registry officer', who: 'Ward doctor or registry officer', secs: [
      { id: 'cabg', t: 'CABG and other surgery', page: 7, fields: [
        yn('cabg', 'CABG', R),
        seg('cabgStatus', 'CABG status', ['Elective', 'Urgent', 'Emergency', 'Salvage'], { show: isY('cabg'), ifp: 'If Yes' }),
        seg('cabgInd', 'CABG indication', ['PCI complication', 'PCI failure without clinical deterioration', 'Treatment of CAD without PCI immediately before CABG', 'PCI/CABG hybrid procedure'], { show: isY('cabg'), ifp: 'If Yes' }),
        seg('cabgLoc', 'Location', ['At your facility', 'Transferred to other facility'], { show: isY('cabg'), ifp: 'If Yes' }),
        dt('cabgAt', 'CABG date/time', { show: d => d.cabg === 'Yes' && d.cabgLoc === 'At your facility', ifp: 'If at your facility' }),
        yn('otherSurg', 'Other major surgery', R),
      ] },
      { id: 'dcs', t: 'Discharge', page: 7, fields: [
        dt('dcAt', 'Discharge date/time', { req: 1, now: 1 }),
        calc('los', 'Length of stay', d => { const a = parseDT(d.admit), b = parseDT(d.dcAt); if (!Number.isFinite(a) || !Number.isFinite(b)) return ''; const n = Math.max(0, Math.round((new Date(b).setHours(0, 0, 0, 0) - new Date(a).setHours(0, 0, 0, 0)) / DAY)); return n + (n === 1 ? ' day' : ' days'); }),
        num('dcLvef', 'LVEF at discharge', '%', { min: 5, max: 85 }),
        seg('dcStatus', 'Discharge status', ['Alive', 'Deceased'], R),
        seg('dcLoc', 'Discharge location', ['Home', 'Extended care / TCU / rehab', 'Other acute care hospital', 'Nursing home', 'Hospice', 'Left against medical advice', 'Other'], { show: alive, ifp: 'If alive', req: 1 }),
        seg('rehab', 'Cardiac rehabilitation referral', ['No', 'Yes', 'Ineligible'], { show: alive, ifp: 'If alive', req: 1 }),
        yn('deathLab', 'Death in lab', { show: dead, ifp: 'If deceased', req: 1 }),
        seg('deathCause', 'Primary cause of death', ['Cardiac', 'Neurologic', 'Renal', 'Vascular', 'Infection', 'Valvular', 'Pulmonary', 'Unknown', 'Other'], { show: dead, ifp: 'If deceased', req: 1 }),
        seg('hospStatus', 'Hospital status', ['Outpatient', 'Outpatient converted to inpatient', 'Inpatient'], R),
      ] },
      { id: 'mdc', t: 'Discharge medicines', page: 6, paper: 0, show: alive, fields: [wid('medsDc', 'Discharge medicines', 'meds', { col: 'd', req: 1 })] },
    ] },
  ],
};

const LESION = [
  txt('segs', 'Segment(s)', { req: 1, terrChips: 1 }),
  seg('culprit', 'Culprit lesion', ['No', 'Yes', 'Unknown'], { show: (c, d) => ['STEMI', 'Non-STEMI', 'Unstable angina'].includes(d.cadp), ifp: 'If STEMI, Non-STEMI or unstable angina' }),
  num('sten', 'Stenosis immediately before treatment', '%', { req: 1, min: 0, max: 100, quick: [70, 80, 90, 95, 99, 100] }),
  yn('cto', 'Chronic total occlusion', { show: c => +c.sten === 100, ifp: 'If 100%' }),
  yn('ivus', 'IVUS', { show: c => +c.sten >= 40 && +c.sten <= 70, ifp: 'If 40–70%' }),
  yn('ffr', 'FFR', { show: c => +c.sten >= 40 && +c.sten <= 70, ifp: 'If 40–70%' }),
  num('ffrv', 'FFR ratio', '', { show: c => c.ffr === 'Yes', ifp: 'If FFR' }),
  seg('timiPre', 'TIMI flow before', ['0', '1', '2', '3'], { req: 1 }),
  yn('prev', 'Previously treated lesion', { req: 1 }),
  dte('prevDate', 'Date', { show: c => c.prev === 'Yes', ifp: 'If Yes' }),
  yn('prevStent', 'Treated with stent', { show: c => c.prev === 'Yes', ifp: 'If Yes' }),
  yn('isr', 'In-stent restenosis', { show: c => c.prevStent === 'Yes', ifp: 'If stent' }),
  yn('ist', 'In-stent thrombosis', { show: c => c.prevStent === 'Yes', ifp: 'If stent' }),
  seg('stype', 'Stent type', ['DES', 'Non-DES', 'Type unknown', 'Bioabsorbable'], { show: c => c.prevStent === 'Yes', ifp: 'If stent' }),
  seg('graft', 'Lesion in graft', ['Not in graft', 'Vein', 'LIMA', 'Other artery'], { show: (c, d) => d.priorCABG === 'Yes', ifp: 'Prior CABG' }),
  seg('gloc', 'Location in graft', ['Aortic', 'Body', 'Distal'], { show: c => c.graft && c.graft !== 'Not in graft', ifp: 'If in graft' }),
  seg('cx', 'Lesion complexity', ['Non-high/non-C', 'High/C'], { req: 1 }),
  num('len', 'Lesion length', 'mm', { min: 1, max: 100, quick: [10, 15, 20, 30, 40] }),
  yn('thromb', 'Thrombus present', R), yn('bif', 'Bifurcation lesion', R), yn('gw', 'Guidewire across lesion', R),
  num('post', 'Stenosis after intervention', '%', { show: c => c.gw === 'Yes', ifp: 'If Yes', min: 0, max: 100, quick: [0, 10, 20, 30], req: 1 }),
  seg('timiPost', 'TIMI flow after', ['0', '1', '2', '3'], { show: c => c.gw === 'Yes', ifp: 'If Yes', req: 1 }),
  yn('dev', 'Device(s) deployed', { show: c => c.gw === 'Yes', ifp: 'If Yes', req: 1 }),
];

const TAVI = {
  key: 'tavi', short: 'TAVI', long: 'Transcatheter aortic valve implantation',
  sheet: 'Transcatheter Aortic Valve Implantation Registry (TAVI)',
  stages: [
    { id: 'opd', t: 'OPD visit', by: 'the structural clinic', who: 'Clinic doctor at the first visit: history, echo and labs', secs: [
      { id: 't_pt', t: 'Patient', page: 1, fields: [txt('ptId', 'MR no.', { req: 1, auto: 1 }), ...PATIENT_FIELDS(1), txt('city', 'City', { list: 'cities', auto: 1 }), seg('payer', 'Payment', ['Private health insurance', 'Corporate', 'Private', 'Welfare'], { req: 1, auto: 1 }), seg('refFrom', 'Referred from', ['Own OPD', 'Another hospital', 'Private cardiologist', 'Other'])] },
      { id: 't_hx', t: 'History', page: 1, two: 1, allNo: 1, fields: [
        yn('ckd', 'Chronic kidney disease', R), seg('ckdStage', 'CKD stage', ['Stage 3', 'Stage 4', 'Stage 5', 'On dialysis'], { show: isY('ckd'), ifp: 'If Yes' }),
        yn('htn', 'Hypertension', R), yn('dm', 'Diabetes mellitus', R), seg('dmTx', 'Diabetes therapy', ['Diet', 'Oral', 'Insulin'], { show: isY('dm'), ifp: 'If Yes' }),
        yn('ihd', 'Ischemic heart disease', R), yn('priorPCI', 'Prior PCI', R), yn('priorCABG', 'Prior CABG', R), yn('priorStroke', 'Prior stroke or TIA', R),
        yn('copd', 'COPD', R), yn('pad', 'Peripheral arterial disease', R), yn('af', 'Atrial fibrillation', R), yn('ppmPrior', 'Pacemaker already implanted', R),
      ] },
      { id: 't_sym', t: 'Symptoms and risk', page: 1, fields: [
        seg('nyha', 'NYHA class', ['I', 'II', 'III', 'IV'], R), multi('sym', 'Symptoms', ['Breathlessness', 'Angina', 'Syncope', 'Heart-failure admission']),
        seg('cfs', 'Clinical frailty scale', ['1', '2', '3', '4', '5', '6', '7', '8', '9']), num('sts', 'STS-PROM', '%', { min: 0, max: 60 }), num('euro', 'EuroSCORE II', '%', { min: 0, max: 80 }),
      ] },
      { id: 't_echo', t: 'Echo and ECG', page: 1, fields: [
        seg('asSev', 'Aortic stenosis', ['Severe, high gradient', 'Severe, low flow low gradient', 'Moderate'], R),
        seg('ar', 'Aortic regurgitation', SEV, R), seg('mr', 'Mitral regurgitation', SEV, R), seg('ms', 'Mitral stenosis', SEV),
        yn('lvh', 'LV hypertrophy', R), num('lvef', 'LVEF', '%', { req: 1, min: 5, max: 85, quick: [30, 40, 50, 60] }),
        num('vmax', 'Peak velocity', 'm/s', { min: 1, max: 8 }), num('mg', 'Mean gradient', 'mmHg', { req: 1, min: 0, max: 150 }), num('ava', 'Valve area', 'cm²', { min: .2, max: 3 }), num('pasp', 'PA systolic pressure', 'mmHg'),
        seg('rhythm', 'Rhythm', ['Sinus', 'Atrial fibrillation', 'Paced'], R), seg('cond', 'Conduction', ['Normal', 'RBBB', 'LBBB', '1st-degree AV block', 'Other'], R),
      ] },
      { id: 't_labs', t: 'Labs', page: 1, lis: 1, fields: [wid('labsB', 'Baseline labs', 'labs', { rows: [['hb', 'Hemoglobin', 'g/dL'], ['creat', 'Creatinine', 'mg/dL'], ['alb', 'Albumin', 'g/dL'], ['bnp', 'NT-proBNP', 'pg/mL'], ['plt', 'Platelets', '×10⁹/L'], ['a1c', 'HbA1c', '%']], cols: [['b', 'Result']], req: ['hb_b', 'creat_b'], egfr: 'creat_b' })] },
    ] },
    { id: 'ct', t: 'CT scan', by: 'the structural team', who: 'Structural team after the CT', secs: [
      { id: 't_ct', t: 'Aortic annulus and root', page: 2, fields: [
        num('annP', 'Annulus perimeter', 'mm', { req: 1, min: 50, max: 110 }), num('annA', 'Annulus area', 'mm²', { req: 1, min: 200, max: 900 }),
        calc('pdia', 'Perimeter-derived diameter', d => +d.annP > 0 ? (d.annP / Math.PI).toFixed(1) + ' mm' : ''), calc('adia', 'Area-derived diameter', d => +d.annA > 0 ? (2 * Math.sqrt(d.annA / Math.PI)).toFixed(1) + ' mm' : ''),
        num('dmin', 'Minimum diameter', 'mm'), num('dmax', 'Maximum diameter', 'mm'), num('lvot', 'LVOT perimeter', 'mm'),
        num('sov', 'Sinus of Valsalva diameter', 'mm'), num('stj', 'STJ diameter', 'mm'),
        num('hLM', 'Left main height', 'mm', { req: 1, warnBelow: [10, 'Low coronary height: plan coronary protection'] }), num('hRCA', 'RCA height', 'mm', { req: 1, warnBelow: [10, 'Low coronary height: plan coronary protection'] }),
        seg('morph', 'Valve morphology', ['Tricuspid', 'Bicuspid type 0', 'Bicuspid type 1', 'Bicuspid type 2'], R),
        num('avc', 'Aortic valve calcium score', 'AU'), seg('lvotCa', 'LVOT calcium', SEV),
      ] },
      { id: 't_acc', t: 'Access route', page: 2, fields: [
        num('ilR', 'Right iliofemoral minimum diameter', 'mm', { req: 1 }), num('ilL', 'Left iliofemoral minimum diameter', 'mm', { req: 1 }),
        seg('acCa', 'Calcification', SEV), seg('tort', 'Tortuosity', SEV),
        seg('acPlan', 'Planned access', ['Transfemoral right', 'Transfemoral left', 'Subclavian', 'Transcarotid', 'Other'], R),
      ] },
      { id: 't_team', t: 'Heart team decision', page: 2, fields: [
        dte('teamDate', 'Heart team date', R), seg('teamDec', 'Decision', ['TAVI', 'Surgical AVR', 'Medical therapy', 'Balloon valvuloplasty first'], R),
        txt('valvePlan', 'Planned valve', { list: 'valves', show: d => d.teamDec === 'TAVI' }), seg('sizePlan', 'Planned size', ['20', '23', '25', '26', '27', '29', '30', '34'], { show: d => d.teamDec === 'TAVI', unit: 'mm' }),
      ] },
    ] },
    { id: 'proc', t: 'Procedure', by: 'the operator', who: 'Operator, in the lab', secs: [
      { id: 't_key', t: 'Procedure', page: 3, fields: [
        dt('tStart', 'Procedure start', { req: 1, now: 1 }),
        txt('tOp1', 'Operator', { req: 1, list: 'docs', def: () => S.user && S.user.doc ? S.user.name : '' }), txt('tOp2', '2nd operator', { list: 'docs' }),
        seg('anes', 'Anesthesia', ['Conscious sedation', 'General anesthesia', 'Local only'], R),
        seg('pAccess', 'Primary access', ['Transfemoral right', 'Transfemoral left', 'Subclavian', 'Transcarotid', 'Transapical', 'Other'], { req: 1, def: d => d.acPlan || '' }),
        yn('usg', 'Ultrasound-guided puncture', R),
        txt('valve', 'Valve', { req: 1, list: 'valves', def: d => d.valvePlan || '' }),
        seg('vSize', 'Valve size (mm)', ['20', '23', '25', '26', '27', '29', '30', '34'], { req: 1, def: d => d.sizePlan || '' }),
        calc('vType', 'Valve type', d => { const v = (d.valve || '').toLowerCase(); return !v ? '' : /sapien|myval/.test(v) ? 'Balloon-expandable' : 'Self-expanding'; }),
        seg('result', 'Result', ['Successful', 'Successful with complication', 'Aborted', 'Converted to surgery'], R),
      ] },
      { id: 't_tech', t: 'Procedural details', page: 3, fields: [
        seg('sheath', 'Delivery sheath', ['14F', '16F', '18F', 'Other']), seg('preclose', 'Pre-closure', ['ProGlide ×2', 'ProGlide ×1', 'MANTA', 'Surgical cut-down', 'None']),
        seg('sec', 'Secondary access', ['Left radial', 'Right radial', 'Contralateral femoral', 'Other']),
        seg('pace', 'Temporary pacing', ['Transvenous, femoral vein', 'Transvenous, jugular', 'LV wire pacing', 'None']),
        yn('bav', 'Pre-dilatation (BAV)'), num('bavSize', 'Balloon size', 'mm', { show: isY('bav'), ifp: 'If Yes', quick: [18, 20, 22, 23, 25] }),
        yn('rapid', 'Rapid pacing during deployment'), yn('postdil', 'Post-dilatation'), num('postSize', 'Balloon size', 'mm', { show: isY('postdil'), ifp: 'If Yes' }),
        num('depth', 'Implant depth below annulus', 'mm', { quick: [2, 3, 4, 5, 6] }), yn('act', 'ACT kept at 300 s or more'),
        num('tContrast', 'Contrast', 'mL', { quick: [80, 100, 120, 150] }), num('tFluoro', 'Fluoro time', 'min'),
        seg('pvl', 'Final aortic regurgitation / paravalvular leak', PVL, R), num('invGrad', 'Invasive mean gradient', 'mmHg', { req: 1 }),
        yn('corObs', 'Coronary obstruction', R), yn('closeOk', 'Access closure successful', R), yn('dsa', 'Angiography confirmed hemostasis'),
      ] },
      { id: 't_comp', t: 'Complications in the lab', page: 3, outcome: 1, fields: [
        yn('tCompAny', 'Any complication in the lab', R),
        multi('tComp', 'Which', ['Annular rupture', 'Coronary obstruction', 'Valve embolization', 'Second valve needed', 'Conversion to surgery', 'Tamponade', 'Major vascular complication', 'Stroke', 'Death in lab'], { show: isY('tCompAny'), ifp: 'If Yes', req: 1 }),
      ] },
    ] },
    { id: 'icu', t: 'CCU / ICU', by: 'the CCU team', who: 'CCU team after the procedure', secs: [
      { id: 't_icu', t: 'CCU / ICU stay', page: 4, outcome: 1, fields: [
        num('icuH', 'Time in CCU / ICU', 'hours', { req: 1, quick: [12, 24, 48, 72] }), yn('inotropes', 'Inotropes', R), yn('ventil', 'Ventilation after the lab', R),
        num('ventH', 'Ventilation', 'hours', { show: isY('ventil'), ifp: 'If Yes' }),
        seg('aki', 'Acute kidney injury (KDIGO)', ['None', 'Stage 1', 'Stage 2', 'Stage 3'], R), yn('tStroke', 'Stroke', R),
        seg('bleedV', 'Bleeding (VARC-3)', ['None', 'Type 1', 'Type 2', 'Type 3', 'Type 4'], R), seg('vascV', 'Vascular complication', ['None', 'Minor', 'Major'], R), yn('newAF', 'New atrial fibrillation', R),
      ] },
      { id: 't_pace', t: 'Conduction and pacing (TPM / PPM)', page: 4, outcome: 1, fields: [
        num('tpmDay', 'Temporary pacing wire removed on day', '', { quick: [0, 1, 2, 3] }), yn('lbbb', 'New LBBB', R), yn('avb', 'High-degree AV block', R),
        yn('ppm', 'Permanent pacemaker implanted', R), dte('ppmDate', 'Pacemaker date', { show: isY('ppm'), ifp: 'If Yes' }),
        seg('ppmInd', 'Pacemaker indication', ['Complete heart block', 'High-degree AV block', 'New LBBB with long PR', 'Other'], { show: isY('ppm'), ifp: 'If Yes' }),
      ] },
      { id: 't_post', t: 'Post-procedure labs', page: 4, lis: 1, fields: [wid('labsP', 'Post-procedure labs', 'labs', { rows: [['hb', 'Hemoglobin', 'g/dL'], ['creat', 'Creatinine', 'mg/dL'], ['trop', 'Troponin (peak)', 'ng/mL']], cols: [['p', 'Result']], req: ['hb_p', 'creat_p'] })] },
    ] },
    { id: 'tdc', t: 'Discharge', by: 'the ward doctor', who: 'Ward doctor or registry officer', secs: [
      { id: 't_dc', t: 'Discharge', page: 5, fields: [
        dt('dcAt', 'Discharge date/time', { req: 1, now: 1 }),
        calc('los', 'Length of stay', d => { const a = parseDT(d.tStart), b = parseDT(d.dcAt); if (!Number.isFinite(a) || !Number.isFinite(b)) return ''; const n = Math.max(0, Math.round((new Date(b).setHours(0, 0, 0, 0) - new Date(a).setHours(0, 0, 0, 0)) / DAY)); return n + ' days after the procedure'; }),
        seg('dcStatus', 'Discharge status', ['Alive', 'Deceased'], R),
        seg('deathCause', 'Cause of death', ['Cardiac', 'Neurologic', 'Vascular', 'Bleeding', 'Infection', 'Other'], { show: dead, ifp: 'If deceased', req: 1 }),
        seg('dcLoc', 'Discharged to', ['Home', 'Rehabilitation', 'Other hospital', 'Other'], { show: alive, ifp: 'If alive', req: 1 }),
        num('dcPeak', 'Peak gradient', 'mmHg', { show: alive }), num('dcMean', 'Mean gradient', 'mmHg', { show: alive, req: 1 }),
        seg('dcPvl', 'Paravalvular leak', PVL, { show: alive, req: 1 }), num('dcLvef', 'LVEF', '%', { show: alive }),
        seg('antithr', 'Antithrombotic at discharge', ['Aspirin alone', 'Aspirin + clopidogrel', 'Oral anticoagulant', 'Oral anticoagulant + one antiplatelet'], { show: alive, req: 1 }),
      ] },
    ] },
    { id: 'tfu', t: 'Follow-up', by: 'the registry officer', who: 'Clinic or phone, at 30 days and 1 year', secs: ['30-day', '1-year'].map((w, i) => {
      const p = i ? 'f1y_' : 'f30_';
      return { id: 't_' + p, t: w + ' visit', page: 6, fields: [
        dte(p + 'date', 'Visit date'), seg(p + 'stat', 'Status', ['Alive', 'Died'], R), seg(p + 'mode', 'Contact', ['Clinic', 'Phone']),
        seg(p + 'nyha', 'NYHA class', ['I', 'II', 'III', 'IV'], { show: d => d[p + 'stat'] === 'Alive' }), yn(p + 'hosp', 'Readmitted since last contact'), yn(p + 'stroke', 'Stroke'), yn(p + 'ppm', 'New pacemaker'),
        num(p + 'grad', 'Mean gradient', 'mmHg'), seg(p + 'pvl', 'Paravalvular leak', PVL), num(p + 'kccq', 'KCCQ-12 score', '', { min: 0, max: 100 }),
      ] };
    }) },
  ],
};
const REGS = { cathpci: CATH, tavi: TAVI };

/* templates fill process fields only; outcomes always need an explicit answer */
const TEMPLATES = {
  cathpci: {
    'Primary PCI (STEMI)': { admFor: 'Primary PCI', cadp: 'STEMI', lytics: 'No', ccs: 'CCS IV', hf2w: 'No', shock24: 'No', arrest24: 'No', cmp: 'No', preop: 'No', stress: 'No', cac: 'No', dxcath: 'Yes', pci: 'Yes', otherProc: 'No', access: 'Radial', iabp: 'No', mvsO: 'No', vent: 'No', shockStart: 'No', dca: 'Yes', lhc: 'No', dxStatus: 'Emergency', rx: 'PCI without planned CABG', pciStatus: 'Emergency', shockPci: 'No', pciInd: 'Immediate PCI for STEMI', stemiNoted: 'First ECG', xferPci: 'No', delay: 'None', mp_fonda: 'No', mp_lmwh: 'No', mp_ufh: 'Yes', mp_asa: 'Yes', mp_biv: 'No', mp_dti: 'No', mp_gp: 'No', mp_clop: 'No', mp_ticl: 'No', mp_pras: 'No', mp_tica: 'Yes', hospStatus: 'Inpatient' },
    'Elective PCI': { admFor: 'Angiography ± PCI', cadp: 'Stable angina', ccs: 'CCS II', hf2w: 'No', shock24: 'No', arrest24: 'No', cmp: 'No', preop: 'No', dxcath: 'Yes', pci: 'Yes', otherProc: 'No', access: 'Radial', iabp: 'No', mvsO: 'No', vent: 'No', shockStart: 'No', dca: 'Yes', lhc: 'No', dxStatus: 'Elective', rx: 'PCI without planned CABG', pciStatus: 'Elective', shockPci: 'No', pciInd: 'Other', mp_fonda: 'No', mp_lmwh: 'No', mp_ufh: 'Yes', mp_asa: 'Yes', mp_biv: 'No', mp_dti: 'No', mp_gp: 'No', mp_clop: 'Yes', mp_ticl: 'No', mp_pras: 'No', mp_tica: 'No', hospStatus: 'Inpatient' },
    'Diagnostic only': { admFor: 'Coronary angiography', cadp: 'Stable angina', hf2w: 'No', shock24: 'No', arrest24: 'No', preop: 'No', dxcath: 'Yes', pci: 'No', otherProc: 'No', access: 'Radial', iabp: 'No', mvsO: 'No', vent: 'No', shockStart: 'No', dca: 'Yes', lhc: 'No', dxStatus: 'Elective', hospStatus: 'Outpatient' },
  },
  tavi: {
    'Standard transfemoral TAVI': { anes: 'Conscious sedation', usg: 'Yes', sheath: '14F', preclose: 'ProGlide ×2', sec: 'Left radial', pace: 'Transvenous, femoral vein', rapid: 'Yes', act: 'Yes', dsa: 'Yes' },
  },
};
