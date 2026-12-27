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

G.Klima = { easter, seasonIdx, idxDate, SEASON_DAYS, parseDaily, biasCorrection, applyCorrection, simulateSeasons, easterDepth, localOffsets, applyOffsets };
})(typeof window !== 'undefined' ? window : globalThis);
