# Kalibrering mot seNorge

Skript brukt til del 7 i `SNOMODELL.md`. Kjøres fra denne mappen. Data lagres i `data/`, `prev/` (ikke i git).

1. `python3 fetch.py`: seNorge (NVE GridTimeSeries: tm, rr, sd, swe, qsw) og Open-Meteo (ERA5 og historisk prognose) for 18 punkter. Krever `pyproj`.
2. `python3 prev.py`: tidligere kjøringer av ECMWF IFS, GFS og GEM (Open-Meteo Previous Runs API), avvik mot seNorge.
3. `python3 table.py`: korreksjonstabell med kryssvalidering (ett punkt utelatt om gangen). Lagrer `table.json`. Raden for 5,5 døgn er glattet med raden for 3,5 døgn før den ble lagt inn i `snomodell.js`.
4. `AMP=0 node nvepar.js`: snømodellen drevet med seNorges eget pådriv, mot seNorges snømengde.
5. `node ddf.js`: seNorges effektive smeltefaktor per måned og temperatur.
6. `node e2e.js`: snømodellen drevet med prognoser (3 døgns ledetid), rå og korrigert. Leser `table_s.json` (glattet tabell).
7. `python3 local.py`: stedsavhengig tillegg (siste 21 døgn mot historisk prognose), testet på de påfølgende døgnene.
