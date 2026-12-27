// Snømodellen drevet med døgndata (som klimasiden) mot målt snødybde (Frost). Kjør sno.py først.
// Pådriv: rå ERA5, ERA5 justert mot finmasket analyse (localOffsets i klima-kjerne.js), analysen selv,
// og analysen med målt temperatur (og målt nedbør der den finnes), for å skille modellfeil fra pådrivsfeil.
const fs = require('fs');
global.window = globalThis; require('../snomodell.js'); require('../klima-kjerne.js');
const K = globalThis.Klima;
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
const VERBOSE = process.env.V === '1';
function withObs(hf, obs, useP){
  const d = { ...hf, T: hf.T.slice(), Tx: hf.Tx.slice(), Tn: hf.Tn.slice(), P: hf.P.slice() };
  for (let i = 0; i < hf.time.length; i++){
    const t = hf.time[i], o = obs.T && obs.T[t];
    if (o == null || hf.T[i] == null){ d.T[i] = d.Tx[i] = d.Tn[i] = null; continue; }   // bare døgn med måling teller
    const dx = o - hf.T[i]; d.T[i] = o;
    d.Tx[i] = obs.Tx && obs.Tx[t] != null && Object.keys(obs.Tx).length > 100 ? obs.Tx[t] : hf.Tx[i] + dx;
    d.Tn[i] = obs.Tn && obs.Tn[t] != null && Object.keys(obs.Tn).length > 100 ? obs.Tn[t] : hf.Tn[i] + dx;
    if (useP && obs.P && obs.P[t] != null) d.P[i] = obs.P[t];
  }
  return d;
}
const all = {};
for (const f of fs.readdirSync('frost_sno').filter(f => f.endsWith('.json'))){
  const s = JSON.parse(fs.readFileSync('frost_sno/' + f)); if (Object.keys(s.sd).length < 100) continue;
  const era = K.parseDaily(s.era), hf = K.parseDaily(s.hf), off = K.localOffsets(era, hf, '2023-01-01', 0.3), full = K.localOffsets(era, hf, '2023-01-01');
  const dT = {}; for (let i = 0; i < hf.time.length; i++){ const t = hf.time[i], m = +t.slice(5, 7); if ((m >= 11 || m <= 4) && s.obs.T && s.obs.T[t] != null){ (dT.hf = dT.hf || []).push(hf.T[i] - s.obs.T[t]); (dT.era = dT.era || []).push(era.T[i] - s.obs.T[t]); } }
  console.log(`\n${s.name} (${s.masl} moh). Vinter (nov–apr) mot målt temperatur: ERA5 ${mean(dT.era).toFixed(1)} °C, analyse ${mean(dT.hf).toFixed(1)} °C. Analyse − ERA5 des–feb ${mean([full.T[11], full.T[0], full.T[1]]).toFixed(1)} °C`);
  const runs = { 'ERA5 rå': era, 'ERA5 justert (30 %, som siden)': K.applyOffsets(era, off), 'ERA5 justert (100 %)': K.applyOffsets(era, full), 'analyse (MET Nordic)': hf, 'målt temp., analysens nedbør': withObs(hf, s.obs, false) };
  if (s.obs.P && Object.keys(s.obs.P).length > 100) runs['målt temp. og nedbør'] = withObs(hf, s.obs, true);
  const sims = {}; for (const [k, d] of Object.entries(runs)) sims[k] = K.simulateSeasons(d, 2022, 2026);   // year = sesongens startår
  const agg = {};
  for (const y of [2023, 2024, 2025, 2026]){
    const obs = new Array(K.SEASON_DAYS).fill(null);
    for (const [t, v] of Object.entries(s.sd)) if (t >= `${y - 1}-09-01` && t <= `${y}-06-30`) obs[K.seasonIdx(t)] = v;
    const e = K.seasonIdx(K.easter(y));
    for (const k of Object.keys(runs)){
      const q = sims[k].find(q => q.year === y - 1); if (!q) continue;
      const d = q.depth, x = obs.map((v, i) => v == null || !Number.isFinite(d[i]) ? -1 : i).filter(i => i >= 0); if (x.length < 60) continue;
      const a = agg[k] = agg[k] || { o: [], m: [], pe: [] };
      for (const i of x){ a.o.push(obs[i]); a.m.push(d[i]); }
      if (obs[e] != null && Number.isFinite(d[e])) a.pe.push(`${y}: ${Math.round(d[e])} (målt ${Math.round(obs[e])})`);
      if (VERBOSE) console.log(`    ${y} ${k.padEnd(30)} snitt ${mean(x.map(i => d[i])).toFixed(0)} (målt ${mean(x.map(i => obs[i])).toFixed(0)}) maks ${Math.max(...x.map(i => d[i])).toFixed(0)} (${Math.max(...x.map(i => obs[i])).toFixed(0)})`);
    }
  }
  for (const [k, a] of Object.entries(agg)){
    const sd = v => v.filter(x => x >= 5).length;
    console.log(`  ${k.padEnd(30)} snitt ${mean(a.m).toFixed(0).padStart(3)} cm (målt ${mean(a.o).toFixed(0)}), snødøgn ${String(sd(a.m)).padStart(3)} (målt ${sd(a.o)}), feil ${mean(a.m.map((v, i) => Math.abs(v - a.o[i]))).toFixed(0).padStart(2)} cm | påske ${a.pe.join(', ')}`);
    const A = all[k] = all[k] || { m: [], o: [] }; A.m.push(...a.m); A.o.push(...a.o);
  }
}
console.log('\nAlle stasjoner:');
for (const [k, a] of Object.entries(all)) console.log(`  ${k.padEnd(30)} snitt ${mean(a.m).toFixed(0)} cm (målt ${mean(a.o).toFixed(0)}), snødøgn ${a.m.filter(x => x >= 5).length} (målt ${a.o.filter(x => x >= 5).length}), feil ${mean(a.m.map((v, i) => Math.abs(v - a.o[i]))).toFixed(0)} cm`);
