// Lager ../sammenlign-data.js til sammenlign.html: snøsjanse og temperatur julaften, i vinterferien og i påsken,
// Bjorli hyttefelt mot Almåslia. Samme regnegang som klima.html: ERA5 flyttet til målt temperatur
// (klima-lokal.js), sju klimamodeller korrigert mot justert ERA5 for 1991–2020, og snømodellen kjørt vinter
// for vinter. Kjør klimatemp.py (om, cmip) og klimalokal.js først.
const { K, rd, sites, fs } = require('./klimafelles.js');
require('../klima-lokal.js');
const MODELS = [['CMCC_CM2_VHR4', 'CMCC-CM2-VHR4'], ['EC_Earth3P_HR', 'EC-Earth3P-HR'], ['FGOALS_f3_H', 'FGOALS-f3-H'], ['HiRAM_SIT_HR', 'HiRAM-SIT-HR'],
                ['MPI_ESM1_2_XR', 'MPI-ESM1-2-XR'], ['MRI_AGCM3_2_S', 'MRI-AGCM3-2-S'], ['NICAM16_8S', 'NICAM16-8S']];
const THR = [1, 5, 10, 25, 50];                    // cm
const HIST = [1991, 2020], FUT = [2021, 2050];     // vintre etter året de slutter
const EASTERS = []; for (let y = 2027; y <= 2036; y++) EASTERS.push(y);
const idx = K.seasonIdx, range = (a, b) => { const o = []; for (let i = idx(a); i <= idx(b); i++) o.push(i); return o; };
// Dagene som teller for hver høytid (plass i sesongen, 1.9. = 0)
const EVENTS = [
  { id: 'jul', name: 'Julaften', sub: '24. desember', days: [range('2021-12-24', '2021-12-24')] },
  { id: 'vinterferie', name: 'Vinterferien', sub: 'uke 8, 18.–24. februar', days: [range('2022-02-18', '2022-02-24')] },
  { id: 'paske', name: 'Påsken', sub: 'palmesøndag–2. påskedag, de ti påskene 2027–2036', days: EASTERS.map(y => { const e = idx(K.easter(y)); const o = []; for (let i = e - 7; i <= e + 1; i++) o.push(i); return o; }) },
];
for (const y of EASTERS){ const e = idx(K.easter(y)), o = []; for (let i = e - 7; i <= e + 1; i++) o.push(i); EVENTS.push({ id: 'p' + y, name: 'Påsken ' + y, sub: K.easter(y), easter: K.easter(y), days: [o], single: true }); }
const D0 = idx('2021-10-01'), D1 = idx('2022-05-31');   // kurvene går 1.10.–31.5.
const r1 = v => Number.isFinite(v) ? Math.round(v * 10) / 10 : null, r3 = v => Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null;
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
const q = (a, p) => { if (!a.length) return NaN; const s = a.slice().sort((x, y) => x - y), k = (s.length - 1) * p, lo = Math.floor(k), hi = Math.ceil(k); return s[lo] + (s[hi] - s[lo]) * (k - lo); };

