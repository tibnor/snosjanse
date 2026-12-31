// Felles for klimatemp.js, klimalokal.js og sammenlign.js: lesing av klima/ og stedsseriene fra Netatmo.
const fs = require('fs');
global.window = globalThis; require('../snomodell.js'); require('../klima-kjerne.js');
const K = globalThis.Klima;
const rd = f => JSON.parse(fs.readFileSync(__dirname + '/klima/' + f));
// Stedsserie fra Netatmo: median av stasjonene, minst tre per døgn. verdier = [middel, min, maks].
function netatmoSeries(site, pick, adj){
  const ss = rd(`netatmo_${site}.json`).filter(pick), out = { T: {}, Tx: {}, Tn: {} };
  const med = a => { a.sort((x, y) => x - y); const n = a.length; return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2; };
  const days = new Set(); for (const s of ss) for (const d in s.obs) days.add(d);
  for (const d of days){
    for (const [k, i] of [['T', 0], ['Tn', 1], ['Tx', 2]]){
      const v = ss.filter(s => s.obs[d] && s.obs[d][i] != null).map(s => s.obs[d][i] + adj(s));
      if (v.length >= 3) out[k][d] = med(v);
    }
  }
  return { n: ss.length, obs: out };
}
const sites = [];
{ const a = netatmoSeries('almaslia', s => s.km <= 2 && s.masl, s => 0.0065 * (s.masl - 389.2));
  sites.push({ id: 'almaslia', lat: 62.3958, lon: 7.1972, elev: 389.2, short: 'Almåslia', name: `Almåslia (Netatmo, ${a.n} st.)`, obs: a.obs, grp: 'S' });
  // Bjorli: om vinteren er det ofte mildere oppe i lia enn i dalbunnen, så stasjonene brukes uten høydejustering
  const b = netatmoSeries('bjorli', s => s.masl >= 590 && s.masl <= 700, () => 0);
  sites.push({ id: 'bjorli', lat: 62.268, lon: 8.19, elev: 625, short: 'Bjorli hyttefelt', name: `Bjorli hyttefelt (Netatmo, ${b.n} st.)`, obs: b.obs, grp: 'B' }); }
// døgnserie i samme form som K.parseDaily gir
function obsSeries(obs){
  const o = { time: Object.keys(obs.T).sort() }; o.T = o.time.map(d => obs.T[d]);
  for (const k of ['Tx', 'Tn']) o[k] = o.time.map(d => (obs[k] && Object.keys(obs[k]).length > 300 && obs[k][d] != null) ? obs[k][d] : null);
  return o;
}
module.exports = { K, rd, sites, obsSeries, fs };
