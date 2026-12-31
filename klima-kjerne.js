// Klimadelen av Snøsjanse: døgndata → timesdata → snømodellen, sesong for sesong.
// Brukes av klima.html. Krever snomodell.js.
(function(G){
'use strict';
const { stepPack, newPack, packDepthCm } = G.SnowModel;

const pad = n => String(n).padStart(2, '0');

// Påskedag (gregoriansk, «anonym» algoritme / Meeus).
function easter(y){
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${y}-${pad(month)}-${pad(day)}`;
}

// Sesongen går fra 1. september til 30. juni. Dagene telles i et fast år uten 29. februar,
// slik at samme dato havner på samme plass hvert år (29.2. legges oppå 28.2.).
const SEASON_DAYS = 303;                       // 1.9.–30.6. i et år uten skuddag
const REF0 = Date.UTC(2021, 8, 1);             // 1.9.2021 (sesongen 2021/22 har ingen 29.2.)
function seasonIdx(date){
  let m = +date.slice(5, 7), d = +date.slice(8, 10);
  if (m === 2 && d === 29) d = 28;
  const y = m >= 9 ? 2021 : 2022;
  return Math.round((Date.UTC(y, m - 1, d) - REF0) / 864e5);
}
function idxDate(i){
  const t = new Date(REF0 + i * 864e5);
  return { m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

// Gjør om et døgndatasett fra Open-Meteo til felles format.
function parseDaily(j, suffix){
  const D = j.daily || {}, s = suffix ? '_' + suffix : '';
  return {
    time: D.time || [],
    T:  D['temperature_2m_mean' + s] || [],
    Tx: D['temperature_2m_max' + s] || [],
    Tn: D['temperature_2m_min' + s] || [],
    P:  D['precipitation_sum' + s] || [],
    RH: D['relative_humidity_2m_mean' + s] || [],
    U:  D['wind_speed_10m_mean' + s] || [],
    elevation: j.elevation,
  };
}

// Biaskorreksjon mot en referanse (ERA5) i en felles periode (1991–2020), måned for måned:
// * Temperatur: trendbevarende kvantilkorreksjon (detrended quantile mapping, Cannon mfl. 2015).
//   Modellens endring i månedsmiddel (31-års glidende vindu minus referanseperioden) trekkes fra,
//   verdien flyttes til samme kvantil i ERA5-fordelingen, og endringen legges til igjen.
//   Da får modellen riktig spredning (antall mildværsdøgn), men beholder sin egen oppvarming.
//   Maks og min flyttes like mye som middelet.
// * Nedbør: skaleres med forholdet mellom månedssummene (begrenset til 0,5–2).
function monthOf(t){ return +t.slice(5, 7) - 1; }
function yearOf(t){ return +t.slice(0, 4); }
function sortedByMonth(s, key, y0, y1){
  const a = Array.from({ length: 12 }, () => []);
  for (let i = 0; i < s.time.length; i++){
    const y = yearOf(s.time[i]), v = s[key][i];
    if (y >= y0 && y <= y1 && v != null) a[monthOf(s.time[i])].push(v);
  }
  for (const x of a) x.sort((p, q) => p - q);
  return a;
}
const mean = a => a.reduce((p, q) => p + q, 0) / a.length;
// kvantil (0–1) for x i sortert liste, lineært interpolert
function rankOf(sorted, x){
  const n = sorted.length;
  if (x <= sorted[0]) return 0;
  if (x >= sorted[n - 1]) return 1;
  let lo = 0, hi = n - 1;
  while (hi - lo > 1){ const mid = (lo + hi) >> 1; if (sorted[mid] <= x) lo = mid; else hi = mid; }
  const f = sorted[hi] > sorted[lo] ? (x - sorted[lo]) / (sorted[hi] - sorted[lo]) : 0;
  return (lo + f) / (n - 1);
}
function quantile(sorted, q){
  const p = q * (sorted.length - 1), lo = Math.floor(p), hi = Math.ceil(p);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (p - lo);
}
function biasCorrection(model, ref, y0, y1){
  const mT = sortedByMonth(model, 'T', y0, y1), rT = sortedByMonth(ref, 'T', y0, y1);
  const mP = sortedByMonth(model, 'P', y0, y1), rP = sortedByMonth(ref, 'P', y0, y1);
  if (mT.some(x => x.length < 300) || rT.some(x => x.length < 300)) return null;   // krever ca. 10 år per måned
  // månedsmiddel per år for modellen, for å finne den glidende endringen
  const ym = new Map();
  for (let i = 0; i < model.time.length; i++){
    const v = model.T[i]; if (v == null) continue;
    const k = yearOf(model.time[i]) * 12 + monthOf(model.time[i]);
    const e = ym.get(k) || [0, 0]; e[0] += v; e[1]++; ym.set(k, e);
  }
  const histMean = mT.map(mean);
  const shiftCache = new Map();
  const shift = (y, m) => {
    const k = y * 12 + m;
    if (shiftCache.has(k)) return shiftCache.get(k);
    let s = 0, n = 0;
    for (let yy = y - 15; yy <= y + 15; yy++){ const e = ym.get(yy * 12 + m); if (e){ s += e[0] / e[1]; n++; } }
    const d = n >= 10 ? s / n - histMean[m] : 0;
    shiftCache.set(k, d);
    return d;
  };
  return {
    mT, rT, shift,
    fP: mP.map((a, m) => { const x = mean(a), r = mean(rP[m]); return x > 0.05 ? Math.min(2, Math.max(0.5, r / x)) : 1; }),
    dT: histMean.map((v, m) => mean(rT[m]) - v),     // bare til informasjon
  };
}
function applyCorrection(s, c){
  if (!c) return s;
  const o = { ...s, T: [], Tx: [], Tn: [], P: [] };
  for (let i = 0; i < s.time.length; i++){
    const m = monthOf(s.time[i]), t = s.T[i];
    let d = 0;
    if (t != null){
      const sh = c.shift(yearOf(s.time[i]), m);
      d = quantile(c.rT[m], rankOf(c.mT[m], t - sh)) + sh - t;
    }
    o.T.push(t == null ? null : t + d);
    o.Tx.push(s.Tx[i] == null ? null : s.Tx[i] + d);
    o.Tn.push(s.Tn[i] == null ? null : s.Tn[i] + d);
    o.P.push(s.P[i] == null ? null : s.P[i] * c.fP[m]);
  }
  return o;
}

// Kjører snømodellen time for time gjennom hver sesong (1.9.–30.6.), med tomt snødekke 1. september.
// Døgndata fordeles på timer: temperaturen følger en sinuskurve mellom min og maks (maks kl. 15),
// nedbøren fordeles jevnt, fuktighet og vind er konstante gjennom døgnet.
// Returnerer [{ year (sesongens startår), depth: Float32Array(SEASON_DAYS) (cm kl. 12, NaN = mangler) }]
function simulateSeasons(s, firstYear, lastYear){
  const byDate = new Map();
  for (let i = 0; i < s.time.length; i++) byDate.set(s.time[i], i);
  const out = [];
  for (let y = firstYear; y <= lastYear; y++){
    const i0 = byDate.get(`${y}-09-01`);
    if (i0 === undefined || s.T[i0] == null) continue;
    const depth = new Float32Array(SEASON_DAYS).fill(NaN);
    const p = newPack();
    let lastT = s.T[i0], miss = 0, n = 0;
    for (let i = i0; i < s.time.length; i++){
      const date = s.time[i];
      if (date > `${y + 1}-06-30`) break;
      let T = s.T[i];
      if (T == null){ if (++miss > 5) break; T = lastT; } else miss = 0;
      lastT = T;
      const tx = s.Tx[i] ?? T, tn = s.Tn[i] ?? T;
      const A = Math.max(0, (tx - tn) / 2);
      const Ph = Math.max(0, s.P[i] ?? 0) / 24;
      const RH = s.RH[i], U = s.U[i];
      const k = seasonIdx(date);
      for (let h = 0; h < 24; h++){
        stepPack(p, date, T + A * Math.cos(2 * Math.PI * (h - 15) / 24), RH, Ph, U);
        if (h === 12 && s.T[i] != null) depth[k] = packDepthCm(p);
      }
      n++;
    }
    if (n > 30) out.push({ year: y, depth });
  }
  return out;
}

// Snødybde i påsken for en sesong. mode 'day' = påskedagen, 'week' = minste snødybde fra palmesøndag til 2. påskedag.
function easterDepth(depth, easterDate, mode){
  const e = seasonIdx(easterDate);
  if (mode !== 'week') return depth[e];
  let m = Infinity;
  for (let i = e - 7; i <= e + 1; i++){ const v = depth[i]; if (Number.isNaN(v)) return NaN; m = Math.min(m, v); }
  return m;
}

// Lokal justering av ERA5 mot en finmasket analyse (Open-Meteos historiske prognose; i Norden MET Nordic, 1 km).
// ERA5 er 2–3 °C for kald om vinteren i dalene på Sunnmøre. Tillegget er `share` × snittet av (analyse − ERA5)
// per kalendermåned i den felles perioden, for middel, maks og min hver for seg. Måneder med under 45 felles
// døgn får 0. Bare en del av forskjellen brukes (share = 0,3): ERA5s avvik er mye mindre på nedbørsdøgn enn
// på klare, kalde døgn, og analysen er selv for mild i dalbunner. 0,3 traff best mot målt snødybde på fire
// stasjoner (kalibrering/sno.js, SNOMODELL.md del 9).
function localOffsets(era, ref, from, share = 1){
  const pos = new Map(ref.time.map((t, i) => [t, i])), out = { T: [], Tx: [], Tn: [], n: [] };
  for (const k of ['T', 'Tx', 'Tn']){
    const s = new Array(12).fill(0), n = new Array(12).fill(0);
    for (let i = 0; i < era.time.length; i++){
      const t = era.time[i]; if (t < from) continue;
      const j = pos.get(t), a = era[k][i], b = j == null ? null : ref[k][j];
      if (a == null || b == null) continue;
      s[monthOf(t)] += b - a; n[monthOf(t)]++;
    }
    out[k] = s.map((v, m) => n[m] >= 45 ? share * Math.max(-6, Math.min(6, v / n[m])) : 0);
    if (k === 'T') out.n = n;
  }
  return out;
}
function applyOffsets(era, off){
  const f = k => era[k].map((v, i) => v == null ? v : v + off[k][monthOf(era.time[i])]);
  return { ...era, T: f('T'), Tx: f('Tx'), Tn: f('Tn') };
}

// Samme justering, men for nedbørsdøgn og tørre døgn hver for seg. ERA5s avvik i dalene er lite når det er
// nedbør (godt blandet luft) og stort på klare, kalde døgn. Én felles verdi per måned gir da enten for kald
// vinter (liten verdi) eller for lite snø (stor verdi). `wetMm` er nedbøren i ERA5 (mm/døgn) som skiller
// de to gruppene, slik at den samme inndelingen kan brukes på hele ERA5-serien. Grupper med under 20 felles
// døgn i en måned bruker verdien for alle døgn i måneden. Se SNOMODELL.md del 10.
function wetDryOffsets(era, ref, from, wetMm = 1, shareWet = 1, shareDry = 1){
  const pos = new Map(ref.time.map((t, i) => [t, i])), out = { wetMm, n: [] };
  for (const k of ['T', 'Tx', 'Tn']){
    const s = [0, 1, 2].map(() => new Array(12).fill(0)), n = [0, 1, 2].map(() => new Array(12).fill(0));
    for (let i = 0; i < era.time.length; i++){
      const t = era.time[i]; if (t < from) continue;
      const j = pos.get(t), a = era[k][i], b = j == null ? null : ref[k][j];
      if (a == null || b == null) continue;
      const m = monthOf(t), g = (era.P[i] ?? 0) >= wetMm ? 0 : 1;
      s[g][m] += b - a; n[g][m]++; s[2][m] += b - a; n[2][m]++;
    }
    const cl = v => Math.max(-6, Math.min(6, v));
    out[k] = [0, 1].map(g => s[g].map((v, m) => {
      const sh = g === 0 ? shareWet : shareDry;
      if (n[g][m] >= 20) return sh * cl(v / n[g][m]);
      if (n[2][m] >= 45) return sh * cl(s[2][m] / n[2][m]);
      return k === 'T' ? 0 : out.T[g][m];          // maks/min mangler i referansen: flyttes som middelet
    }));
    if (k === 'T') out.n = n[2];
  }
  return out;
}
function applyWetDry(era, off){
  const f = k => era[k].map((v, i) => v == null ? v : v + off[k][(era.P[i] ?? 0) >= off.wetMm ? 0 : 1][monthOf(era.time[i])]);
  return { ...era, T: f('T'), Tx: f('Tx'), Tn: f('Tn') };
}

// Kvantiljustering av ERA5 mot en lokal referanse (målt temperatur eller finmasket analyse), for nedbørsdøgn
// og tørre døgn hver for seg og per kalendermåned (med nabomånedene, for å få nok døgn). Avviket til ERA5
// avhenger både av været og av temperaturen: i kalde snøvær kan ERA5 treffe, mens den er for kald i mildvær
// og på klare døgn. Et fast tillegg gjør da snøvær til regn. Her får hver ERA5-temperatur tillegget som
// flytter den til samme kvantil i referansen (11 kvantiler, 5–95 %, lineært mellom, flatt utenfor).
// Maks og min flyttes like mye som middelet. Se SNOMODELL.md del 10.
const QM_Q = [0.05, 0.14, 0.23, 0.32, 0.41, 0.5, 0.59, 0.68, 0.77, 0.86, 0.95];
function qmOffsets(era, ref, from, wetMm = 1, share = 1){
  const pos = new Map(ref.time.map((t, i) => [t, i]));
  const pairs = [0, 1].map(() => Array.from({ length: 12 }, () => []));       // [gruppe][måned] → [era, ref]
  for (let i = 0; i < era.time.length; i++){
    const t = era.time[i]; if (t < from) continue;
    const j = pos.get(t), a = era.T[i], b = j == null ? null : ref.T[j];
    if (a == null || b == null) continue;
    pairs[(era.P[i] ?? 0) >= wetMm ? 0 : 1][monthOf(t)].push([a, b]);
  }
  const out = { wetMm, tab: [[], []], n: [] };
  for (let m = 0; m < 12; m++){
    out.n[m] = pairs[0][m].length + pairs[1][m].length;
    for (const g of [0, 1]){
      let pp = [...pairs[g][(m + 11) % 12], ...pairs[g][m], ...pairs[g][(m + 1) % 12]];
      if (pp.length < 40) pp = pp.concat(...[0, 1].map(h => [(m + 11) % 12, m, (m + 1) % 12].flatMap(k => h === g ? [] : pairs[h][k])));   // for få: begge gruppene
      if (pp.length < 40){ out.tab[g][m] = null; continue; }
      const e = pp.map(p => p[0]).sort((x, y) => x - y), r = pp.map(p => p[1]).sort((x, y) => x - y);
      const x = QM_Q.map(q => quantile(e, q)), d = QM_Q.map((q, k) => share * Math.max(-8, Math.min(8, quantile(r, q) - x[k])));
      out.tab[g][m] = { x, d };
    }
  }
  return out;
}
function qmDelta(tb, v){
  if (!tb) return 0;
  const { x, d } = tb, n = x.length - 1;
  if (v <= x[0]) return d[0];
  if (v >= x[n]) return d[n];
  let k = 0; while (v > x[k + 1]) k++;
  const w = x[k + 1] > x[k] ? (v - x[k]) / (x[k + 1] - x[k]) : 0;
  return d[k] * (1 - w) + d[k + 1] * w;
}
function applyQM(era, off){
  const o = { ...era, T: [], Tx: [], Tn: [] };
  for (let i = 0; i < era.time.length; i++){
    const t = era.T[i], d = t == null ? 0 : qmDelta(off.tab[(era.P[i] ?? 0) >= off.wetMm ? 0 : 1][monthOf(era.time[i])], t);
    o.T.push(t == null ? null : t + d);
    o.Tx.push(era.Tx[i] == null ? null : era.Tx[i] + d);
    o.Tn.push(era.Tn[i] == null ? null : era.Tn[i] + d);
  }
  return o;
}

// Lokal kalibrering mot målinger (klima-lokal.js): gjelder innen 500 m og 60 høydemeter fra stedet den er laget for.
function findLocal(loc, list){
  for (const c of list || []){
    const km = Math.hypot((loc.lat - c.lat) * 111.2, (loc.lon - c.lon) * 111.2 * Math.cos(c.lat * Math.PI / 180));
    if (km <= 0.5 && loc.elev !== null && loc.elev !== undefined && loc.elev !== '' && Math.abs(loc.elev - c.elev) <= 60) return c;
  }
  return null;
}
// Døgnserie: temperaturen flyttes til målt (kvantiltabellen), nedbøren ganges med stedets faktor (pf).
function applyLocal(era, cal){
  const o = applyQM(era, cal.qm), f = cal.pf || 1;
  if (f !== 1) o.P = era.P.map(v => v == null ? v : v * f);
  return o;
}
// Timesserie fra ERA5 ({time, T, P, …} per time): samme justering, med døgnets middeltemperatur og nedbørsum
// som inngang og samme tillegg for alle timene i døgnet. `monthly` (12 tillegg) brukes når stedet ikke har
// lokal kalibrering. Endrer T og P i serien.
function adjustHourly(h, cal, monthly){
  const n = h.time.length; let i = 0;
  while (i < n){
    const day = h.time[i].slice(0, 10); let j = i, s = 0, c = 0, p = 0;
    for (; j < n && h.time[j].slice(0, 10) === day; j++){ if (h.T[j] != null){ s += h.T[j]; c++; } p += h.P[j] ?? 0; }
    const m = monthOf(day);
    const d = !c ? 0 : cal ? qmDelta(cal.qm.tab[p >= cal.qm.wetMm ? 0 : 1][m], s / c) : (monthly ? monthly[m] : 0);
    const f = cal ? (cal.pf || 1) : 1;
    for (let k = i; k < j; k++){ if (h.T[k] != null) h.T[k] += d; if (f !== 1 && h.P[k] != null) h.P[k] *= f; }
    i = j;
  }
  return h;
}
// Døgnmiddel og døgnsum fra en timesserie, i samme form som parseDaily gir.
function dailyFromHourly(h){
  const o = { time: [], T: [], Tx: [], Tn: [], P: [] }, n = h.time.length; let i = 0;
  while (i < n){
    const day = h.time[i].slice(0, 10); let j = i, s = 0, c = 0, p = 0;
    for (; j < n && h.time[j].slice(0, 10) === day; j++){ if (h.T[j] != null){ s += h.T[j]; c++; } p += h.P[j] ?? 0; }
    o.time.push(day); o.T.push(c ? s / c : null); o.Tx.push(c ? s / c : null); o.Tn.push(c ? s / c : null); o.P.push(p);
    i = j;
  }
  return o;
}

G.Klima = { wetDryOffsets, applyWetDry, qmOffsets, applyQM, findLocal, applyLocal, adjustHourly, dailyFromHourly, easter, seasonIdx, idxDate, SEASON_DAYS, parseDaily, biasCorrection, applyCorrection, simulateSeasons, easterDepth, localOffsets, applyOffsets };
})(typeof window !== 'undefined' ? window : globalThis);
