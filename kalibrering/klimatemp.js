// Kalibrering av temperaturen på klimasiden mot målinger (SNOMODELL.md del 10). Kjør klimatemp.py først.
// 1. ERA5 og analysen mot målt døgntemperatur, per måned og for nedbørsdøgn og tørre døgn hver for seg.
// 2. Ulike justeringer av ERA5 (K.localOffsets / K.wetDryOffsets): temperaturfeil mot målt og snødybde mot målt.
// Mål: åtte Frost-stasjoner og to stedsserier fra Netatmo (Almåslia og Bjorli hyttefelt).
const { K, rd, sites, obsSeries, fs } = require('./klimafelles.js');
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
const f1 = v => Number.isFinite(v) ? (v >= 0 ? '+' : '') + v.toFixed(1) : '   –';
const WET = +(process.env.WET || 1);     // mm/døgn i ERA5 som skiller nedbørsdøgn fra tørre døgn

const targets = sites.map(x => ({ ...x }));
for (const id of ['SN61630', 'SN61620', 'SN61580', 'SN16845', 'SN60670', 'SN61070', 'SN60225', 'SN60620']){
  const s = rd(id + '.json'); targets.push({ id, name: `${s.name} (${s.masl} moh)`, obs: s.obs, sd: s.obs.sd, grp: id.startsWith('SN60') || id === 'SN61070' ? 'S' : 'B' });
}
for (const t of targets){
  if (!fs.existsSync(`klima/${t.id}_era.json`) || !fs.existsSync(`klima/${t.id}_hf.json`)){ t.skip = true; continue; }
  t.era = K.parseDaily(rd(t.id + '_era.json')); t.hf = K.parseDaily(rd(t.id + '_hf.json'));
  t.obsS = obsSeries(t.obs);
}
const T = targets.filter(t => !t.skip);

// ---- 1. avvik per måned, våte og tørre døgn ----
const MW = [11, 12, 1, 2, 3, 4];
function devs(ser, t, from){
  const o = { all: {}, wet: {}, dry: {} }, P = new Map(t.era.time.map((d, i) => [d, t.era.P[i]]));
  for (let i = 0; i < ser.time.length; i++){
    const d = ser.time[i], ob = t.obs.T[d]; if (ob == null || ser.T[i] == null || (from && d < from)) continue;
    const m = +d.slice(5, 7), w = (P.get(d) ?? 0) >= WET ? 'wet' : 'dry';
    for (const k of ['all', w]) (o[k][m] = o[k][m] || []).push(ser.T[i] - ob);
  }
  return o;
}
console.log(`\n1. Avvik mot målt døgntemperatur (°C), nov–apr: alle / nedbørsdøgn (ERA5 ≥ ${WET} mm) / tørre døgn`);
for (const t of T){
  const e = devs(t.era, t), h = devs(t.hf, t), eh = devs(t.era, t, '2023-01-01');
  const w = (o, k) => f1(mean(MW.flatMap(m => o[k][m] || [])));
  const n = MW.flatMap(m => e.all[m] || []).length;
  console.log(`  ${t.name.padEnd(36)} n=${String(n).padStart(4)}  ERA5 ${w(e, 'all')} / ${w(e, 'wet')} / ${w(e, 'dry')}   ERA5 fra 2023 ${w(eh, 'all')} / ${w(eh, 'wet')} / ${w(eh, 'dry')}   analyse ${w(h, 'all')} / ${w(h, 'wet')} / ${w(h, 'dry')}`);
  if (process.env.V) console.log('      ERA5 per måned (våt/tørr): ' + MW.map(m => `${m}: ${f1(mean(e.wet[m] || []))}/${f1(mean(e.dry[m] || []))}`).join('  '));
}

