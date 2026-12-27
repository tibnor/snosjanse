// Prognoser (tidligere kjøringer) mot målt temperatur (Frost) for stasjoner rundt Stordalen. Kjør frost.py først.
const fs = require('fs');
global.window = {}; require('../snomodell.js');
const { tempCorr, newPack, stepPack, packSWE } = window.SnowModel;
const MODELS = { ecmwf_ifs025: 'ecmwf_ifs025', gem_global: 'gem_global', gfs_global: 'gfs05' };
const LEADS = { 1: 1.5, 2: 2.5, 3: 3.5, 5: 5.5, 7: 7.5 };
const N = +(process.env.N || 21), SHR = +(process.env.SHR || 0.8), CAP = 3, FROM = '2026-10-01T00:00';
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, mae = a => mean(a.map(Math.abs));
const ids = fs.readdirSync('frost').filter(f => /^(SN\d+|ALM)\.json$/.test(f)).map(f => f.slice(0, -5));
const tot = {};
const add = (k, v) => (tot[k] = tot[k] || []).push(v);
for (const id of ids){
  const s = JSON.parse(fs.readFileSync(`frost/${id}.json`)), hf = JSON.parse(fs.readFileSync(`frost/${id}_hf.json`)).hourly, pv = JSON.parse(fs.readFileSync(`frost/${id}_prev.json`)).hourly;
  const time = hf.time, ref = hf.temperature_2m_metno_seamless, obs = time.map(t => s.obs[t] ?? null);
  // snø på bakken fra innkjøring med MET Nordic
  const p = newPack(), snow = [];
  for (let i = 0; i < time.length; i++){ stepPack(p, time[i], ref[i] ?? 0, null, hf.precipitation_metno_seamless[i] ?? 0, null); snow.push(packSWE(p) > 5); }
  const wet = time.map((_, i) => (hf.precipitation_metno_seamless[i] ?? 0) > 0.2);
  const i0 = time.indexOf(FROM);
  const d = []; for (let i = i0; i < time.length; i++) if (obs[i] != null && ref[i] != null) d.push(ref[i] - obs[i]);
  const row = [`${id} ${s.name.padEnd(22)} ${String(s.masl).padStart(4)} m | MET Nordic−obs ${mean(d).toFixed(2).padStart(6)} MAE ${mae(d).toFixed(2)}`];
  for (const k of ['ecmwf_ifs025', 'icon_seamless', 'ukmo_seamless']){ const e = []; for (let i = i0; i < time.length; i++){ const f = hf['temperature_2m_' + k][i]; if (obs[i] != null && f != null) e.push(f - obs[i]); } row.push(`${k.split('_')[0]} ${mean(e).toFixed(2)}/${mae(e).toFixed(2)}`); }
  console.log(row.join(' | '));
  for (const [m, mid] of Object.entries(MODELS)){
    const F1 = pv[`temperature_2m_previous_day1_${m}`];
    // rest mot referansen (MET Nordic) og mot obs, 1 døgns ledetid, etter tabellkorreksjon
    const c1 = F1.map((f, i) => f == null ? null : f + tempCorr(mid, 1.5, f, snow[i], wet[i]));
    for (const [L, lead] of Object.entries(LEADS)){
      const F = pv[`temperature_2m_previous_day${L}_${m}`];
      for (let i = i0; i < time.length; i++){
        if (F[i] == null || obs[i] == null) continue;
        const tab = F[i] + tempCorr(mid, Math.min(lead, 5.5), F[i], snow[i], wet[i]);
        // lokalt tillegg: snitt av rest de siste N døgnene før prognosen ble laget (i − 24·L timer)
        const end = i - 24 * L; let a = 0, b = 0, n = 0;
        for (let j = Math.max(0, end - 24 * N); j < end; j++) if (c1[j] != null && ref[j] != null){ a += ref[j] - c1[j]; n++; if (obs[j] != null) b += obs[j] - c1[j]; }
        if (n < 7 * 24) continue;
        const lr = Math.max(-CAP, Math.min(CAP, SHR * a / n)), lo = Math.max(-CAP, Math.min(CAP, SHR * b / n));
        const reg = snow[i] ? 'snø' : 'bart', tc = F[i] < -3 ? 'kaldt' : F[i] < 3 ? 'nær0' : 'mildt';
        for (const key of [`${m}|${L}|alle`, `${m}|${L}|${id}`, `${m}|${L}|${tc}`]){
          add(key + '|rå', F[i] - obs[i]); add(key + '|tab', tab - obs[i]); add(key + '|lokal', tab + lr - obs[i]); add(key + '|lokalobs', tab + lo - obs[i]); add(key + '|ref', ref[i] - obs[i]);
        }
      }
    }
  }
}
const want = (process.env.KEYS || 'alle,kaldt,nær0,mildt').split(',');
for (const m of Object.keys(MODELS)) for (const g of want){
  console.log(`\n${m} ${g}: bias/MAE  rå | tabell | tabell+lokal (mot MET Nordic) | tabell+lokal (mot obs) | MET Nordic`);
  for (const L of Object.keys(LEADS)){
    const k = `${m}|${L}|${g}`; if (!tot[k + '|rå']) continue;
    console.log(`  ${L} døgn n=${String(tot[k + '|rå'].length).padStart(5)}: ` + ['rå', 'tab', 'lokal', 'lokalobs', 'ref'].map(v => `${mean(tot[`${k}|${v}`]).toFixed(2).padStart(6)}/${mae(tot[`${k}|${v}`]).toFixed(2)}`).join(' | '));
  }
}
