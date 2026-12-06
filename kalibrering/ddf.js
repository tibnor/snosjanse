const { M, PTS } = require('./run.js');
const day0 = Date.UTC(2018, 8, 1);
const dstr = i => new Date(day0 + i * 864e5).toISOString().slice(0, 10);
// seNorge: qsw (smelting siste døgn) mot tm, når swe dagen før > 20 mm
const bin = {};
for (const p of PTS) for (let i = 1; i < p.tm.length; i++){
  const T = p.tm[i], q = p.qsw[i], s = p.swe[i-1]; if (T == null || q == null || s == null || s < 20 || T <= 0.5) continue;
  const m = +dstr(i).slice(5,7), tb = T < 2 ? '0-2' : T < 4 ? '2-4' : T < 7 ? '4-7' : '7+';
  const k = m + ' ' + tb; (bin[k] ||= [0,0,0,0]); bin[k][0] += q; bin[k][1] += T; bin[k][2]++; bin[k][3] += (p.rr[i]||0);
}
console.log('mnd T-klasse   n  seNorge mm/°C/d   snitt T  snitt regn   modell ddf');
for (const m of [11,12,1,2,3,4,5,6]) for (const tb of ['0-2','2-4','4-7','7+']){ const b = bin[m+' '+tb]; if (!b || b[2] < 15) continue;
  console.log(String(m).padStart(3), tb.padStart(6), String(b[2]).padStart(5), (b[0]/b[1]).toFixed(2).padStart(10), (b[1]/b[2]).toFixed(1).padStart(12), (b[3]/b[2]).toFixed(1).padStart(10), M.ddf(`2021-${String(m).padStart(2,'0')}-15`).toFixed(2).padStart(10)); }