// forholdet seNorge / ERA5 for nedbøren nov–apr fra 2010
function snRatio(t){
  const sn = rd(t.id + '_sn.json'), d0 = Date.UTC(1980, 8, 1); let e = 0, s = 0;
  t.era.time.forEach((d, i) => { const m = +d.slice(5, 7), v = sn.rr[Math.round((Date.parse(d) - d0) / 864e5)]; if ((m >= 11 || m <= 4) && d >= '2010-09-01' && t.era.P[i] != null && v != null){ e += t.era.P[i]; s += v; } });
  return s / e;
}
// ---- 2. justeringer ----
// navn → funksjon(t) som gir justert ERA5 for målet
const share = s => t => K.applyOffsets(t.era, K.localOffsets(t.era, t.hf, '2023-01-01', s));
const METHODS = {
  'ERA5 rå': t => t.era,
  'analyse 30 % (som før)': share(0.3),
  'analyse 100 %': share(1),
  'analyse våt/tørr': t => K.applyWetDry(t.era, K.wetDryOffsets(t.era, t.hf, '2023-01-01', WET)),
  'målt, per måned': t => { const o = K.localOffsets(t.era, t.obsS, '2010-01-01', 1); for (const k of ['Tx', 'Tn']) o[k] = o[k].map((v, m) => v === 0 ? o.T[m] : v); return K.applyOffsets(t.era, o); },
  'målt våt/tørr': t => K.applyWetDry(t.era, K.wetDryOffsets(t.era, t.obsS, '2010-01-01', WET)),
  'målt kvantil våt/tørr': t => K.applyQM(t.era, K.qmOffsets(t.era, t.obsS, '2010-01-01', WET)),
  'målt kvantil + seNorge-nedbør': t => { const a = K.applyQM(t.era, K.qmOffsets(t.era, t.obsS, '2010-01-01', WET)); const f = snRatio(t); return { ...a, P: a.P.map(v => v == null ? v : v * f) }; },
  ...Object.fromEntries((process.env.PF || '').split(',').filter(Boolean).flatMap(f => [
    [`målt kvantil, nedbør × ${f}`, t => { const a = K.applyQM(t.era, K.qmOffsets(t.era, t.obsS, '2010-01-01', WET)); return { ...a, P: a.P.map(v => v == null ? v : v * f) }; }],
    [`målt kvantil, nedbør × ${f} under 1 °C`, t => { const a = K.applyQM(t.era, K.qmOffsets(t.era, t.obsS, '2010-01-01', WET)); return { ...a, P: a.P.map((v, i) => v == null ? v : v * (a.T[i] < 1 ? f : 1)) }; }]])),
  'analyse kvantil våt/tørr': t => K.applyQM(t.era, K.qmOffsets(t.era, t.hf, '2023-01-01', WET)),
};
for (const s of (process.env.SH || '').split(',').filter(Boolean)){
  const [a, b] = s.split('/').map(Number);
  METHODS[`analyse våt ${a} tørr ${b}`] = t => K.applyWetDry(t.era, K.wetDryOffsets(t.era, t.hf, '2023-01-01', WET, a, b));
}
const wins = { jul: ['2021-12-20', '2021-12-28'], vinterferie: ['2022-02-14', '2022-02-27'], påske: ['2022-03-25', '2022-04-20'] };
function snowEval(t, forcing){
  const M = [], O = [], W = {}; for (const k in wins) W[k] = { m: [], o: [] };
  for (const q of K.simulateSeasons(forcing, 2010, 2026)){
    const y = q.year + 1, obs = new Array(K.SEASON_DAYS).fill(null);
    for (const [d, v] of Object.entries(t.sd)) if (d >= `${y - 1}-09-01` && d <= `${y}-06-30`) obs[K.seasonIdx(d)] = v;
    const x = []; for (let i = K.seasonIdx('2021-10-01'); i <= K.seasonIdx('2022-05-31'); i++) if (obs[i] != null && Number.isFinite(q.depth[i])) x.push(i);
    if (x.length < 60) continue;
    for (const i of x){ M.push(q.depth[i]); O.push(obs[i]); for (const k in wins) if (i >= K.seasonIdx(wins[k][0]) && i <= K.seasonIdx(wins[k][1])){ W[k].m.push(q.depth[i]); W[k].o.push(obs[i]); } }
  }
  return { M, O, W };
}
console.log('\n2. Justeringer av ERA5. Temperatur: avvik / gjennomsnittlig feil mot målt (nov–apr), og avvik på nedbørsdøgn / tørre døgn.');
console.log('   Snø: snitt modell/målt, feil, og andel døgn med ≥ 10 cm (modell/målt) rundt jul, vinterferie og påske.');
for (const grp of ['B', 'S']){
  console.log(grp === 'B' ? '\n== Bjorli og Lesja ==' : '\n== Stordalen og Sunnmøre ==');
  for (const [name, fn] of Object.entries(METHODS)){
    const dv = { all: [], wet: [], dry: [] }, mae = [], sn = [];
    for (const t of T.filter(t => t.grp === grp)){
      let adj; try { adj = fn(t); } catch (e){ console.log('feil', name, t.id, e.message); continue; }
      const o = devs(adj, t); for (const k in dv) dv[k].push(mean(MW.flatMap(m => o[k][m] || [])));
      mae.push(mean(MW.flatMap(m => o.all[m] || []).map(Math.abs)));
      if (t.sd && Object.keys(t.sd).length > 300) sn.push(snowEval(t, adj));
      if (process.env.PER) console.log(`      ${t.name.padEnd(34)} ${f1(o && mean(MW.flatMap(m => o.all[m] || [])))} våt ${f1(mean(MW.flatMap(m => o.wet[m] || [])))} tørr ${f1(mean(MW.flatMap(m => o.dry[m] || [])))}` + (t.sd && Object.keys(t.sd).length > 300 ? (r => `  snø ${mean(r.M).toFixed(0)}/${mean(r.O).toFixed(0)} feil ${mean(r.M.map((v, i) => Math.abs(v - r.O[i]))).toFixed(1)}`)(sn[sn.length - 1]) : ''));
    }
    const M = sn.flatMap(r => r.M), O = sn.flatMap(r => r.O);
    let s = `  ${name.padEnd(26)} temp ${f1(mean(dv.all))} / ${mean(mae).toFixed(1)}  våt ${f1(mean(dv.wet))} tørr ${f1(mean(dv.dry))} | snø ${mean(M).toFixed(0)}/${mean(O).toFixed(0)} cm feil ${mean(M.map((v, i) => Math.abs(v - O[i]))).toFixed(1)}`;
    for (const k in wins){ const m = sn.flatMap(r => r.W[k].m), o = sn.flatMap(r => r.W[k].o); s += ` | ${k} ${mean(m).toFixed(0)}/${mean(o).toFixed(0)} (${(100 * m.filter(v => v >= 10).length / m.length).toFixed(0)}/${(100 * o.filter(v => v >= 10).length / o.length).toFixed(0)} %)`; }
    console.log(s);
  }
}