// Vintre: snødybde fra snømodellen og døgnmiddeltemperatur, begge på plass i sesongen.
function winters(series, y0, y1){
  const sims = K.simulateSeasons(series, y0 - 1, y1 - 1), out = [];
  const pos = new Map(series.time.map((t, i) => [t, i]));
  for (const s of sims){
    const T = new Float32Array(K.SEASON_DAYS).fill(NaN), Tx = new Float32Array(K.SEASON_DAYS).fill(NaN);
    for (let i = pos.get(`${s.year}-09-01`); i < series.time.length && series.time[i] <= `${s.year + 1}-06-30`; i++){
      if (series.T[i] != null){ T[idx(series.time[i])] = series.T[i]; Tx[idx(series.time[i])] = series.Tx[i] ?? NaN; }
    }
    out.push({ year: s.year + 1, depth: s.depth, T, Tx });
  }
  return out.filter(w => Number.isFinite(w.depth[idx('2022-04-25')]));
}
function stats(ws){
  const o = { n: ws.length, ev: {} };
  for (const e of EVENTS){
    const d = [], t = [], tx = [];
    for (const w of ws) for (const grp of e.days) for (const i of grp){ if (Number.isFinite(w.depth[i])) d.push(w.depth[i]); if (Number.isFinite(w.T[i])) t.push(w.T[i]); if (Number.isFinite(w.Tx[i])) tx.push(w.Tx[i]); }
    o.ev[e.id] = { p: THR.map(x => r3(d.filter(v => v >= x).length / d.length)), d10: r1(q(d, 0.1)), d50: r1(q(d, 0.5)), d90: r1(q(d, 0.9)),
                   t: r1(mean(t)), t10: r1(q(t, 0.1)), t50: r1(q(t, 0.5)), t90: r1(q(t, 0.9)), tx: r1(mean(tx)), mild: r3(t.filter(v => v > 0).length / t.length) };
  }
  // kurver gjennom vinteren: andel vintre med minst 10 og 25 cm, og middeltemperatur (glattet over 7 døgn)
  const c = { p10: [], p25: [], t: [] };
  for (let i = D0; i <= D1; i++){
    const d = ws.map(w => w.depth[i]).filter(Number.isFinite);
    c.p10.push(r3(d.filter(v => v >= 10).length / d.length)); c.p25.push(r3(d.filter(v => v >= 25).length / d.length));
    const t = []; for (const w of ws) for (let k = i - 3; k <= i + 3; k++) if (Number.isFinite(w.T[k])) t.push(w.T[k]);
    c.t.push(r1(mean(t)));
  }
  o.curve = c;
  return o;
}
const out = { laget: new Date().toISOString().slice(0, 10), thr: THR, hist: HIST, fut: FUT, d0: D0,
  events: EVENTS.map(e => ({ id: e.id, name: e.name, sub: e.sub, easter: e.easter || null, single: !!e.single })), models: [], sites: [] };
const have = MODELS.filter(([id]) => sites.every(s => fs.existsSync(`${__dirname}/klima/${s.id}_${id}.json`)));
out.models = have.map(m => m[1]);
for (const s of sites){
  const cal = globalThis.KlimaLokal.find(x => x.id === s.id);
  const eraRaw = K.parseDaily(rd(s.id + '_era.json')), era = K.applyLocal(eraRaw, cal);
  const o = { id: s.id, name: s.short, elev: s.elev, kilde: cal.kilde, eraRaw: stats(winters(eraRaw, HIST[0], HIST[1])), era: stats(winters(era, HIST[0], HIST[1])),
              eraNy: stats(winters(era, 2017, 2026)), models: [] };
  const allH = [], allF = [];
  for (const [id, name] of have){
    const raw = K.parseDaily(rd(`${s.id}_${id}.json`)), corr = K.biasCorrection(raw, era, HIST[0], HIST[1]);
    if (!corr){ console.log('ingen korreksjon', s.id, id); continue; }
    const c = K.applyCorrection(raw, corr), h = winters(c, HIST[0] + 1, HIST[1]), f = winters(c, FUT[0], FUT[1]);
    allH.push(...h); allF.push(...f);
    o.models.push({ name, hist: stats(h), fut: stats(f) });
  }
  o.hist = stats(allH); o.fut = stats(allF);
  out.sites.push(o);
  const f = (st, e) => `${Math.round(100 * st.ev[e].p[2])} % (${st.ev[e].d50} cm, ${st.ev[e].t} °C)`;
  console.log(`\n${s.short}: ≥ 10 cm (median snødybde, middeltemperatur)`);
  for (const e of ['jul', 'vinterferie', 'paske', 'p2027']){
    console.log(`  ${e.padEnd(12)} ERA5 rå ${f(o.eraRaw, e)} | ERA5 justert 1991–2020 ${f(o.era, e)} | siste ti vintre ${f(o.eraNy, e)} | modeller 1992–2020 ${f(o.hist, e)} | 2021–2050 ${f(o.fut, e)}  spenn ${o.models.map(m => Math.round(100 * m.fut.ev[e].p[2])).join(' ')} % | ${o.models.map(m => m.fut.ev[e].t).join(' ')} °C`);
  }
}
fs.writeFileSync(__dirname + '/../sammenlign-data.js', `// Laget av kalibrering/sammenlign.js. Se SNOMODELL.md del 10.\n(typeof window !== 'undefined' ? window : globalThis).Sammenlign = ${JSON.stringify(out)};\n`);
console.log('\nmodeller:', out.models.join(', '), '| bytes', fs.statSync(__dirname + '/../sammenlign-data.js').size);
