const { PTS } = require('./run.js');
const day0 = Date.UTC(2018, 8, 1);
const dstr = i => new Date(day0 + i * 864e5).toISOString().slice(0, 10);
console.log('punkt         alt  | Tvinter nve era5 hf | P nov-apr nve era5 hf (mm/sesong, 2022-26)');
for (const p of PTS){
  const nveT = [], nveP = {};
  let sT = {nve:[0,0],era5:[0,0],hf:[0,0]}, sP = {nve:0,era5:0,hf:0};
  const inWin = d => d >= '2022-11-01' && d < '2026-05-01' && (+d.slice(5,7) >= 11 || +d.slice(5,7) <= 4);
  for (let i = 0; i < p.tm.length; i++){ const d = dstr(i); if (!inWin(d)) continue; if (p.tm[i]!=null){ sT.nve[0]+=p.tm[i]; sT.nve[1]++; } sP.nve += p.rr[i]||0; }
  for (const s of ['era5','hf']){ const h = p[s]; if (!h) continue;
    for (let i = 0; i < h.time.length; i++){ const d = h.time[i].slice(0,10); if (!inWin(d)) continue;
      if (h.temperature_2m[i]!=null){ sT[s][0]+=h.temperature_2m[i]; sT[s][1]++; } sP[s] += h.precipitation[i]||0; } }
  const f = s => (sT[s][0]/sT[s][1]).toFixed(1).padStart(5);
  console.log(p.name.padEnd(13), String(p.alt).padStart(4), '|', f('nve'), f('era5'), f('hf'), '|', ...['nve','era5','hf'].map(s => String(Math.round(sP[s]/4)).padStart(5)));
}