// ---- 3. nedbør ----
console.log('\n3. Nedbør nov–apr, mm/døgn: ERA5 / analyse (fra 2023) / seNorge / målt');
for (const t of T){
  const sn = rd(t.id + '_sn.json'), d0 = Date.UTC(1980, 8, 1), snP = d => sn.rr[Math.round((Date.parse(d) - d0) / 864e5)];
  const w = d => { const m = +d.slice(5, 7); return (m >= 11 || m <= 4) && d >= '2010-09-01'; };
  const e = [], s = [], o = [], h = [], e2 = [];
  t.era.time.forEach((d, i) => { if (w(d) && t.era.P[i] != null && snP(d) != null){ e.push(t.era.P[i]); s.push(snP(d)); if (t.obs.P && t.obs.P[d] != null) o.push(t.obs.P[d]); } });
  t.hf.time.forEach((d, i) => { if (w(d) && t.hf.P[i] != null){ h.push(t.hf.P[i]); const j = t.era.time.indexOf(d); if (j >= 0 && t.era.P[j] != null) e2.push(t.era.P[j]); } });
  console.log(`  ${t.name.padEnd(36)} ${mean(e).toFixed(2)} / ${mean(h).toFixed(2)} (ERA5 samme døgn ${mean(e2).toFixed(2)}) / ${mean(s).toFixed(2)} / ${o.length > 300 ? mean(o).toFixed(2) : '–'}`);
}
