const fs = require('fs');
const { M, PTS } = require('./run.js');
const TAB = JSON.parse(fs.readFileSync(__dirname + '/table_s.json'));
const CENT = [-5, -3, -1.25, 0.25, 2, 4.5, 8], LS = [0.5, 1.5, 3.5, 5.5];
const interp = (xs, ys, x) => { if (x <= xs[0]) return ys[0]; if (x >= xs[xs.length-1]) return ys[ys.length-1];
  for (let k = 0; k < xs.length-1; k++) if (x <= xs[k+1]){ const w = (x-xs[k])/(xs[k+1]-xs[k]); return ys[k]*(1-w)+ys[k+1]*w; } };
const corr = (m, L, snow, f) => interp(LS, TAB[`${m}|${snow?1:0}`].map(r => interp(CENT, r, f)), L);
const day0 = Date.UTC(2018, 8, 1), dstr = i => new Date(day0 + i * 864e5).toISOString().slice(0, 10);
const VAR = 'temperature_2m_previous_day3', L = 3.5;
const res = {};
for (const p of PTS){
  const idx = new Map(p.sd.map((_, i) => [dstr(i), i]));
  for (const m of ['ecmwf_ifs025', 'gfs_global']){
    const pr = JSON.parse(fs.readFileSync(`${__dirname}/prev/${p.name}_${m}.json`)).hourly;
    const prPos = new Map(pr.time.map((t, i) => [t, i]));
    const h = p.hf;
    const packs = { hf: M.newPack(), raw: M.newPack(), cor: M.newPack() };
    const err = { hf: [], raw: [], cor: [] };
    for (let i = 0; i < h.time.length; i++){
      const t = h.time[i]; if (t < '2025-10-16T00:00') continue;
      // previous-runs i UTC, hf i lokal tid: forskyv 1 t (vinter)
      const d = new Date(Date.parse(t + ':00Z') - 3600e3).toISOString().slice(0, 16);
      const j = prPos.get(d); const f = j != null ? pr[VAR][j] : null; if (f == null) continue;
      const args = [h.relative_humidity_2m[i], h.precipitation[i], h.wind_speed_10m[i], 1];
      M.stepPack(packs.hf, t, h.temperature_2m[i], ...args);
      M.stepPack(packs.raw, t, f, ...args);
      const snow = M.packSWE(packs.cor) > 5;
      M.stepPack(packs.cor, t, f + corr(m, L, snow, f), ...args);
      if (t.slice(11, 13) === '07'){ const k = idx.get(t.slice(0, 10)); if (k == null || p.swe[k] == null) continue;
        if (p.swe[k] < 1 && M.packSWE(packs.hf) < 1) continue;
        for (const s in packs) err[s].push(M.packSWE(packs[s]) - p.swe[k]); }
    }
    for (const s in err) (res[m + ' ' + s] ||= []).push(...err[s]);
  }
}
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
for (const [k, a] of Object.entries(res)) console.log(k.padEnd(18), 'SWE − seNorge: snitt', mean(a).toFixed(1).padStart(6), 'mm   MAE', mean(a.map(Math.abs)).toFixed(1).padStart(6), 'mm  n', a.length);
