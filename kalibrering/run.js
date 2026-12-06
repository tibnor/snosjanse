// Kalibreringsoppsett: kjør snomodell.js mot seNorge (NVE) for mange punkter og sesonger.
const fs = require('fs');
require(__dirname + '/../snomodell.js');
const M = globalThis.SnowModel;
const PTS = fs.readdirSync(__dirname + '/data').map(f => JSON.parse(fs.readFileSync(__dirname + '/data/' + f)));
const day0 = Date.UTC(2018, 8, 1);
const dstr = i => new Date(day0 + i * 864e5).toISOString().slice(0, 10);
// seNorge-døgnserie → kart dato → indeks
function nveIdx(p){ const m = new Map(); for (let i = 0; i < p.sd.length; i++) m.set(dstr(i), i); return m; }
// kjør modellen over timesserie h fra t0 til t1; returnerer døgnverdi kl 07 lokal (≈06 UTC) per dato
function runHourly(h, t0, t1){
  const p = M.newPack(), out = new Map(); let lastT = 0;
  for (let i = 0; i < h.time.length; i++){
    const t = h.time[i]; if (t < t0) continue; if (t > t1) break;
    const T = h.temperature_2m[i] ?? lastT; lastT = T;
    M.stepPack(p, t, T, h.relative_humidity_2m[i], h.precipitation[i], h.wind_speed_10m[i], 1);
    if (t.slice(11, 13) === '07') out.set(t.slice(0, 10), { sd: M.packDepthCm(p), swe: M.packSWE(p) + p.liq });
  }
  return out;
}
// seNorge-pådriv: døgnmiddel og døgnnedbør fordelt jevnt (seNorge-døgnet D går fra 06 UTC D-1 til 06 UTC D)
function runNve(p, idx, s0, s1){
  const pk = M.newPack(), out = new Map();
  for (let i = idx.get(s0); i <= idx.get(s1); i++){
    const T = p.tm[i], P = p.rr[i] ?? 0; if (T == null) continue;
    const d = dstr(i);
    for (let h = 0; h < 24; h++){
      const Th = T - (+process.env.AMP || 0) * Math.cos(2 * Math.PI * (h - 9) / 24);  // ≈ maks kl 15 lokal (døgnet starter 07)
      M.stepPack(pk, d + 'T' + String(h).padStart(2, '0') + ':00', Th, null, P / 24, null, 1);
    }
    out.set(d, { sd: M.packDepthCm(pk), swe: M.packSWE(pk) + pk.liq });
  }
  return out;
}
function seasons(src){
  const s = []; const y0 = src === 'hf' ? 2022 : 2018;
  for (let y = y0; y <= 2025; y++) s.push([`${y}-09-01`, `${y + 1}-06-30`]);
  return s;
}
function evaluate(src, opts = {}){
  const rows = [];
  for (const p of PTS){
    const idx = nveIdx(p);
    for (const [a, b] of seasons(src)){
      const bb = b > '2026-12-04' ? '2026-12-04' : b;
      if (!idx.has(bb)) continue;
      let sim;
      if (src === 'nve') sim = runNve(p, idx, a, bb);
      else { const h = p[src]; if (!h) continue; sim = runHourly(h, a + 'T00:00', bb + 'T23:00'); }
      for (const [d, v] of sim){
        const i = idx.get(d); if (i == null || p.sd[i] == null) continue;
        rows.push({ pt: p.name, alt: p.alt, season: a.slice(0, 4), d, m: +d.slice(5, 7), osd: p.sd[i], oswe: p.swe[i], ssd: v.sd, sswe: v.swe });
      }
    }
  }
  return rows;
}
module.exports = { M, PTS, evaluate };
if (require.main === module){
  const src = process.argv[2] || 'era5';
  const rows = evaluate(src);
  const by = {};
  for (const r of rows){ if (r.osd < 1 && r.ssd < 1) continue; const k = r.m; (by[k] ||= []).push(r); }
  console.log('måned  n   obs_sd sim_sd  obs_swe sim_swe');
  for (const m of [10,11,12,1,2,3,4,5,6]){ const a = by[m] || []; if (!a.length) continue;
    const av = f => (a.reduce((s, r) => s + f(r), 0) / a.length).toFixed(1);
    console.log(String(m).padStart(4), String(a.length).padStart(5), av(r => r.osd).padStart(7), av(r => r.ssd).padStart(7), av(r => r.oswe).padStart(8), av(r => r.sswe).padStart(8)); }
}
