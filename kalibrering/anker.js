// Anker: trekk snittet av de globale modellene mot finmaskede prognoser (MET Nordic, ICON), målt mot observasjoner
// (Frost-stasjoner og Netatmo-serien for Almåslia). Kjør frost.py og netatmo.py først. ONLY=ALM gir bare Almåslia.
const fs = require('fs');
global.window = {}; require('../snomodell.js');
const { tempCorr, newPack, stepPack, packSWE } = window.SnowModel;
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, mae = a => mean(a.map(Math.abs));
const clamp = (x, c) => Math.max(-c, Math.min(c, x));
const ONLY = process.env.ONLY, WENV = process.env.W ? +process.env.W : null, DIR = process.env.DIR || 'frost', FROM = process.env.FROM || '2026-10-15T00:00';
const OFFG = process.env.OFFG === '1';   // OFFG=1: lokalt tillegg også på ankermodellene
const ids = fs.readdirSync(DIR).filter(f => /^(SN\d+|ALM)\.json$/.test(f)).map(f => f.slice(0, -5)).filter(i => fs.existsSync(`${DIR}/${i}_prev2.json`) && (!ONLY || ONLY.split(',').includes(i)));
const tot = {}; const add = (k, v) => (tot[k] = tot[k] || []).push(v);
const LS = [1, 2, 3, 5];
// vekt per ledetid som på siden (guideWeight midt i døgnet); W=0.5 gir samme vekt for alle ledetider
const WL = { 1: 0.75, 2: 0.5, 3: 0.5, 5: 0.35 };
const G = ['metno_seamless', 'icon_seamless'], E = { ecmwf_ifs025: 'ecmwf_ifs025', gem_global: 'gem_global', gfs_global: 'gfs05' };
for (const id of ids){
  const s = JSON.parse(fs.readFileSync(`${DIR}/${id}.json`)), hf = JSON.parse(fs.readFileSync(`${DIR}/${id}_hf.json`)).hourly;
  const pv = { ...JSON.parse(fs.readFileSync(`${DIR}/${id}_prev.json`)).hourly, ...JSON.parse(fs.readFileSync(`${DIR}/${id}_prev2.json`)).hourly };
  const time = hf.time, ref = hf.temperature_2m_metno_seamless, obs = time.map(t => s.obs[t] ?? null);
  const p = newPack(), snow = [];
  for (let i = 0; i < time.length; i++){ stepPack(p, time[i], ref[i] ?? 0, null, hf.precipitation_metno_seamless[i] ?? 0, null); snow.push(packSWE(p) > 5); }
  const wet = time.map((_, i) => (hf.precipitation_metno_seamless[i] ?? 0) > 0.2);
  const i0 = time.indexOf(FROM);
  const raw = {}, ser = {};
  for (const g of G){ ser[g] = {}; for (const L of LS) ser[g][L] = pv[`temperature_2m_previous_day${L}_${g}`]; }
  for (const [m, mid] of Object.entries(E)){ ser[m] = {}; raw[m] = {}; for (const L of LS){ raw[m][L] = pv[`temperature_2m_previous_day${L}_${m}`]; ser[m][L] = raw[m][L].map((f, i) => f == null ? null : f + tempCorr(mid, Math.min(L + 0.5, 5.5), f, snow[i], wet[i])); } }
  // lokalt tillegg som på siden: 0,8 × snitt av (MET Nordic − tabellkorrigert 1-døgnsprognose) siste 21 døgn før prognosen ble laget
  const off = (name, end) => { let a = 0, n = 0; const c = ser[name][1]; for (let j = Math.max(0, end - 24 * 21); j < end; j++) if (c[j] != null && ref[j] != null){ a += ref[j] - c[j]; n++; } return n >= 168 ? clamp(0.8 * a / n, 3) : null; };
  for (const L of LS) for (let i = i0; i < time.length; i++){
    if (obs[i] == null) continue; const end = i - 24 * L, e0 = end - (end % 24);
    const v = Object.keys(E).map(m => { const o = off(m, e0); return ser[m][L][i] == null || o == null ? null : ser[m][L][i] + o; });
    const r = Object.keys(E).map(m => raw[m][L][i]), oi = OFFG ? off('icon_seamless', e0) : 0;
    const ic = ser.icon_seamless[L][i] == null || oi == null ? null : ser.icon_seamless[L][i] + oi, mn = L === 1 ? ser.metno_seamless[L][i] : null;
    if (v.some(x => x == null) || r.some(x => x == null) || ic == null || (L === 1 && mn == null)) continue;
    const W = WENV ?? WL[L];
    const ens = mean(v), guide = L === 1 ? (ic + mn) / 2 : ic;   // MET Nordic rekker bare ca. 2,5 døgn
    const tc = obs[i] < -3 ? 'obs under −3' : obs[i] < 3 ? 'obs −3 til 3' : 'obs over 3';
    for (const g of ['alle', tc]){
      add(`${g}|${L}|1 rå (snitt av tre globale)`, mean(r) - obs[i]);
      add(`${g}|${L}|2 tabell + lokalt (som før)`, ens - obs[i]);
      add(`${g}|${L}|3 ICON alene`, ic - obs[i]);
      if (mn != null) add(`${g}|${L}|4 MET Nordic alene`, mn - obs[i]);
      add(`${g}|${L}|5 med anker`, (1 - W) * ens + W * guide - obs[i]);
      if (g === 'alle' && ref[i] != null) add(`ref|${L}`, (1 - W) * ens + W * guide - ref[i]);
    }
  }
}
console.log(`${ids.length} punkt(er). Avvik/gjennomsnittlig feil (°C) mot målt, ledetid ${LS.join(', ')} døgn`);
for (const g of ['alle', 'obs under −3', 'obs −3 til 3', 'obs over 3']){
  console.log(`\n${g} (n = ${tot[`${g}|1|1 rå (snitt av tre globale)`].length} timer per ledetid)`);
  for (const nm of [...new Set(Object.keys(tot).filter(k => k.startsWith(g + '|')).map(k => k.split('|')[2]))].sort())
    console.log('  ' + nm.slice(2).padEnd(30) + LS.map(L => { const x = tot[`${g}|${L}|${nm}`]; return x ? `${mean(x).toFixed(2).padStart(6)}/${mae(x).toFixed(2)}` : '      -    '; }).join(' '));
}
// Standardavvik for feilen med anker (grunnlag for spredningskalibreringen på siden): mot målt og mot MET Nordic-analysen
const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };
console.log('\nStandardavvik for feilen med anker, mot målt:      ' + LS.map(L => sd(tot[`alle|${L}|5 med anker`]).toFixed(2)).join('  '));
console.log('Standardavvik for feilen med anker, mot MET Nordic: ' + LS.map(L => sd(tot[`ref|${L}`]).toFixed(2)).join('  '));
