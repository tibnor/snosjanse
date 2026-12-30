// Snømodellen mot målt snødybde på Bjorli (16 vintre) og fire stasjoner på Sunnmøre, med målt temperatur og
// seNorge-nedbør, målt nedbør eller seNorge som pådriv. Kjør klimatemp.py frost og senorge først.
// VAR='[{},{"amp":0},{"p":{"scf":1.3}}]' node klimasno.js  (amp skalerer døgnsvingningen, p overstyrer SM)
const fs = require('fs'); const R = __dirname + '/../';
global.window = globalThis; require(R+'snomodell.js'); require(R+'klima-kjerne.js');
const K = globalThis.Klima, SMod = globalThis.SnowModel, SM = SMod.SM;
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
const days = []; for (let t = Date.UTC(2010,8,1); t <= Date.UTC(2026,11,28); t += 864e5) days.push(new Date(t).toISOString().slice(0,10));
const i0 = Math.round((Date.UTC(2010,8,1) - Date.UTC(1980,8,1)) / 864e5);
function load(id){
  const s = JSON.parse(fs.readFileSync(`klima/${id}.json`)), sn = JSON.parse(fs.readFileSync(`klima/${id}_sn.json`)), o = s.obs;
  const g = k => days.map(d => (o[k] && o[k][d] != null) ? o[k][d] : null);
  const snT = days.map((d,i) => sn.tm[i0+i]), snP = days.map((d,i) => sn.rr[i0+i]);
  const T = g('T'), hasX = Object.keys(o.Tx||{}).length > 500;
  // døgnamplitude: målt der den finnes, ellers 3 °C
  const Tx = hasX ? g('Tx') : T.map(v => v == null ? null : v + 3), Tn = hasX ? g('Tn') : T.map(v => v == null ? null : v - 3);
  const hasP = Object.keys(o.P||{}).length > 500, hasRH = Object.keys(o.RH||{}).length > 500, hasU = Object.keys(o.U||{}).length > 500;
  return { s, o, name: s.name, hasP,
    measSnP: { time: days, T, Tx, Tn, P: snP, RH: hasRH ? g('RH') : days.map(()=>null), U: hasU ? g('U') : days.map(()=>null) },
    meas: hasP ? { time: days, T, Tx, Tn, P: g('P'), RH: hasRH ? g('RH') : days.map(()=>null), U: hasU ? g('U') : days.map(()=>null) } : null,
    sen: { time: days, T: snT, Tx: snT.map(v => v == null ? null : v + 3), Tn: snT.map(v => v == null ? null : v - 3), P: snP, RH: days.map(()=>null), U: days.map(()=>null) } };
}
// som K.simulateSeasons, men med valgfri skalering av døgnamplituden
function sim(s, amp){
  const byDate = new Map(s.time.map((t,i)=>[t,i])), out = [];
  for (let y = 2010; y <= 2026; y++){
    const a = byDate.get(`${y}-09-01`); if (a === undefined) continue;
    const depth = new Float32Array(K.SEASON_DAYS).fill(NaN), p = SMod.newPack(); let n = 0, gap = 0;
    for (let i = a; i < s.time.length; i++){
      const date = s.time[i]; if (date > `${y+1}-06-30`) break;
      const T = s.T[i]; if (T == null){ if (++gap > 20) { depth.fill(NaN, K.seasonIdx(date)); break; } continue; } gap = 0;
      const A = amp * Math.max(0, ((s.Tx[i] ?? T) - (s.Tn[i] ?? T)) / 2), Ph = Math.max(0, s.P[i] ?? 0) / 24, k = K.seasonIdx(date);
      for (let h = 0; h < 24; h++){ SMod.stepPack(p, date, T + A * Math.cos(2*Math.PI*(h-15)/24), s.RH[i], Ph, s.U[i]); if (h === 12) depth[k] = SMod.packDepthCm(p); }
      n++;
    }
    if (n > 200) out.push({ year: y, depth });
  }
  return out;
}
const ST = (process.env.ST || 'SN61630,SN60670,SN61070,SN60225,SN60620').split(',').map(load);
const wins = { jul: ['2021-12-20','2021-12-28'], vinterferie: ['2022-02-14','2022-02-27'], mars: ['2022-03-10','2022-03-25'], april: ['2022-04-05','2022-04-20'], mai1: ['2022-04-28','2022-05-05'] };
function evalRun(st, forcing, amp){
  const sims = sim(forcing, amp), M=[],O=[], W = {}; for (const k in wins) W[k] = { m: [], o: [] };
  for (const q of sims){ const y = q.year + 1, obs = new Array(K.SEASON_DAYS).fill(null);
    for (const [t, v] of Object.entries(st.o.sd)) if (t >= `${y - 1}-09-01` && t <= `${y}-06-30`) obs[K.seasonIdx(t)] = v;
    const x = []; for (let i = K.seasonIdx('2021-10-01'); i <= K.seasonIdx('2022-05-31'); i++) if (obs[i] != null && Number.isFinite(q.depth[i])) x.push(i);
    if (x.length < 60) continue;
    for (const i of x){ M.push(q.depth[i]); O.push(obs[i]); for (const k in wins) if (i >= K.seasonIdx(wins[k][0]) && i <= K.seasonIdx(wins[k][1])){ W[k].m.push(q.depth[i]); W[k].o.push(obs[i]); } }
  }
  return { M, O, W };
}
function line(label, rs){
  const M = [].concat(...rs.map(r=>r.M)), O = [].concat(...rs.map(r=>r.O));
  let s = `${label.padEnd(44)} snitt ${mean(M).toFixed(0).padStart(3)}/${mean(O).toFixed(0)} feil ${mean(M.map((v,i)=>Math.abs(v-O[i]))).toFixed(1).padStart(4)} ≥5cm ${M.filter(v=>v>=5).length}/${O.filter(v=>v>=5).length} |`;
  for (const k in wins){ const m = [].concat(...rs.map(r=>r.W[k].m)), o = [].concat(...rs.map(r=>r.W[k].o)); s += ` ${k} ${mean(m).toFixed(0)}/${mean(o).toFixed(0)} (≥10: ${(100*m.filter(v=>v>=10).length/m.length).toFixed(0)}/${(100*o.filter(v=>v>=10).length/o.length).toFixed(0)}%)`; }
  console.log(s);
}
const base = { scf: SM.scf, ddfMin: SM.ddfMin, ddfMax: SM.ddfMax, tMelt: SM.tMelt, cfr: SM.cfr, cwh: SM.cwh };
const variants = JSON.parse(process.env.VAR || '[{}]');
for (const fk of (process.env.F || 'measSnP,meas,sen').split(',')){
  console.log('\n== pådriv:', fk);
  for (const v of variants){
    Object.assign(SM, base, v.p || {}); const amp = v.amp ?? 1;
    const rs = ST.map(st => st[fk] ? evalRun(st, st[fk], amp) : null);
    const lab = JSON.stringify(v);
    if (process.env.PER) ST.forEach((st, i) => rs[i] && line(`  ${st.name.slice(0,16)} ${lab}`, [rs[i]]));
    const bj = rs[0], rest = rs.slice(1).filter(Boolean);
    if (bj) line(`Bjorli ${lab}`, [bj]); if (rest.length) line(`Sunnmøre(${rest.length}) ${lab}`, rest);
  }
}
