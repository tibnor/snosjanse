# Kalibrering mot seNorge

Skript brukt til del 7 i `SNOMODELL.md`. Kjøres fra denne mappen. Data lagres i `data/`, `prev/` (ikke i git).

1. `python3 fetch.py`: seNorge (NVE GridTimeSeries: tm, rr, sd, swe, qsw) og Open-Meteo (ERA5 og historisk prognose) for 18 punkter. Krever `pyproj`.
2. `python3 prev.py`: tidligere kjøringer av ECMWF IFS, GFS og GEM (Open-Meteo Previous Runs API), avvik mot seNorge.
3. `python3 table.py`: korreksjonstabell med kryssvalidering (ett punkt utelatt om gangen). Lagrer `table.json`. Raden for 5,5 døgn er glattet med raden for 3,5 døgn før den ble lagt inn i `snomodell.js`.
4. `AMP=0 node nvepar.js`: snømodellen drevet med seNorges eget pådriv, mot seNorges snømengde.
5. `node ddf.js`: seNorges effektive smeltefaktor per måned og temperatur.
6. `node e2e.js`: snømodellen drevet med prognoser (3 døgns ledetid), rå og korrigert. Leser `table_s.json` (glattet tabell).
7. `python3 local.py`: stedsavhengig tillegg (siste 21 døgn mot historisk prognose), testet på de påfølgende døgnene.
8. `FROST_ID=... python3 frost.py`: målt temperatur fra Frost (MET) for 12 stasjoner rundt Almåslia, og Open-Meteo-data for de samme punktene. Lagres i `frost/` (ikke i git). Klient-ID fås på frost.met.no.
9. `NETATMO_TOKEN=... python3 netatmo.py`: timesmidler fra Netatmo-stasjoner innen 5 km fra Almåslia, og en felles serie (`frost/ALM.json`). Token med `read_station` fås på dev.netatmo.com.
10. `node frost.js`: prognoser (rå, tabell, tabell + lokalt) mot målingene, per modell og ledetid.
11. `node anker.js`: gevinsten av å forankre temperaturen i MET Nordic og ICON (del 8 i `SNOMODELL.md`). `ONLY=ALM` gir bare Almåslia.
12. `S=2025-10-01 DIR=frost_long XV=cloud_cover,wind_speed_10m,precipitation python3 frost.py` og `S=2025-10 DIR=frost_long python3 netatmo.py`: det samme for 13 måneder. `DIR=frost_long FROM=2025-11-15T00:00 node anker.js` gir tallene i del 8.
13. `FROST_ID=... python3 sno.py` og `node sno.js`: snømodellen mot målt snødybde på fire stasjoner, med ERA5, justert ERA5, analysen og målt temperatur som pådriv (del 9).
14. Del 10 (temperaturen på klimasiden, Almåslia og Bjorli hyttefelt): `FROST_ID=... NETATMO_TOKEN=... python3 klimatemp.py frost netatmo senorge om cmip` henter målinger, seNorge, ERA5, analysen og klimamodellene til `klima/`. Open-Meteo har en døgnkvote som dette bruker mye av; skriptet hopper over filer som finnes.
15. `node klimatemp.js`: ERA5 og analysen mot målt temperatur, og alternative justeringer mot målt temperatur og snødybde. `PER=1` viser hver stasjon.
16. `node klimasno.js`: snømodellen mot målt snødybde på Bjorli og Sunnmøre med målt temperatur.
17. `node klimalokal.js` lager `../klima-lokal.js` (kvantiltabellene). `node sammenlign.js` lager `../sammenlign-data.js` til `sammenlign.html`.
