// Lager ../klima-lokal.js: kvantiltabeller som flytter ERA5-temperaturen til målt temperatur (Netatmo) for
// Almåslia og Bjorli hyttefelt (SNOMODELL.md del 10). Kjør klimatemp.py (netatmo, om) først.
const { K, rd, sites, obsSeries, fs } = require('./klimafelles.js');
const r2 = v => Math.round(v * 100) / 100;
// Faktor på ERA5-nedbøren. 1,2 traff best mot målt snødybde på tre stasjoner på Sunnmøre når temperaturen var
// riktig (klimatemp.js med PF=1.2). På Bjorli traff ERA5-nedbøren uten faktor.
const PF = { almaslia: 1.2, bjorli: 1 };
const out = sites.map(s => {
  const era = K.parseDaily(rd(s.id + '_era.json')), obs = obsSeries(s.obs);
  const q = K.qmOffsets(era, obs, '2010-01-01', 1);
  const days = obs.time.filter(d => era.time.includes(d));
  console.log(s.name, days.length, 'døgn', days[0], '–', days[days.length - 1]);
  for (const m of [10, 11, 0, 1, 2, 3]) console.log('  mnd', m + 1, 'våt', q.tab[0][m].d.map(v => v.toFixed(1)).join(' '), '| tørr', q.tab[1][m].d.map(v => v.toFixed(1)).join(' '));
  return { id: s.id, name: s.short, lat: s.lat, lon: s.lon, elev: s.elev, kilde: s.name.replace(/^.*\(/, '').replace(')', ''), fra: days[0], til: days[days.length - 1], dogn: days.length, pf: PF[s.id],
           qm: { wetMm: q.wetMm, tab: q.tab.map(g => g.map(t => t && { x: t.x.map(r2), d: t.d.map(r2) })) } };
});
fs.writeFileSync(__dirname + '/../klima-lokal.js', `// Lokal kalibrering av ERA5-temperaturen mot målt temperatur. Laget av kalibrering/klimalokal.js, se SNOMODELL.md del 10.
// pf = faktor på ERA5-nedbøren. qm.tab[0] = nedbørsdøgn, qm.tab[1] = tørre døgn, én tabell per kalendermåned: ERA5-temperatur x → tillegg d (°C).
(typeof window !== 'undefined' ? window : globalThis).KlimaLokal = ${JSON.stringify(out)};
`);
