'use strict';
/* Form engine: one schema, two views (quick form and paper sheet), completeness, live report, finish. */
const getP = (o, p) => p.split('.').reduce((a, k) => a == null ? undefined : a[k], o);
function setP(o, p, v) {
  const ks = p.split('.'); let a = o;
  for (let i = 0; i < ks.length - 1; i++) { const k = ks[i]; if (a[k] == null || typeof a[k] !== 'object') a[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; a = a[k]; }
  const last = ks[ks.length - 1];
  if (v === undefined || v === '' || v === null) delete a[last]; else a[last] = v;
}
const has = v => v != null && v !== '' && !(Array.isArray(v) && !v.length);
const vis = (f, ctx, d) => !f.show || !!f.show(ctx, d);
const secVis = (s, d) => !s.show || !!s.show(d);
const optV = o => Array.isArray(o) ? o[0] : o;
const optH = o => Array.isArray(o) ? o[1] : '';
const dtDone = v => Number.isFinite(parseDT(v));
const nowDT = () => { const n = new Date(); return ymd(n.getTime()) + ' ' + pad(n.getHours()) + ':' + pad(n.getMinutes()); };
const fmtDT = v => { const t = parseDT(v); return Number.isFinite(t) ? F.dm(t) + ' ' + hm(t) : v || ''; };
const AUTO_TXT = { his: 'from hospital system', tpl: 'template', def: 'suggested', lab: 'from lab system', copy: 'copied', cnic: 'from CNIC', scan: 'scanned' };
const STRESS = [['ex', 'Standard exercise stress test'], ['echo', 'Stress echocardiogram'], ['spect', 'Stress testing with SPECT MPI'], ['cmr', 'Stress testing with CMR'], ['cta', 'Cardiac CTA']];

/* ---------- completeness ---------- */
function fieldDone(f, ctx, d) {
  if (f.type === 'widget') return WIDGETS[f.widget].done(f, d);
  const v = ctx[f.id];
  if (f.type === 'dt') return dtDone(v);
  return has(v);
}
function reqItems(reg, d) {
  const out = [];
  reg.stages.forEach((st, si) => st.secs.forEach(sec => {
    if (!secVis(sec, d)) return;
    sec.fields.forEach(f => {
      if (!f.req || !vis(f, d, d)) return;
      if (f.type === 'widget' && WIDGETS[f.widget].items) WIDGETS[f.widget].items(f, d).forEach(it => out.push({ si, sec: sec.id, k: it.k, l: it.l, ok: it.ok }));
      else out.push({ si, sec: sec.id, k: f.id, l: f.label, ok: fieldDone(f, d, d) });
    });
  }));
  return out;
}
function progress(reg, d) {
  const items = reqItems(reg, d);
  const st = reg.stages.map((s, i) => { const a = items.filter(x => x.si === i); return { n: a.length, ok: a.filter(x => x.ok).length }; });
  const ok = items.filter(x => x.ok).length;
  return { items, st, n: items.length, ok, pct: items.length ? ok / items.length : 0 };
}

/* ---------- widgets ---------- */
const medKeys = (col, list) => list.map(([k]) => (col === 'p' ? 'mp_' : col === 'h' ? 'mh_' : 'md_') + k);
const WIDGETS = {
  stress: {
    done: () => true,
    q(f, d) {
      return `<div class="fld wide"><div class="mtable-w"><table class="mtable"><tbody>${STRESS.map(([k, l]) => {
        const y = d['st_' + k];
        let row = `<tr><td>${esc(l)}</td><td>${optsHTML('st_' + k, ['No', 'Yes'], y, 'sm', 1)}</td></tr>`;
        if (y === 'Yes') {
          const res = k === 'cta' ? ['No disease', '1VD', '2VD', '3VD', 'Indeterminate', 'Unavailable'] : ['Negative', 'Positive', 'Indeterminate', 'Unavailable'];
          row += `<tr><td class="muted">Result</td><td>${optsHTML('st_' + k + '_r', res, d['st_' + k + '_r'], 'sm')}</td></tr>`;
          if (d['st_' + k + '_r'] === 'Positive') row += `<tr><td class="muted">Risk of ischemia</td><td>${optsHTML('st_' + k + '_k', ['Low', 'Intermediate', 'High', 'Unavailable'], d['st_' + k + '_k'], 'sm')}</td></tr>`;
        }
        return row;
      }).join('')}</tbody></table></div></div>`;
    },
    p(f, d, na) {
      return `<table class="ptab"><colgroup><col style="width:28%"><col style="width:16%"><col style="width:34%"><col style="width:22%"></colgroup><thead><tr><th>Test performed</th><th>No / Yes</th><th>Result</th><th>Risk of ischemia</th></tr></thead><tbody>${STRESS.map(([k, l]) => {
        const y = d['st_' + k], off = na || y !== 'Yes';
        const res = k === 'cta' ? ['No disease', '1VD', '2VD', '3VD', 'Indeterminate', 'Unavailable'] : ['Negative', 'Positive', 'Indeterminate', 'Unavailable'];
        return `<tr class="${na ? 'na' : ''}"><td>${esc(l)}</td><td>${pOpts('st_' + k, ['No', 'Yes'], y, na)}</td><td class="${off ? 'na' : ''}">${pOpts('st_' + k + '_r', res, d['st_' + k + '_r'], off)}</td><td class="${off || k === 'cta' ? 'na' : ''}">${k === 'cta' ? '' : pOpts('st_' + k + '_k', ['Low', 'Intermediate', 'High', 'Unavailable'], d['st_' + k + '_k'], off || d['st_' + k + '_r'] !== 'Positive')}</td></tr>`;
      }).join('')}</tbody></table>`;
    },
  },
  meds: {
    items(f, d) { return medKeys(f.col, MEDS).map((k, i) => ({ k, l: MEDS[i][1] + (f.col === 'h' ? ' (home)' : ' (discharge)'), ok: has(d[k]) })); },
    done(f, d) { return this.items(f, d).every(x => x.ok); },
    q(f, d, rec) {
      const col = f.col, keys = medKeys(col, MEDS);
      const acts = col === 'h'
        ? `<button type="button" class="btn sm" data-act="medsno" data-col="h">${ic('check')}All others No</button>${rec && rec.prev ? `<button type="button" class="btn sm" data-act="medprev">${ic('copy')}Copy from last visit</button>` : ''}`
        : `<button type="button" class="btn sm" data-act="medstd">${ic('wand')}Standard after PCI</button><button type="button" class="btn sm" data-act="medcopy">${ic('copy')}Copy home medicines</button><button type="button" class="btn sm" data-act="medsno" data-col="d">${ic('check')}All others No</button>`;
      return `<div class="fld wide"><div class="secact">${acts}</div><div class="scroll"><table class="mtable"><tbody>${MEDS.map(([k, l], i) => `<tr><td>${esc(l)}${autoB(rec, keys[i])}</td><td>${optsHTML(keys[i], ['No', 'Yes', 'Contraindicated'], d[keys[i]], 'sm', 1)}</td></tr>`).join('')}</tbody></table></div></div>`;
    },
    p(f, d, na) {
      return `<table class="ptab"><colgroup><col style="width:17%"><col style="width:19%"><col style="width:32%"><col style="width:32%"></colgroup><thead><tr><th colspan="2">Name</th><th>Home medications</th><th>DC medications</th></tr></thead><tbody>${MEDS.map(([k, l]) => `<tr><td colspan="2">${esc(l)}</td><td>${pOpts('mh_' + k, ['No', 'Yes', 'Contraindicated'], d['mh_' + k], na)}</td><td class="${d.dcStatus === 'Deceased' ? 'na' : ''}">${pOpts('md_' + k, ['No', 'Yes', 'Contraindicated'], d['md_' + k], na || d.dcStatus === 'Deceased')}</td></tr>`).join('')}</tbody></table>`;
    },
  },
  pmeds: {
    items(f, d) { return medKeys('p', PMEDS).map((k, i) => ({ k, l: PMEDS[i][1] + ' (procedure)', ok: has(d[k]) })); },
    done(f, d) { return this.items(f, d).every(x => x.ok); },
    q(f, d, rec) {
      const keys = medKeys('p', PMEDS);
      return `<div class="fld wide"><div class="secact"><button type="button" class="btn sm" data-act="pmset" data-t="stemi">${ic('wand')}STEMI set: heparin, aspirin, ticagrelor</button><button type="button" class="btn sm" data-act="pmset" data-t="elective">${ic('wand')}Elective set: heparin, aspirin, clopidogrel</button><button type="button" class="btn sm" data-act="pmno">${ic('check')}All others No</button></div><div class="scroll"><table class="mtable"><tbody>${PMEDS.map(([k, l, g], i) => `<tr><td>${esc(l)}<small>${esc(g)}</small>${autoB(rec, keys[i])}</td><td>${optsHTML(keys[i], ['No', 'Yes', 'Contraindicated'], d[keys[i]], 'sm', 1)}</td></tr>`).join('')}</tbody></table></div></div>`;
    },
    p(f, d, na) {
      return `<table class="ptab"><colgroup><col style="width:26%"><col style="width:34%"><col style="width:40%"></colgroup><thead><tr><th>Category</th><th>Medication</th><th>Administered</th></tr></thead><tbody>${PMEDS.map(([k, l, g], i) => `<tr class="${na ? 'na' : ''}"><td>${i === 0 || PMEDS[i - 1][2] !== g ? esc(g) : ''}</td><td>${esc(l)}</td><td>${pOpts('mp_' + k, ['No', 'Yes', 'Contraindicated'], d['mp_' + k], na)}</td></tr>`).join('')}</tbody></table>`;
    },
  },
  sten: {
    items(f, d) { return TERR.map(T => { const v = (d.sten || {})[T.id] || {}; return { k: 'sten.' + T.id + '.n', l: 'Stenosis: ' + T.t, ok: v.na || has(v.n) }; }); },
    done(f, d) { return this.items(f, d).every(x => x.ok); },
    q(f, d) {
      const cur = d._terr || null, sten = d.sten || {}, T = TERR.find(t => t.id === cur);
      const list = TERR.map(t => { const v = sten[t.id] || {}; return `<button type="button" class="${cur === t.id ? 'cur' : ''}" data-act="terr" data-t="${t.id}"><span>${esc(t.t)}</span><b>${v.na ? 'N/A' : has(v.n) ? esc(v.n) + '%' : '<span class="muted">–</span>'}${has(v.g) ? ` <small class="muted">graft ${esc(v.g)}%</small>` : ''}</b></button>`; }).join('');
      let pickr = `<p class="muted" style="margin-top:10px;font-size:14px">Tap a vessel or a row, then a percentage. Untouched territories can be set to 0% in one tap.</p>`;
      if (T) {
        const v = sten[T.id] || {};
        const canTreat = d.pci === 'Yes' && +v.n >= 50 && !(d.lesions || []).some(L => L._terr === T.id);
        pickr = `<div class="terrpick"><h4>${esc(T.t)}: native vessel</h4><div class="opts">${STEN_Q.map(q => `<button type="button" class="o sm" data-k="sten.${T.id}.n" data-v="${q}" aria-pressed="${String(v.n) === String(q) && !v.na}">${q}%</button>`).join('')}<button type="button" class="o sm" data-k="sten.${T.id}.na" data-v="1" aria-pressed="${!!v.na}">Not available</button></div>
          <div class="inrow" style="margin-top:8px"><label class="muted" for="st-${T.id}" style="font-size:13.5px">Exact %</label><input id="st-${T.id}" class="in n" inputmode="numeric" data-in="sten.${T.id}.n" value="${esc(v.n ?? '')}"></div>
          ${d.priorCABG === 'Yes' ? `<h4 style="margin-top:12px">Graft supplying this territory</h4><div class="opts">${STEN_Q.map(q => `<button type="button" class="o sm" data-k="sten.${T.id}.g" data-v="${q}" aria-pressed="${String(v.g) === String(q)}">${q}%</button>`).join('')}</div>` : ''}
          ${canTreat ? `<div class="btns" style="margin-top:10px"><button type="button" class="btn sm pri" data-act="treat" data-t="${T.id}">${ic('plus')}Add as lesion to treat</button></div>` : ''}</div>`;
      }
      const vc = vesselCount(sten);
      return `<div class="fld wide"><div class="cor" data-cor><div>${coronarySVG({ sten }, { edit: 1, cur })}</div><div><div class="terrs">${list}</div><div class="btns" style="margin-top:10px"><button type="button" class="btn sm" data-act="restnormal">${ic('check')}Rest normal (0%)</button></div><p style="margin-top:10px;font-size:14px">Diseased vessels: <b>${vc.n}</b>${vc.names.length ? ' (' + vc.names.join(', ') + (vc.lm ? ', left main' : '') + ')' : ''}</p></div></div>${pickr}</div>`;
    },
    p(f, d, na) {
      const sten = d.sten || {};
      return `<table class="ptab"><colgroup><col style="width:34%"><col style="width:33%"><col style="width:33%"></colgroup><thead><tr><th>Coronary territory</th><th>Native artery % stenosis in ≥2 mm vessels</th><th>Grafts supplying the territory % stenosis</th></tr></thead><tbody>${TERR.map(T => { const v = sten[T.id] || {}; return `<tr class="${na ? 'na' : ''}"><td>${esc(T.t)}</td><td><input class="pin w4" data-in="sten.${T.id}.n" value="${esc(v.n ?? '')}" ${na ? 'disabled' : ''} aria-label="${esc(T.t)} native %"> % ${pBtn('sten.' + T.id + '.na', '1', v.na ? '1' : '', 'Not available', na, 1)}</td><td><input class="pin w4" data-in="sten.${T.id}.g" value="${esc(v.g ?? '')}" ${na ? 'disabled' : ''} aria-label="${esc(T.t)} graft %"> % ${pBtn('sten.' + T.id + '.gna', '1', v.gna ? '1' : '', 'Not available', na, 1)}</td></tr>`; }).join('')}</tbody></table>`;
    },
  },
  lesions: {
    items(f, d) {
      const L = d.lesions || [];
      if (!L.length) return [{ k: 'lesions', l: 'At least one lesion', ok: false }];
      const out = [];
      L.forEach((les, i) => LESION.forEach(lf => { if (lf.req && vis(lf, les, d)) out.push({ k: `lesions.${i}.${lf.id}`, l: `Lesion ${i + 1}: ${lf.label}`, ok: has(les[lf.id]) }); }));
      return out;
    },
    done(f, d) { return this.items(f, d).every(x => x.ok); },
    q(f, d, rec) {
      const L = d.lesions || [], sten = d.sten || {};
      const sugg = TERR.filter(T => +((sten[T.id] || {}).n) >= 70 && !L.some(x => x._terr === T.id));
      let s = `<div class="fld wide">`;
      if (!L.length) s += `<p class="muted" style="font-size:14px">No lesion yet. ${sugg.length ? 'Add one from the diagram findings:' : 'Mark stenoses on the diagram, or add a lesion.'}</p>`;
      L.forEach((les, i) => {
        s += `<div class="lesion"><header><b>Lesion ${i + 1}${les.segs ? ': ' + esc(les.segs) : ''}${has(les.sten) ? ' · ' + esc(les.sten) + '%' : ''}</b><span class="btns"><button type="button" class="btn sm" data-act="typical" data-i="${i}">${ic('wand')}Typical result</button><button type="button" class="btn sm ghost" data-act="delles" data-i="${i}" aria-label="Remove lesion ${i + 1}">${ic('x')}</button></span></header><div class="flds two">`;
        LESION.forEach(lf => { if (vis(lf, les, d)) s += fieldQ(lf, les, d, `lesions.${i}.`, rec); });
        s += `</div></div>`;
      });
      s += `<div class="btns">${sugg.map(T => `<button type="button" class="btn sm" data-act="treat" data-t="${T.id}">${ic('plus')}${esc(T.short)} ${esc(sten[T.id].n)}%</button>`).join('')}<button type="button" class="btn sm" data-act="addles">${ic('plus')}Add lesion</button></div></div>`;
      return s;
    },
    p(f, d, na) {
      const L = d.lesions || [], cols = [0, 1, 2];
      const cell = (i, lf) => { const les = L[i] || {}, off = na || !L[i] || !vis(lf, les, d); const k = `lesions.${i}.${lf.id}`; if (lf.type === 'num' || lf.type === 'text' || lf.type === 'date') return `<td class="${off ? 'na' : ''}"><input class="pin w6" data-in="${k}" value="${esc(les[lf.id] ?? '')}" ${off ? 'disabled' : ''} aria-label="Lesion ${i + 1} ${esc(lf.label)}"> ${esc(lf.unit || '')}</td>`; return `<td class="${off ? 'na' : ''}">${pOpts(k, lf.type === 'yn' ? ['No', 'Yes'] : lf.opts.map(optV), les[lf.id], off)}</td>`; };
      return `<table class="ptab"><colgroup><col style="width:28%"><col style="width:24%"><col style="width:24%"><col style="width:24%"></colgroup><thead><tr><th>Lesion counter</th>${cols.map(i => `<th>${i + 1}</th>`).join('')}</tr></thead><tbody>${LESION.map(lf => `<tr><td><b>${lf.ifp ? '→ ' + esc(lf.ifp) + ', ' : ''}${esc(lf.label)}</b></td>${cols.map(i => cell(i, lf)).join('')}</tr>`).join('')}</tbody></table><p style="margin:4px 0 0;font-size:11.5px">Lesions are added in the quick form; the paper view edits the first three.</p>`;
    },
  },
  devices: {
    done: () => true,
    q(f, d, rec) {
      const D = d.devices || [], nL = Math.max(1, (d.lesions || []).length);
      let s = `<div class="fld wide"><span class="fl">Devices used</span>`;
      D.forEach((x, i) => {
        s += `<div class="devrow"><input class="in" list="dl-stents" data-in="devices.${i}.name" value="${esc(x.name || '')}" placeholder="Device" aria-label="Device ${i + 1}">
          <div class="opts">${Array.from({ length: nL }, (_, j) => `<button type="button" class="o sm" data-k="devices.${i}.lesion" data-v="${j + 1}" aria-pressed="${String(x.lesion) === String(j + 1)}" aria-label="Lesion ${j + 1}">L${j + 1}</button>`).join('')}</div>
          <input class="in" data-in="devices.${i}.serial" value="${esc(x.serial || '')}" placeholder="Serial no." aria-label="Serial number">
          <input class="in n" style="width:5em" inputmode="decimal" data-in="devices.${i}.dia" value="${esc(x.dia || '')}" placeholder="Ø mm" aria-label="Diameter mm">
          <input class="in n" style="width:5em" inputmode="numeric" data-in="devices.${i}.len" value="${esc(x.len || '')}" placeholder="mm" aria-label="Length mm">
          <button type="button" class="btn sm ghost" data-act="deldev" data-i="${i}" aria-label="Remove device ${i + 1}">${ic('x')}</button></div>`;
      });
      s += `<div class="btns" style="margin-top:8px"><button type="button" class="btn sm pri" data-act="scan">${ic('scan')}Scan box barcode</button><button type="button" class="btn sm" data-act="adddev">${ic('plus')}Add by hand</button></div><datalist id="dl-stents">${STENTS.map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>`;
      return s;
    },
    p(f, d, na) {
      const D = d.devices || [], rows = Math.max(5, D.length + 1);
      return `<table class="ptab"><colgroup><col style="width:30%"><col style="width:16%"><col style="width:22%"><col style="width:16%"><col style="width:16%"></colgroup><thead><tr><th>Devices used</th><th>Associated lesion</th><th>Device serial number</th><th>Diameter</th><th>Length</th></tr></thead><tbody>${Array.from({ length: rows }, (_, i) => { const x = D[i] || {}; return `<tr>${['name', 'lesion', 'serial', 'dia', 'len'].map(c => `<td><input class="pin" style="width:100%" data-in="devices.${i}.${c}" value="${esc(x[c] || '')}" ${na ? 'disabled' : ''} aria-label="Device ${i + 1} ${c}"></td>`).join('')}</tr>`; }).join('')}</tbody></table>`;
    },
  },
  labs: {
    items(f, d) { return (f.req || []).map(k => { const [r, c] = k.split('_'); const row = f.rows.find(x => x[0] === r), col = f.cols.find(x => x[0] === c); return { k: 'lab.' + k, l: `${row[1]} (${col[1].toLowerCase()})`, ok: has((d.lab || {})[k]) }; }); },
    done(f, d) { return this.items(f, d).every(x => x.ok); },
    q(f, d, rec) {
      const lab = d.lab || {};
      let s = `<div class="fld wide"><div class="secact"><button type="button" class="btn sm" data-act="fetchlabs" data-f="${f.id}">${ic('flask')}Fetch from lab system</button></div><div class="labgrid" style="grid-template-columns:minmax(110px,.9fr) repeat(${f.cols.length},minmax(0,1fr))"><div class="lh">Test</div>${f.cols.map(c => `<div class="lh">${esc(c[1])}</div>`).join('')}`;
      f.rows.forEach(([r, l, u]) => {
        s += `<div><b style="font-weight:500">${esc(l)}</b> <span class="unit">${esc(u)}</span></div>`;
        f.cols.forEach(([c, cl]) => {
          const k = r + '_' + c, v = lab[k], nd = v === 'ND';
          s += `<div><span class="inrow"><input class="in n" inputmode="decimal" data-in="lab.${k}" value="${nd ? '' : esc(v ?? '')}" ${nd ? 'disabled' : ''} aria-label="${esc(l)} ${esc(cl)}">${autoB(rec, 'lab.' + k)}<label class="nd"><input type="checkbox" data-nd="lab.${k}" ${nd ? 'checked' : ''}>Not drawn</label></span>${f.egfr && k === f.egfr && has(v) && !nd ? `<span class="calc" style="display:block;margin-top:4px;font-size:13.5px">eGFR <b style="font-size:15px">${egfr(d, v)}</b> mL/min/1.73m² <span class="muted">(CKD-EPI 2021)</span></span>` : ''}</div>`;
        });
      });
      return s + `</div></div>`;
    },
    p(f, d, na) {
      const lab = d.lab || {};
      return `<table class="ptab"><thead><tr><th>Test</th>${f.cols.map(c => `<th>${esc(c[1])}</th>`).join('')}</tr></thead><tbody>${f.rows.map(([r, l, u]) => `<tr><td><b>${esc(l)}</b></td>${f.cols.map(([c]) => { const k = r + '_' + c, v = lab[k]; return `<td><input class="pin w4" data-in="lab.${k}" value="${v === 'ND' ? '' : esc(v ?? '')}" ${na ? 'disabled' : ''} aria-label="${esc(l)}"> ${esc(u)} ${pBtn('lab.' + k, 'ND', v === 'ND' ? 'ND' : '', 'Not drawn', na, 1)}</td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
    },
  },
};
function egfr(d, creat) {
  const scr = +creat, age = (() => { const b = parseYmd(d.dob); return Number.isFinite(b) ? Math.floor((TODAY.getTime() - b) / (365.25 * DAY)) : 70; })(), f = d.gender === 'Female';
  if (!(scr > 0)) return '–';
  const k = f ? .7 : .9, a = f ? -.241 : -.302;
  return Math.round(142 * Math.min(scr / k, 1) ** a * Math.max(scr / k, 1) ** -1.2 * .9938 ** age * (f ? 1.012 : 1));
}

/* ---------- quick view pieces ---------- */
function autoB(rec, k) { const a = rec && rec.auto && rec.auto[k]; return a ? `<span class="auto">${esc(AUTO_TXT[a] || a)}</span>` : ''; }
function optsHTML(k, opts, v, size = '', isYN = 0, multiSel = false) {
  return `<div class="opts" role="group">${opts.map(o => { const val = optV(o), h = optH(o); const on = multiSel ? (v || []).includes(val) : String(v) === String(val); return `<button type="button" class="o ${size} ${isYN && val === 'No' ? 'no' : ''}" data-k="${esc(k)}" data-v="${esc(val)}" ${multiSel ? 'data-m="1"' : ''} aria-pressed="${on}">${esc(val)}${h ? `<small>${esc(h)}</small>` : ''}</button>`; }).join('')}</div>`;
}
function fieldQ(f, ctx, d, pre = '', rec) {
  const k = pre + f.id, v = ctx[f.id], id = 'f-' + k.replace(/\./g, '-');
  const lab = `<span class="fl" id="l-${id}">${esc(f.label)}${f.req ? '<b class="rq" aria-hidden="true">*</b>' : ''}${autoB(rec, k)}${f.hint ? `<span class="hint">${esc(f.hint)}</span>` : ''}</span>`;
  const sub = f.show && !pre ? ' sub' : '', wide = f.w === 'l' || f.type === 'widget' || (f.type === 'seg' && (f.big || f.opts.length > 4 || f.opts.some(o => String(optV(o)).length > 18))) || f.type === 'dt' ? ' wide' : '';
  switch (f.type) {
    case 'yn': return `<div class="fld yn${sub}${v === 'Yes' ? ' yes' : ''}" data-f="${esc(k)}">${lab}${optsHTML(k, ['No', 'Yes'], v, '', 1)}</div>`;
    case 'seg': return `<div class="fld${sub}${wide}" data-f="${esc(k)}">${lab}${optsHTML(k, f.opts, v, f.big ? 'big' : '')}${f.autoNves ? nvesNote(d) : ''}</div>`;
    case 'multi': return `<div class="fld${sub} wide" data-f="${esc(k)}">${lab}${optsHTML(k, f.opts, v, '', 0, true)}</div>`;
    case 'num': {
      const bad = has(v) && (Number.isNaN(+v) || (f.min != null && +v < f.min) || (f.max != null && +v > f.max));
      const warn = f.warnBelow && has(v) && +v < f.warnBelow[0];
      return `<div class="fld${sub}" data-f="${esc(k)}">${lab}<div class="inrow"><input id="${id}" class="in n${bad ? ' bad' : ''}" inputmode="decimal" data-in="${esc(k)}" value="${esc(v ?? '')}" aria-labelledby="l-${id}"><span class="unit">${esc(f.unit || '')}</span></div>${f.quick ? `<div class="qk">${f.quick.map(q => `<button type="button" data-k="${esc(k)}" data-v="${q}" data-set="1">${q}${f.unit === '%' ? '%' : ''}</button>`).join('')}</div>` : ''}${bad ? `<span class="warnline">${ic('alert')}Expected ${f.min}–${f.max} ${esc(f.unit || '')}</span>` : ''}${warn ? `<span class="warnline">${ic('alert')}${esc(f.warnBelow[1])}</span>` : ''}</div>`;
    }
    case 'text': {
      const list = f.list === 'cities' ? 'dl-cities' : f.list === 'docs' ? 'dl-docs' : f.list === 'valves' ? 'dl-valves' : '';
      const chips = f.terrChips ? `<div class="qk">${TERR.map(T => `<button type="button" data-k="${esc(k)}" data-v="${esc(T.short)}" data-set="1">${esc(T.short)}</button>`).join('')}</div>` : '';
      return `<div class="fld${sub}${wide}" data-f="${esc(k)}">${lab}<input id="${id}" class="in" data-in="${esc(k)}" value="${esc(v ?? '')}" ${f.ph ? `placeholder="${esc(f.ph)}"` : ''} ${list ? `list="${list}"` : ''} ${f.mask ? `data-mask="${f.mask}" inputmode="numeric"` : ''} aria-labelledby="l-${id}">${chips}</div>`;
    }
    case 'date': return `<div class="fld${sub}" data-f="${esc(k)}">${lab}<input id="${id}" type="date" class="in d" data-in="${esc(k)}" value="${esc(v ?? '')}" aria-labelledby="l-${id}"></div>`;
    case 'dt': {
      const [dd, tt] = (v || '').split(' ');
      const flags = f.flags ? `<div class="opts">${f.flags.map(fl => `<button type="button" class="o sm" data-k="${esc(k)}_flags" data-v="${esc(fl)}" data-m="1" aria-pressed="${(ctx[f.id + '_flags'] || []).includes(fl)}">${esc(fl)}</button>`).join('')}</div>` : '';
      return `<div class="fld${sub} wide" data-f="${esc(k)}">${lab}<div class="inrow"><input type="date" class="in d" data-in="${esc(k)}" data-part="d" value="${esc(dd || '')}" aria-label="${esc(f.label)} date"><input class="in t" inputmode="numeric" data-in="${esc(k)}" data-part="t" value="${esc(tt || '')}" placeholder="hh:mm" aria-label="${esc(f.label)} time"><button type="button" class="btn sm" data-act="now" data-k="${esc(k)}">${ic('clock')}Now</button></div>${flags}</div>`;
    }
    case 'calc': {
      const r = f.fn(d);
      if (f.d2b) { const ok = r !== '' && r <= 90; return `<div class="fld${sub}" data-f="${esc(k)}"><span class="fl">${esc(f.label)}</span><div class="calc">${r === '' ? '<span class="muted">Fills in from arrival and first device time</span>' : `<b>${r} min</b> <span class="tag ${ok ? 'good' : 'serious'}">${ic(ok ? 'checkc' : 'alert')}${ok ? 'Within 90-minute target' : 'Over 90-minute target'}</span>`}</div></div>`; }
      return `<div class="fld${sub}" data-f="${esc(k)}"><span class="fl">${esc(f.label)}</span><div class="calc">${r === '' ? '<span class="muted">Calculated when the inputs are in</span>' : `<b>${esc(r)}</b>`}</div></div>`;
    }
    case 'widget': return WIDGETS[f.widget].q(f, d, rec);
  }
  return '';
}
function nvesNote(d) {
  const vc = vesselCount(d.sten || {}), auto = ['None', 'Single', 'Double', 'Triple'][vc.n];
  return d.nves && d.nves !== auto ? `<span class="warnline">${ic('info')}The diagram gives ${auto.toLowerCase()}; your choice is kept</span>` : `<span class="auto" style="margin:0">Set from the diagram: ${auto.toLowerCase()}</span>`;
}

/* ---------- paper view pieces ---------- */
function pBtn(k, v, cur, label, dis, sq) { return `<button type="button" class="pc${sq ? ' sq' : ''}" data-k="${esc(k)}" data-v="${esc(v)}" aria-pressed="${String(cur) === String(v)}" ${dis ? 'disabled' : ''}>${esc(label)}</button>`; }
function pOpts(k, opts, v, dis, multiSel) { return opts.map(o => { const val = optV(o); const on = multiSel ? (v || []).includes(val) : String(v) === String(val); return `<button type="button" class="pc${multiSel ? ' sq' : ''}" data-k="${esc(k)}" data-v="${esc(val)}" ${multiSel ? 'data-m="1"' : ''} aria-pressed="${on}" ${dis ? 'disabled' : ''}>${esc(val)}${optH(o) ? ` (${esc(optH(o))})` : ''}</button>`; }).join(' '); }
const BOX = { admId: 8, ptId: 13, cathId: 8, cnic: 15, cell: 12, landline: 12, ht: 3, wt: 3 };
function fieldP(f, ctx, d, na) {
  const k = f.id, v = ctx[k], off = na || !vis(f, ctx, d);
  const lbl = `<span class="pl">${f.ifp ? '→ ' + esc(f.ifp) + ', ' : ''}${esc(f.label)}:</span>`;
  const cls = `prow${off ? ' na' : ''}`;
  switch (f.type) {
    case 'yn': return `<div class="${cls}">${lbl}${pOpts(k, ['No', 'Yes'], v, off)}</div>`;
    case 'seg': return `<div class="${cls}">${lbl}${pOpts(k, f.opts, v, off)}</div>`;
    case 'multi': return `<div class="${cls}">${lbl}${pOpts(k, f.opts, v, off, true)}</div>`;
    case 'num': return `<div class="${cls}">${lbl}<input class="${BOX[k] ? 'boxes' : 'pin w6'}" ${BOX[k] ? `style="width:calc(var(--bw)*${BOX[k]})" maxlength="${BOX[k]}"` : ''} data-in="${k}" value="${esc(v ?? '')}" ${off ? 'disabled' : ''} aria-label="${esc(f.label)}"> ${esc(f.unit || '')}</div>`;
    case 'text': return `<div class="${cls}">${lbl}${BOX[k] ? `<input class="boxes" style="width:calc(var(--bw)*${BOX[k]})" maxlength="${BOX[k]}" data-in="${k}" value="${esc(v ?? '')}" ${f.mask ? `data-mask="${f.mask}"` : ''} ${off ? 'disabled' : ''} aria-label="${esc(f.label)}">` : `<input class="pin ${f.w === 'l' || k === 'name' ? 'w20' : 'w14'}" data-in="${k}" value="${esc(v ?? '')}" ${off ? 'disabled' : ''} aria-label="${esc(f.label)}">`}</div>`;
    case 'date': return `<div class="${cls}">${lbl}<input class="boxes" style="width:calc(var(--bw)*10)" maxlength="10" placeholder="YYYY-MM-DD" data-in="${k}" value="${esc(v ?? '')}" ${off ? 'disabled' : ''} aria-label="${esc(f.label)}"></div>`;
    case 'dt': { const [dd, tt] = (v || '').split(' '); return `<div class="${cls}">${lbl}<input class="boxes" style="width:calc(var(--bw)*10)" maxlength="10" placeholder="YYYY-MM-DD" data-in="${k}" data-part="d" data-raw="1" value="${esc(dd || '')}" ${off ? 'disabled' : ''} aria-label="${esc(f.label)} date"> <input class="boxes" style="width:calc(var(--bw)*5)" maxlength="5" placeholder="HH:MM" data-in="${k}" data-part="t" value="${esc(tt || '')}" ${off ? 'disabled' : ''} aria-label="${esc(f.label)} time">${f.flags ? ' ' + pOpts(k + '_flags', f.flags, ctx[k + '_flags'], off, true) : ''}</div>`; }
    case 'calc': { const r = f.fn(d); return `<div class="${cls}">${lbl}<span style="font-family:'IBM Plex Mono',monospace;color:#0d2a6b">${esc(r === '' ? '' : f.d2b ? r + ' min' : r)}</span></div>`; }
    case 'widget': return WIDGETS[f.widget].p(f, d, off);
  }
  return '';
}
function renderPaper(reg, rec) {
  const d = rec.data, pages = new Map();
  reg.stages.forEach(st => st.secs.forEach(sec => { if (sec.paper === 0) return; if (!pages.has(sec.page)) pages.set(sec.page, []); pages.get(sec.page).push(sec); }));
  const nP = pages.size;
  return [...pages.entries()].sort((a, b) => a[0] - b[0]).map(([pg, secs]) => {
    let s = `<section class="sheet" aria-label="Page ${pg}"><div class="shd"><div>${esc(reg.sheet)}</div><div>${LOGO_PAPER}<span>Cardiac Registry<br>Portal</span></div></div><div class="sconf">All questions contained in this data collection form are strictly confidential</div>`;
    secs.forEach(sec => {
      const na = !secVis(sec, d);
      s += `<div class="sbar">${esc(sec.t)}${sec.note ? ` <small>(${esc(sec.note)})</small>` : ''}${na ? ' <small>(not applicable for this patient)</small>' : ''}</div>`;
      const rows = sec.fields.map(f => fieldP(f, d, d, na));
      s += sec.two ? `<div class="p2col">${rows.join('')}</div>` : rows.join('');
    });
    return s + `<div class="sfoot">Page ${pg} of ${nP}</div></section>`;
  }).join('');
}
const LOGO_PAPER = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 33s-12-7.2-14.2-15.1A7.6 7.6 0 0 1 20 11.6a7.6 7.6 0 0 1 14.2 6.3C32 25.8 20 33 20 33Z" fill="none" stroke="#a3163c" stroke-width="3"/><path d="M8 21h7l2-4 3.5 8 3-6 1.5 2H33" fill="none" stroke="#a3163c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* ---------- reports written from the record ---------- */
function reportCath(d) {
  const P = [];
  if (d.cadp) P.push(['Indication', `${d.cadp}${d.onset ? ', symptoms from ' + fmtDT(d.onset) : ''}${d.lytics === 'Yes' ? ', after thrombolysis' : ''}${d.shock24 === 'Yes' ? ', cardiogenic shock' : ''}.`]);
  const what = [d.dxcath === 'Yes' && 'Diagnostic coronary angiography', d.pci === 'Yes' && 'PCI'].filter(Boolean).join(' and ');
  if (what) P.push(['Procedure', `${what}${d.access ? ' through ' + d.access.toLowerCase() + ' access' : ''}${d.procStart ? ', ' + fmtDT(d.procStart) : ''}.${d.contrast ? ' Contrast ' + d.contrast + ' mL' : ''}${d.fluoro ? (d.contrast ? ', fluoroscopy ' : ' Fluoroscopy ') + d.fluoro + ' min' : ''}${d.contrast || d.fluoro ? '.' : ''}${d.op1 || d.pciOp ? ' Operator ' + (d.pciOp || d.op1) + (d.op2 ? ' with ' + d.op2 : '') + '.' : ''}`]);
  if (d.dxcath === 'Yes' && (d.dom || d.lvef || d.sten)) {
    const list = TERR.map(T => { const v = (d.sten || {})[T.id]; return v && !v.na && +v.n > 0 ? `${T.t.split(',')[0]} ${v.n}%` : null; }).filter(Boolean);
    P.push(['Findings', `${d.dom ? d.dom + ' dominant system. ' : ''}${d.lvef ? 'LVEF ' + d.lvef + '%. ' : ''}${list.length ? (d.nves ? d.nves + ' vessel disease: ' : '') + list.join(', ') + '.' : (d.sten ? 'No significant stenosis.' : '')}`]);
  }
  if (d.pci === 'Yes') (d.lesions || []).forEach((L, i) => {
    const devs = (d.devices || []).filter(x => String(x.lesion) === String(i + 1) || (!x.lesion && i === 0));
    P.push([`Lesion ${i + 1}`, `${L.segs || 'Segment not set'}${has(L.sten) ? ' ' + L.sten + '%' : ''}${L.culprit === 'Yes' ? ' (culprit)' : ''}${L.timiPre ? ', TIMI ' + L.timiPre + ' before' : ''}${L.thromb === 'Yes' ? ', thrombus' : ''}${L.bif === 'Yes' ? ', bifurcation' : ''}${has(L.len) ? ', ' + L.len + ' mm long' : ''}.${devs.length ? ' Treated with ' + devs.map(x => `${x.name || 'device'}${x.dia ? ' ' + x.dia : ''}${x.len ? ' × ' + x.len + ' mm' : ''}`).join(', ') + '.' : ''}${has(L.post) ? ' Residual ' + L.post + '%' : ''}${L.timiPost ? ', TIMI ' + L.timiPost + ' flow after.' : has(L.post) ? '.' : ''}`]);
  });
  const pm = PMEDS.filter(([k]) => d['mp_' + k] === 'Yes').map(([, l]) => l.replace(/ \(any\)/, ''));
  if (pm.length) P.push(['Medicines in the lab', pm.join(', ') + '.']);
  if (EVENTS.some(([k]) => d['ev_' + k])) { const ev = EVENTS.filter(([k]) => d['ev_' + k] === 'Yes').map(([, l]) => l); P.push(['Complications in the lab', ev.length ? ev.join(', ') + '.' : 'None.']); }
  if (immSTEMI(d)) { const m = minutes(d.arrival || d.admit, d.device); if (Number.isFinite(m) && m >= 0) P.push(['Timing', `Door-to-device ${m} minutes, ${m <= 90 ? 'within' : 'over'} the 90-minute target.`]); }
  if (d.rx) P.push(['Recommendation', d.rx + '.']);
  if (d.anyComp) P.push(['In hospital', d.anyComp === 'No' ? 'No complications.' : 'Complications recorded: ' + [['eMI', 'MI'], ['eShock', 'shock'], ['eHF', 'heart failure'], ['eStroke', 'stroke'], ['eTamp', 'tamponade'], ['eDial', 'new dialysis'], ['eVasc', 'vascular'], ['eST', 'stent thrombosis'], ['bleed72', 'bleeding']].filter(([k]) => d[k] === 'Yes').map(x => x[1]).join(', ') + '.']);
  if (d.dcStatus) { const md = MEDS.filter(([k]) => d['md_' + k] === 'Yes').map(([, l]) => l.replace(/ \(any\)/, '')); P.push(['Discharge', `${d.dcStatus}${d.dcAt ? ', ' + fmtDT(d.dcAt) : ''}${d.dcLoc ? ', to ' + d.dcLoc.toLowerCase() : ''}.${md.length ? ' Medicines: ' + md.join(', ') + '.' : ''}`]); }
  return P;
}
function reportTavi(d) {
  const P = [];
  if (d.asSev || d.nyha) P.push(['Clinical data', `${d.asSev ? 'Symptomatic ' + d.asSev.toLowerCase() + ' aortic stenosis' : 'Aortic stenosis'}${d.morph ? ', ' + d.morph.toLowerCase() + ' valve' : ''}${d.nyha ? ', NYHA ' + d.nyha : ''}${d.mg ? '; mean gradient ' + d.mg + ' mmHg' : ''}${d.lvef ? ', LVEF ' + d.lvef + '%' : ''}.${d.teamDec ? ' Heart team decision: ' + d.teamDec + (d.teamDate ? ' (' + F.d(parseYmd(d.teamDate)) + ')' : '') + '.' : ''}`]);
  if (d.annP || d.annA) P.push(['CT', `Annulus perimeter ${d.annP || '–'} mm, area ${d.annA || '–'} mm²${d.hLM ? '; left main height ' + d.hLM + ' mm' : ''}${d.hRCA ? ', RCA height ' + d.hRCA + ' mm' : ''}${d.ilR ? '; iliofemoral ' + d.ilR + ' / ' + (d.ilL || '–') + ' mm' : ''}.`]);
  if (d.anes) P.push(['Anesthesia and monitoring', `${d.anes} with hemodynamic, oxygen saturation and ECG monitoring.`]);
  if (d.pAccess) P.push(['Primary access', `${d.pAccess}${d.usg === 'Yes' ? ', ultrasound-guided puncture' : ''}${d.sheath ? '; ' + d.sheath + ' delivery sheath' : ''}${d.preclose && d.preclose !== 'None' ? '; pre-closure with ' + d.preclose : ''}.`]);
  if (d.sec) P.push(['Secondary access', `${d.sec} for aortography.`]);
  if (d.pace && d.pace !== 'None') P.push(['Temporary pacing', `${d.pace}${d.rapid === 'Yes' ? '; rapid pacing during deployment' : ''}.`]);
  if (d.act) P.push(['Anticoagulation', d.act === 'Yes' ? 'ACT kept at 300 seconds or more.' : 'ACT below 300 seconds at times.']);
  if (d.bav) P.push(['Balloon valvuloplasty', d.bav === 'Yes' ? `Pre-dilatation${d.bavSize ? ' with a ' + d.bavSize + ' mm balloon' : ''}.` : 'No pre-dilatation.']);
  if (d.valve) P.push(['Valve deployment', `${d.valve}${d.vSize ? ' ' + d.vSize + ' mm' : ''} deployed${d.depth ? ' about ' + d.depth + ' mm below the annulus' : ''}${d.postdil === 'Yes' ? ', post-dilated' : ''}.`]);
  if (d.pvl || d.invGrad) P.push(['Final angiography and closure', `${d.pvl ? (d.pvl === 'None' ? 'No aortic regurgitation or paravalvular leak' : d.pvl + ' paravalvular leak') : ''}${d.invGrad ? ', invasive mean gradient ' + d.invGrad + ' mmHg' : ''}${d.corObs === 'No' ? ', no coronary obstruction' : d.corObs === 'Yes' ? ', coronary obstruction' : ''}.${d.closeOk === 'Yes' ? ' Access closed successfully' + (d.dsa === 'Yes' ? '; angiography confirmed hemostasis.' : '.') : ''}`]);
  if (d.tCompAny) P.push(['Complications in the lab', d.tCompAny === 'No' ? 'None.' : (d.tComp || []).join(', ') + '.']);
  if (d.ppm || d.lbbb) P.push(['Conduction', `${d.lbbb === 'Yes' ? 'New LBBB. ' : ''}${d.avb === 'Yes' ? 'High-degree AV block. ' : ''}${d.ppm === 'Yes' ? 'Permanent pacemaker implanted.' : d.ppm === 'No' ? 'No permanent pacemaker needed.' : ''}`]);
  if (d.dcMean || d.dcStatus) P.push(['Discharge', `${d.dcStatus || ''}${d.dcAt ? ', ' + fmtDT(d.dcAt) : ''}.${d.dcMean ? ' Echo: peak ' + (d.dcPeak || '–') + ' / mean ' + d.dcMean + ' mmHg' + (d.dcPvl ? ', ' + d.dcPvl.toLowerCase() + ' paravalvular leak' : '') + '.' : ''}${d.antithr ? ' ' + d.antithr + '.' : ''}`]);
  return P;
}
function reportHTML(reg, d) {
  const P = reg.key === 'tavi' ? reportTavi(d) : reportCath(d);
  return P.length ? P.map(([h, t]) => `<h4>${esc(h)}</h4><p>${esc(t)}</p>`).join('') : '<p class="empty">The report writes itself here as the record fills.</p>';
}
function keyNums(reg, d) {
  const box = (l, v) => `<div><span>${esc(l)}</span><b>${esc(v || '–')}</b></div>`;
  if (reg.key === 'tavi') {
    const pd = +d.annP > 0 ? (d.annP / Math.PI).toFixed(1) + ' mm' : '';
    return box('Perimeter-derived Ø', pd) + box('Coronary heights', d.hLM || d.hRCA ? `${d.hLM || '–'} / ${d.hRCA || '–'} mm` : '') + box('Final gradient', d.invGrad ? d.invGrad + ' mmHg' : '') + box('Paravalvular leak', d.pvl || '');
  }
  const m = immSTEMI(d) ? minutes(d.arrival || d.admit, d.device) : NaN, vc = vesselCount(d.sten || {});
  const bmi = +d.ht > 0 && +d.wt > 0 ? (d.wt / (d.ht / 100) ** 2).toFixed(1) : '';
  return box('Door-to-device', Number.isFinite(m) && m >= 0 ? m + ' min' : '') + box('Diseased vessels', d.sten ? String(vc.n) : '') + box('BMI', bmi) + box('Contrast', d.contrast ? d.contrast + ' mL' : '');
}

/* ---------- record page ---------- */
const ENTRY = { id: null, root: null, timer: null };
function recPatient(rec) { return rec.pid != null ? patientById(rec.pid) : null; }
function applyDefaults(reg, rec) {
  const d = rec.data; rec.auto = rec.auto || {};
  reg.stages.forEach(st => st.secs.forEach(sec => { if (!secVis(sec, d)) return; sec.fields.forEach(f => { if (f.def && !has(d[f.id]) && vis(f, d, d) && !(rec.cleared || {})[f.id]) { const v = f.def(d); if (has(v)) { d[f.id] = v; rec.auto[f.id] = 'def'; } } }); }));
  const sec = d.sten && vesselCount(d.sten);
  if (sec && (!d.nves || rec.auto.nves)) { d.nves = ['None', 'Single', 'Double', 'Triple'][sec.n]; rec.auto.nves = 'def'; }
}
function renderEntry(id) {
  const rec = S.recs[id];
  if (!rec) { location.hash = 'patients'; return ''; }
  const reg = REGS[rec.reg];
  applyDefaults(reg, rec);
  const p = recPatient(rec), d = rec.data;
  const sub = [reg.short, d.ptId || (p && p.mr), p ? CENTRES[p.c].name : (S.user && S.user.centre != null ? CENTRES[S.user.centre].name : ''), d.gender ? (d.gender === 'Female' ? 'F' : 'M') + (d.dob ? ' · ' + Math.floor((TODAY.getTime() - parseYmd(d.dob)) / (365.25 * DAY)) + ' y' : '') : ''].filter(Boolean).join(' · ');
  const paper = S.view === 'paper';
  return `<div class="entry-root" data-rec="${esc(id)}">
  <div class="rec-h no-print">
    <div class="rec-top">
      <div class="rec-id"><span id="e-ring"></span><div><h1>${esc(d.name || 'New ' + reg.short + ' record')}</h1><small>${esc(sub)}</small></div></div>
      <div class="rec-meta">
        <div class="seg-f" role="group" aria-label="View"><button type="button" data-act="view" data-v="quick" aria-pressed="${!paper}">${'Quick form'}</button><button type="button" data-act="view" data-v="paper" aria-pressed="${paper}">Paper view</button></div>
        <div class="counter" title="Counted for this demo"><span>Clicks <b id="e-clicks">${rec.clicks || 0}</b></span><span>Time <b id="e-time">${mmss(rec.ms || 0)}</b></span></div>
        <button type="button" class="btn sm" data-act="report">${ic('doc')}Report</button>
        <button type="button" class="btn pri" data-act="finish">${rec.status === 'complete' ? ic('check') + 'Complete' : 'Finish record'}</button>
      </div>
    </div>
    <nav class="journeybar" id="e-stages" aria-label="Stages of care"></nav>
  </div>
  <div class="entry${paper ? ' paperv' : ''}">
    ${paper ? `<div class="paperwrap" id="e-pane">${renderPaper(reg, rec)}</div>` : `<nav class="rail" id="e-rail" aria-label="Sections"></nav><div class="fpane" id="e-pane"></div><aside class="aside" id="e-aside"></aside>`}
  </div>
  <datalist id="dl-cities">${CITIES.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
  <datalist id="dl-docs">${Object.values(DOCS).flat().map(c => `<option value="${esc(c)}">`).join('')}</datalist>
  <datalist id="dl-valves">${TAVI_VALVES.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
</div>`;
}
const mmss = ms => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + pad(s % 60); };
function stagePane(reg, rec) {
  const d = rec.data, st = reg.stages[rec.stage] || reg.stages[0];
  let s = '';
  if (rec.stage === 0 && !d.name && rec.pid == null && !rec.blank) s += findBar();
  const tpl = TEMPLATES[reg.key];
  const tplStage = reg.key === 'tavi' ? 'proc' : 'lab';
  if (tpl && (st.id === tplStage || (reg.key === 'cathpci' && rec.stage <= 2))) {
    s += rec.tpl ? `<div class="tpl"><span>${ic('wand')} Template used: <b>${esc(rec.tpl.name)}</b>, ${rec.tpl.keys.length} routine answers. Marked “template” until you change them.</span><button type="button" class="btn sm ghost" data-act="untpl">${ic('undo')}Undo</button></div>`
      : `<div class="tpl"><span>${ic('wand')} Start from a typical case:</span>${Object.keys(tpl).map(t => `<button type="button" class="btn sm" data-act="tpl" data-t="${esc(t)}">${esc(t)}</button>`).join('')}<span class="muted" style="font-size:13px">Fills routine answers only; outcomes stay for you.</span></div>`;
  }
  const note = rec.notes && rec.notes[rec.stage];
  if (note) s += `<div class="notice">${ic('info')}<span>${esc(note)}</span></div>`;
  st.secs.forEach(sec => {
    if (!secVis(sec, d)) return;
    const flds = sec.fields.filter(f => vis(f, d, d));
    const yns = flds.filter(f => f.type === 'yn');
    const allNo = sec.allNo && yns.some(f => !has(d[f.id])) ? `<button type="button" class="btn sm" data-act="allno" data-sec="${sec.id}">${ic('check')}${esc(typeof sec.allNo === 'string' ? sec.allNo : 'All others No')}</button>` : '';
    s += `<section class="sec" id="sec-${sec.id}" aria-labelledby="h-${sec.id}"><header><h3 id="h-${sec.id}">${esc(sec.t)}</h3>${sec.outcome ? '<span class="badge">Outcome: never pre-filled</span>' : ''}${allNo}</header>${sec.note ? `<p class="snote">${esc(sec.note)}</p>` : ''}<div class="flds${sec.two ? ' two' : ''}">${flds.map(f => fieldQ(f, d, d, '', rec)).join('')}</div></section>`;
  });
  const next = reg.stages[rec.stage + 1];
  s += `<div class="btns" style="justify-content:space-between;margin:8px 0 24px"><span class="muted" style="font-size:14px">${esc(st.who)}. Saved as you go.</span>${next ? `<button type="button" class="btn" data-act="stage" data-s="${rec.stage + 1}">Next: ${esc(next.t)}${ic('chev')}</button>` : `<button type="button" class="btn pri" data-act="finish">Finish record</button>`}</div>`;
  return s;
}
function findBar() {
  return `<div class="sec" style="padding-bottom:16px"><header><h3>Find the patient</h3></header><p class="snote">Type an MR number, CNIC or name. The hospital system fills the patient and admission details.</p><div class="search" style="max-width:none"><span>${ic('search')}</span><input id="e-find" data-find="1" placeholder="MR no., CNIC or name" autocomplete="off" aria-label="Find patient"><div class="sugg" id="e-sugg" hidden></div></div><div class="btns" style="margin-top:10px"><button type="button" class="btn sm" data-act="blankpt">${ic('plus')}New patient, type the details</button></div></div>`;
}
function railHTML(reg, rec, pr) {
  const d = rec.data, st = reg.stages[rec.stage];
  const items = pr.items.filter(x => x.si === rec.stage);
  return `<div class="rt">${esc(st.t)}</div>` + st.secs.filter(s => secVis(s, d)).map(sec => {
    const a = items.filter(x => x.sec === sec.id), left = a.filter(x => !x.ok).length;
    return `<a href="#sec-${sec.id}" data-act="jump" data-sec="${sec.id}"><span>${esc(sec.t)}</span>${a.length ? (left ? `<small>${left} left</small>` : `<small class="ok">${ic('check')}</small>`) : '<small></small>'}</a>`;
  }).join('');
}
function stagesHTML(reg, rec, pr) {
  return reg.stages.map((st, i) => {
    const p = pr.st[i], done = p.n && p.ok === p.n, part = p.ok > 0 && !done, cur = i === rec.stage;
    const note = p.n ? (done ? 'Done' : `${p.n - p.ok} of ${p.n} left`) : 'Optional';
    return `${i ? '<span class="stg-sep" aria-hidden="true"></span>' : ''}<button type="button" class="stg${done ? ' done' : ''}${part ? ' part' : ''}" data-act="stage" data-s="${i}" ${cur ? 'aria-current="step"' : ''}><span class="sn">${done && !cur ? ic('check') : i + 1}</span><span><b>${esc(st.t)}</b><small>${esc(note)}</small></span></button>`;
  }).join('');
}
function ringSVG(pct) {
  const r = 17, c = 2 * Math.PI * r;
  return `<svg class="ring" viewBox="0 0 42 42" role="img" aria-label="${Math.round(pct * 100)}% of required answers"><circle class="t" cx="21" cy="21" r="${r}"/><circle class="v" cx="21" cy="21" r="${r}" stroke-dasharray="${c * pct} ${c}"/><text x="21" y="21.5">${Math.round(pct * 100)}</text></svg>`;
}
function asideHTML(reg, rec) {
  return `<div class="card" style="padding:14px 16px"><h3 style="margin-bottom:10px">Key numbers</h3><div class="keyn">${keyNums(reg, rec.data)}</div></div><div><h3 style="margin:4px 0 8px">Report, written from this record</h3><div class="report">${reportHTML(reg, rec.data)}</div></div>`;
}

function refreshEntry(opts = {}) {
  const root = ENTRY.root; if (!root || !root.isConnected) return;
  const rec = S.recs[ENTRY.id], reg = REGS[rec.reg];
  applyDefaults(reg, rec);
  const pr = progress(reg, rec.data);
  const a = document.activeElement;
  let fk = null, sel = null;
  if (a && root.contains(a)) {
    if (a.dataset.k) fk = `[data-k="${CSS.escape(a.dataset.k)}"][data-v="${CSS.escape(a.dataset.v || '')}"]`;
    else if (a.dataset.in) { fk = `[data-in="${CSS.escape(a.dataset.in)}"]${a.dataset.part ? `[data-part="${a.dataset.part}"]` : ''}`; try { sel = [a.selectionStart, a.selectionEnd]; } catch (e) { sel = null; } }
    else if (a.dataset.act) fk = `[data-act="${CSS.escape(a.dataset.act)}"]${a.dataset.s ? `[data-s="${a.dataset.s}"]` : ''}${a.dataset.i ? `[data-i="${a.dataset.i}"]` : ''}${a.dataset.t ? `[data-t="${CSS.escape(a.dataset.t)}"]` : ''}`;
    else if (a.dataset.nd) fk = `[data-nd="${CSS.escape(a.dataset.nd)}"]`;
  }
  $('#e-ring', root).innerHTML = ringSVG(pr.pct);
  $('#e-stages', root).innerHTML = stagesHTML(reg, rec, pr);
  const pane = $('#e-pane', root);
  if (S.view === 'paper') pane.innerHTML = renderPaper(reg, rec);
  else {
    if (!opts.keepPane) pane.innerHTML = stagePane(reg, rec);
    $('#e-rail', root).innerHTML = railHTML(reg, rec, pr);
    $('#e-aside', root).innerHTML = asideHTML(reg, rec);
  }
  if (fk) { const el = $(fk, root); if (el) { el.focus({ preventScroll: true }); if (sel && el.setSelectionRange && sel[0] != null) try { el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* not a text field */ } } }
  rec.updated = Date.now();
  rec.pct = pr.pct;
  persist();
}

/* ---------- actions ---------- */
function setVal(rec, k, v, multiSel, setOnly) {
  const d = rec.data;
  if (multiSel) { const cur = getP(d, k) || []; setP(d, k, cur.includes(v) ? cur.filter(x => x !== v) : [...cur, v]); }
  else { const cur = getP(d, k); setP(d, k, !setOnly && String(cur) === String(v) ? undefined : v); }
  if (!has(getP(d, k))) { rec.cleared = rec.cleared || {}; rec.cleared[k] = 1; }
  if (rec.auto) delete rec.auto[k];
  if (k === 'nves') rec.auto.nves = undefined;
  if (k.startsWith('sten.') && k.endsWith('.na')) { const t = k.split('.')[1]; if (getP(d, k)) setP(d, `sten.${t}.n`, undefined); }
  if (k.startsWith('sten.') && k.endsWith('.n') && has(getP(d, k))) { const t = k.split('.')[1]; setP(d, `sten.${t}.na`, undefined); }
}
/* the hospital system's full numbers for a sample patient: the masked ones with zero-filled middles, never a real number */
function fullCnic(p) { const r = mulberry(p.id * 17 + 3); return p.cnic.slice(0, 5) + '-00' + String(Math.floor(r() * 1e5)).padStart(5, '0') + '-' + p.cnic.slice(-1); }
function fullPhone(p) { const r = mulberry(p.id * 29 + 5); return p.phone.slice(0, 5) + '00' + String(Math.floor(r() * 1e3)).padStart(3, '0') + p.phone.slice(-2); }
function prefillFromHIS(rec, p) {
  const d = rec.data, a = rec.auto = rec.auto || {};
  const set = (k, v) => { if (has(v)) { d[k] = v; a[k] = 'his'; } };
  rec.pid = p.id;
  const bdate = new Date(p.by, 0, 1 + p.bd);
  set('name', p.name); set('ptId', p.mr); set('dob', ymd(bdate.getTime())); set('gender', p.sex ? 'Female' : 'Male');
  set('cnic', fullCnic(p)); set('cell', fullPhone(p)); set('city', p.city);
  if (REGS[rec.reg].key === 'cathpci') {
    set('lang', p.lang); const c = CENTRES[p.c];
    set('payer', ['Private health insurance', 'Private', 'Corporate', 'Welfare'][p.payer ?? (p.id % 7 < 4 ? 0 : p.id % 7 === 4 ? 1 : p.id % 7 === 5 ? 3 : 2)]);
    const now = new Date(); now.setMinutes(now.getMinutes() - 95);
    set('admId', String(200 + (p.id * 37) % 7800)); set('cathId', String(3000 + (p.id * 53) % 6900));
    if (!d.arrival) set('arrival', ymd(now.getTime()) + ' ' + hm(now.getTime()));
    if (!d.admit) { now.setMinutes(now.getMinutes() + 12); set('admit', ymd(now.getTime()) + ' ' + hm(now.getTime())); }
    void c;
  } else set('payer', 'Private health insurance');
  if (p.recs && p.recs.length) rec.prev = true;
}
function act(rec, el) {
  const reg = REGS[rec.reg], d = rec.data, A = el.dataset.act;
  const yesNo = (keys, v = 'No') => keys.forEach(k => { if (!has(d[k])) { d[k] = v; rec.auto[k] = 'tpl'; } });
  switch (A) {
    case 'stage': rec.stage = +el.dataset.s; refreshEntry(); scrollTo({ top: 0, behavior: 'smooth' }); return;
    case 'view': S.view = el.dataset.v; persist(); route(); return;
    case 'jump': { const s = $('#sec-' + el.dataset.sec); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    case 'finish': finishDialog(rec); return;
    case 'report': DLG.open(`<header><h2 id="dlg-t">Report, written from this record</h2><button type="button" class="btn sm ghost" data-close aria-label="Close">${ic('x')}</button></header><div class="keyn" style="margin-bottom:12px">${keyNums(reg, d)}</div><div class="report">${reportHTML(reg, d)}</div><p class="proto" style="margin-top:10px">In the live system this becomes the signed procedure report and the registry export.</p>`, 'wide'); return;
    case 'tpl': { const t = TEMPLATES[rec.reg][el.dataset.t], keys = []; for (const [k, v] of Object.entries(t)) if (!has(d[k])) { d[k] = v; rec.auto[k] = 'tpl'; keys.push(k); } rec.tpl = { name: el.dataset.t, keys }; toast(`${el.dataset.t}: ${keys.length} routine answers filled. Check them; outcomes are still yours to answer.`); break; }
    case 'allno': { const sec = reg.stages.flatMap(s => s.secs).find(s => s.id === el.dataset.sec); let n = 0; sec.fields.forEach(f => { if (f.type === 'yn' && vis(f, d, d) && !has(d[f.id])) { d[f.id] = 'No'; n++; } }); toast(`${n} answers set to No`); break; }
    case 'now': { const k = el.dataset.k; d[k] = nowDT(); delete rec.auto[k]; break; }
    case 'medsno': yesNo(medKeys(el.dataset.col, MEDS)); break;
    case 'pmno': yesNo(medKeys('p', PMEDS)); break;
    case 'pmset': { const set = el.dataset.t === 'stemi' ? ['ufh', 'asa', 'tica'] : ['ufh', 'asa', 'clop']; PMEDS.forEach(([k]) => { d['mp_' + k] = set.includes(k) ? 'Yes' : 'No'; rec.auto['mp_' + k] = 'tpl'; }); break; }
    case 'medstd': { const p2 = d.mp_tica === 'Yes' ? 'tica' : d.mp_pras === 'Yes' ? 'pras' : 'clop'; const yes = ['asa', p2, 'statin', 'bb', +d.lvef < 40 || d.dm === 'Yes' || d.htn === 'Yes' ? 'ace' : null].filter(Boolean); MEDS.forEach(([k]) => { if (!has(d['md_' + k])) { d['md_' + k] = yes.includes(k) ? 'Yes' : 'No'; rec.auto['md_' + k] = 'tpl'; } }); toast('Standard set after PCI filled. Change any that differ.'); break; }
    case 'medcopy': MEDS.forEach(([k]) => { if (has(d['mh_' + k])) { d['md_' + k] = d['mh_' + k]; rec.auto['md_' + k] = 'copy'; } }); break;
    case 'medprev': { const r = mulberry((rec.pid || 1) * 13); MEDS.forEach(([k]) => { d['mh_' + k] = ({ asa: r() < .9, statin: r() < .85, bb: r() < .6, ace: r() < .35, arb: r() < .2, clop: r() < .25 })[k] ? 'Yes' : 'No'; rec.auto['mh_' + k] = 'copy'; }); toast('Home medicines copied from the last visit'); break; }
    case 'terr': d._terr = d._terr === el.dataset.t ? null : el.dataset.t; break;
    case 'restnormal': { d.sten = d.sten || {}; TERR.forEach(T => { const v = d.sten[T.id] || {}; if (!has(v.n) && !v.na) d.sten[T.id] = { ...v, n: '0' }; }); break; }
    case 'treat': { const T = TERR.find(t => t.id === el.dataset.t); const v = (d.sten || {})[T.id] || {}; d.lesions = d.lesions || []; const L = { _terr: T.id, segs: T.short, sten: v.n }; if (d.cadp === 'STEMI' && !d.lesions.length) L.culprit = 'Yes'; d.lesions.push(L); toast(`Lesion ${d.lesions.length} added: ${T.short} ${v.n}%`); break; }
    case 'addles': d.lesions = d.lesions || []; d.lesions.push({}); break;
    case 'delles': d.lesions.splice(+el.dataset.i, 1); break;
    case 'typical': { const L = d.lesions[+el.dataset.i]; Object.assign(L, { gw: L.gw || 'Yes', post: has(L.post) ? L.post : '0', timiPost: L.timiPost || '3', dev: L.dev || 'Yes' }); toast('Wire across, 0% residual, TIMI 3, device deployed. Change if different.'); break; }
    case 'adddev': d.devices = d.devices || []; d.devices.push({ lesion: 1 }); break;
    case 'deldev': d.devices.splice(+el.dataset.i, 1); break;
    case 'scan': {
      const r = mulberry(Date.now() % 100000), des = STENTS.slice(0, 8), nm = des[Math.floor(r() * des.length)];
      const dia = ['2.75', '3.0', '3.0', '3.5', '2.5'][Math.floor(r() * 5)], len = ['15', '18', '23', '28', '33'][Math.floor(r() * 5)];
      const L = d.lesions || [], li = L.findIndex(x => x.dev !== 'No');
      d.devices = d.devices || []; d.devices.push({ name: nm, lesion: (li < 0 ? 0 : li) + 1, serial: String(1000000 + Math.floor(r() * 8999999)), dia, len });
      rec.auto['devices.' + (d.devices.length - 1) + '.name'] = 'scan';
      toast(`Scanned: ${nm} ${dia} × ${len} mm. In this prototype the scan is simulated.`); break;
    }
    case 'fetchlabs': {
      const f = reg.stages.flatMap(s => s.secs).flatMap(s => s.fields).find(x => x.id === el.dataset.f); const r = mulberry((rec.pid || 3) * 31 + f.id.length);
      const base = { tnI: () => (r() * 18).toFixed(2), tnT: () => (r() * .9).toFixed(2), ckmb: () => (r() * 60).toFixed(1), creat: () => (.7 + r() * .7).toFixed(2), hb: () => (11.5 + r() * 4).toFixed(1), alb: () => (3.2 + r() * .9).toFixed(1), bnp: () => String(Math.round(400 + r() * 3000)), plt: () => String(Math.round(160 + r() * 180)), a1c: () => (5.6 + r() * 2.4).toFixed(1), trop: () => (r() * 2).toFixed(2) };
      d.lab = d.lab || {}; let n = 0;
      f.rows.forEach(([rw]) => f.cols.forEach(([c]) => { const k = rw + '_' + c; if (!has(d.lab[k]) && (c !== 'post' || ['creat', 'hb', 'tnI'].includes(rw))) { d.lab[k] = base[rw] ? base[rw]() : ''; rec.auto['lab.' + k] = 'lab'; n++; } }));
      toast(`${n} results fetched from the lab system (simulated in this prototype)`); break;
    }
    case 'blankpt': rec.blank = true; rec.stage = 0; refreshEntry(); setTimeout(() => { const i = $('[data-in="name"]'); if (i) i.focus(); }, 30); return;
    case 'untpl': { const t = TEMPLATES[rec.reg][rec.tpl.name]; let n = 0; rec.tpl.keys.forEach(k => { if (rec.auto[k] === 'tpl' && d[k] === t[k]) { delete d[k]; delete rec.auto[k]; n++; } }); rec.tpl = null; toast(`${n} template answers removed`); break; }
    case 'pick': { const p = patientById(+el.dataset.pid); prefillFromHIS(rec, p); toast(`${p.name}: details filled from the hospital system`); break; }
    case 'goto': { DLG.close(); rec.stage = +el.dataset.st; refreshEntry(); setTimeout(() => { const t = $(`[data-f="${CSS.escape(el.dataset.k)}"]`) || $('#sec-' + el.dataset.sec); if (t) { t.scrollIntoView({ block: 'center' }); const c = t.querySelector('button, input'); if (c) c.focus({ preventScroll: true }); } }, 30); return; }
    default: return;
  }
  refreshEntry();
}
function finishDialog(rec) {
  const reg = REGS[rec.reg], pr = progress(reg, rec.data), miss = pr.items.filter(x => !x.ok);
  const now = miss.filter(m => m.si <= rec.stage), later = miss.filter(m => m.si > rec.stage);
  const close = `<button type="button" class="btn sm ghost" data-close aria-label="Close">${ic('x')}</button>`;
  if (now.length) {
    const byStage = reg.stages.map((s, i) => [s, now.filter(m => m.si === i)]).filter(([, a]) => a.length);
    DLG.open(`<header><h2 id="dlg-t">${now.length} required answer${now.length > 1 ? 's' : ''} left</h2>${close}</header><p class="muted">Everything is saved as you go. Finish these now, or come back later: the draft stays on the worklist.</p>${byStage.map(([s, a]) => `<h3 style="margin-top:14px">${esc(s.t)}</h3><div class="miss">${a.slice(0, 12).map(m => `<button type="button" data-act="goto" data-st="${m.si}" data-sec="${m.sec}" data-k="${esc(m.k)}"><span>${esc(m.l)}</span><small>Go ${ic('chev')}</small></button>`).join('')}${a.length > 12 ? `<p class="muted" style="padding:8px 4px">and ${a.length - 12} more</p>` : ''}</div>`).join('')}<div class="btns" style="justify-content:flex-end"><button type="button" class="btn" data-close>Keep as draft</button></div>`);
    return;
  }
  const p = recPatient(rec), home = S.user && S.user.id !== 'exec' ? ['today', S.user.id === 'doc' ? 'today’s list' : 'the worklist'] : ['patients', 'patients'];
  const stats = `<div class="keyn" style="margin-bottom:14px"><div><span>Time on the form</span><b>${mmss(rec.ms || 0)}</b></div><div><span>Clicks and taps</span><b>${rec.clicks || 0}</b></div></div>`;
  const links = `<div class="btns" style="justify-content:flex-end;margin-top:16px">${p ? `<a class="btn" href="#patient-${p.id}" data-close>Open patient</a>` : ''}<a class="btn pri" href="#${home[0]}" data-close>Back to ${home[1]}</a></div>`;
  if (later.length) {
    const nx = reg.stages[later[0].si], st = reg.stages[rec.stage];
    rec.part = rec.stage; persist();
    DLG.open(`<header><h2 id="dlg-t">${esc(st.t)} done</h2>${close}</header>${stats}<p style="margin-bottom:12px">Everything up to ${esc(st.t.toLowerCase())} is complete. Next is ${esc(nx.t.toLowerCase())}, by ${esc(nx.by)}: ${later.length} answer${later.length > 1 ? 's' : ''}, waiting on their worklist.</p><div class="report" style="max-height:300px;overflow:auto">${reportHTML(reg, rec.data)}</div>${links}`, 'wide');
    refreshEntry();
    return;
  }
  rec.status = 'complete'; rec.done = Date.now(); persist();
  DLG.open(`<header><h2 id="dlg-t">Record complete</h2>${close}</header>${stats}<p style="margin-bottom:12px">Saved to the registry. The report below is drafted from the answers${reg.key === 'cathpci' ? ', and the 30-day follow-up call is on the follow-up list' : ''}.</p><div class="report" style="max-height:320px;overflow:auto">${reportHTML(reg, rec.data)}</div>${links}`, 'wide');
  refreshEntry();
}

function bindEntry(id) {
  const root = $('.entry-root'); if (!root) return;
  ENTRY.id = id; ENTRY.root = root;
  const rec = S.recs[id];
  refreshEntry();
  root.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('button, input, select, label, [data-terr], a')) { rec.clicks = (rec.clicks || 0) + 1; const c = $('#e-clicks', root); if (c) c.textContent = rec.clicks; }
    const g = t.closest('[data-terr]');
    if (g && !t.closest('button')) { rec.data._terr = rec.data._terr === g.dataset.terr ? null : g.dataset.terr; refreshEntry(); return; }
    const sg = t.closest('[data-pid]');
    if (sg) { PTR.pending = false; act(rec, { dataset: { act: 'pick', pid: sg.dataset.pid } }); return; }
    const b = t.closest('button[data-k]:not([data-act])');
    if (b && !b.disabled) { PTR.pending = false; setVal(rec, b.dataset.k, b.dataset.v, b.dataset.m === '1', b.dataset.set === '1'); refreshEntry(); return; }
    const a = t.closest('[data-act]');
    if (a) { PTR.pending = false; if (a.tagName === 'A' && a.dataset.act === 'jump') e.preventDefault(); act(rec, a); }
  });
  root.addEventListener('keydown', e => {
    const g = e.target.closest && e.target.closest('[data-terr]');
    if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); rec.data._terr = g.dataset.terr; refreshEntry(); const p = $('.terrpick button'); if (p) p.focus(); return; }
    const b = e.target.closest && e.target.closest('button.o[data-k]');
    if (!b || e.ctrlKey || e.metaKey || e.altKey) return;
    const grp = [...b.parentElement.querySelectorAll('button.o[data-k]')], key = e.key.toLowerCase();
    let tgt = null;
    if (key === 'y' || key === 'n') tgt = grp.find(x => x.dataset.v.toLowerCase().startsWith(key));
    else if (/^[1-9]$/.test(key)) tgt = grp[+key - 1];
    if (tgt) { e.preventDefault(); tgt.click(); }
  });
  root.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.find) { findSuggest(t.value); return; }
    const k = t.dataset.in; if (!k) return;
    let v = t.value;
    if (t.dataset.mask === 'cnic') { const dg = v.replace(/\D/g, '').slice(0, 13); v = dg.length > 12 ? dg.slice(0, 5) + '-' + dg.slice(5, 12) + '-' + dg.slice(12) : dg.length > 5 ? dg.slice(0, 5) + '-' + dg.slice(5) : dg; if (t.value !== v) t.value = v; if (dg.length === 13 && !has(rec.data.gender)) { rec.data.gender = +dg[12] % 2 ? 'Male' : 'Female'; rec.auto.gender = 'cnic'; toast(`Gender set to ${rec.data.gender.toLowerCase()} from the CNIC`); refreshEntry(); } }
    if (t.dataset.mask === 'phone') { const dg = v.replace(/\D/g, '').slice(0, 11); v = dg.length > 4 ? dg.slice(0, 4) + '-' + dg.slice(4) : dg; if (t.value !== v) t.value = v; }
    if (t.dataset.part) {
      const cur = (getP(rec.data, k) || ' ').split(' '); let dd = cur[0] || '', tt = cur[1] || '';
      if (t.dataset.part === 'd') dd = v; else tt = v;
      setP(rec.data, k, (dd || tt) ? (dd + ' ' + tt) : undefined);
    } else setP(rec.data, k, v);
    if (rec.auto) delete rec.auto[k];
    rec.updated = Date.now();
    const asd = $('#e-aside', root); if (asd) asd.innerHTML = asideHTML(REGS[rec.reg], rec);
  });
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.nd) { setP(rec.data, t.dataset.nd, t.checked ? 'ND' : undefined); refreshEntry(); return; }
    if (t.dataset.part === 't') { const k = t.dataset.in, dg = t.value.replace(/\D/g, ''); let tt = t.value; if (dg.length === 3) tt = '0' + dg[0] + ':' + dg.slice(1); else if (dg.length === 4) tt = dg.slice(0, 2) + ':' + dg.slice(2); else if (dg.length <= 2 && dg) tt = pad(dg) + ':00'; const cur = (getP(rec.data, k) || ' ').split(' '); let dd = cur[0]; if (!dd) dd = ymd(TODAY.getTime()); setP(rec.data, k, dd + ' ' + tt); }
    if (t.dataset.in || t.dataset.part) { if (PTR.down) PTR.pending = true; else requestAnimationFrame(() => refreshEntry()); }
  });
  ENTRY.timer = setInterval(() => { if (document.visibilityState === 'visible' && rec.status !== 'complete' && ENTRY.root && ENTRY.root.isConnected) { rec.ms = (rec.ms || 0) + 1000; const tEl = $('#e-time', root); if (tEl) tEl.textContent = mmss(rec.ms); } }, 1000);
  VIEW.timers.push(ENTRY.timer);
}
function findSuggest(q) {
  const box = $('#e-sugg'); if (!box) return;
  q = q.trim().toLowerCase();
  if (q.length < 2) { box.hidden = true; return; }
  const out = [], ci = S.user && S.user.centre !== 'all' ? S.user.centre : -1, digits = q.replace(/\D/g, '');
  const hit = p => p.name.toLowerCase().includes(q) || p.mr.toLowerCase().includes(q) || (digits.length >= 4 && p.cnic.replace(/\D/g, '').startsWith(digits));
  for (let i = DB.pats.length - 1; i >= 0 && out.length < 8; i--) { const p = DB.pats[i]; if (p.c === ci && hit(p)) out.push(p); }
  for (let i = DB.pats.length - 1; i >= 0 && out.length < 8; i--) { const p = DB.pats[i]; if (p.c !== ci && hit(p)) out.push(p); }
  box.innerHTML = out.length ? out.map(p => `<button type="button" data-pid="${p.id}"><b>${esc(p.name)}</b><small>${esc(p.mr)}</small><small>${p.sex ? 'F' : 'M'} · ${ageOf(p)} y · ${esc(p.city)}</small><small>${esc(CENTRES[p.c].name)}</small></button>`).join('') : `<p class="muted" style="padding:12px 14px">No match. Use “New patient”.</p>`;
  box.hidden = false;
}
function newRecord(reg, pid, extra = {}) {
  const id = 'r' + (S.seq++), u = S.user || {};
  const rec = { id, reg, pid: null, data: {}, auto: {}, stage: 0, created: Date.now(), updated: Date.now(), status: 'draft', clicks: 0, ms: 0, by: u.id, centre: u.centre === 'all' || u.centre == null ? 0 : u.centre, ...extra };
  S.recs[id] = rec;
  if (pid != null) prefillFromHIS(rec, patientById(pid));
  persist();
  return rec;
}
/* where a record stands: the first stage with required answers left, and which stage is the operator's */
const labIdx = reg => reg.stages.findIndex(s => s.id === 'lab' || s.id === 'proc');
function firstOpen(rec) {
  const reg = REGS[rec.reg], pr = progress(reg, rec.data), i = pr.st.findIndex(s => s.ok < s.n);
  return { i: i < 0 ? reg.stages.length - 1 : i, pr, done: i < 0 };
}
function stageDots(rec, pr) {
  const reg = REGS[rec.reg]; pr = pr || progress(reg, rec.data);
  return `<span class="sdots">${reg.stages.map((s, i) => { const p = pr.st[i], st = !p.n ? 'o' : p.ok === p.n ? 'd' : p.ok ? 'p' : ''; return `<span class="${st}" title="${esc(s.t)}: ${!p.n ? 'nothing required' : p.ok === p.n ? 'done' : (p.n - p.ok) + ' answers left'}"><i aria-hidden="true"></i>${esc(s.t)}</span>`; }).join('')}</span>`;
}
/* a change that arrives while the pointer is down waits for the click, so the button under the pointer is not replaced first */
const PTR = { down: false, pending: false };
document.addEventListener('pointerdown', () => { PTR.down = true; }, true);
document.addEventListener('pointercancel', () => { PTR.down = false; }, true);
document.addEventListener('pointerup', () => { PTR.down = false; if (PTR.pending) setTimeout(() => { if (PTR.pending) { PTR.pending = false; refreshEntry(); } }, 0); }, true);
/* the finish dialog lives outside the record, so its "go to" buttons are handled here */
document.addEventListener('click', e => { const g = e.target.closest('#dlg [data-act="goto"]'); if (g && ENTRY.id && S.recs[ENTRY.id]) act(S.recs[ENTRY.id], g); });
