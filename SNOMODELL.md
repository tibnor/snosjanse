# Snømodellen i Snøsjanse – litteraturstudie og valg

Dette dokumentet forklarer hvorfor den gamle utregningen ble byttet ut, hva litteraturen sier om hver del av en snømodell, og hvilke valg som er gjort i `index.html`.

## Den gamle modellen

* Snøandel: lineær overgang fra all snø ved 0 °C til alt regn ved +2 °C, kun ut fra temperatur.
* Nysnø: fast forhold 1 mm nedbør = 1 cm snø (snø/vann-forhold 10:1).
* Snødybde: modellenes egen snødybde i et 25–50 km rutepunkt, uten kobling til nysnøberegningen.

Alle tre delene har svakheter som er godt beskrevet i litteraturen.

## 1. Regn eller snø (fasefordeling)

| Metode | Kilde | Kommentar |
|---|---|---|
| Én temperaturterskel (0–2 °C) | Klassisk, brukes i HBV og seNorge (0,5 °C) | Enkel, men terskelen varierer mye fra sted til sted |
| Lineær overgang mellom to terskler | f.eks. den gamle modellen | Gir blandet nedbør, men tar ikke hensyn til luftfuktighet |
| Våttemperatur eller isbulb-temperatur | Anderson 1968; Harder & Pomeroy 2013 | Tar hensyn til fordampningsavkjøling av fallende nedbør |
| Logistisk regresjon på T og RH | Froidurot mfl. 2014; **Jennings mfl. 2018** | Bygget på 17,8 mill. observasjoner på den nordlige halvkule |

Funn:

* **Jennings mfl. (2018, Nature Communications 9:1148)**: 50 %-terskelen er i snitt +1,0 °C, men varierer fra 0,7 °C ved 90–100 % RH til 4,5 °C ved 40–50 % RH. Metoder som bruker luftfuktighet var bedre enn metoder som bare bruker temperatur. Den bivariate logistiske modellen var best av metodene som ble sammenlignet.
* **Jennings & Molotch (2019, HESS 23:3765)**: valg av fasemetode gir store utslag i simulert snømengde, særlig i milde og tørre klima.
* **Harder & Pomeroy (2014)**: valg av fasemetode ga opptil 160 mm forskjell i årlig maks SWE og 36 døgns forskjell i hvor lenge snøen ble liggende.
* Nyere maskinlæringsstudier (bl.a. HESS 29:1135, 2025) finner at nær-bakken-meteorologi alene gir en øvre grense for treffsikkerheten. Metoder med fuktighet er likevel jevnt over bedre enn metoder med bare temperatur.

**Valg:** Jennings mfl. (2018), bivariat logistisk modell:

```
P(snø) = 1 / (1 + exp(−10,04 + 1,41·T + 0,09·RH))      T i °C, RH i %
```

Koeffisientene står i tilleggsmaterialet til artikkelen (Supplementary Table 2), som ikke var tilgjengelig. De er hentet fra sekundærkilder som bruker modellen (Frontiers in Earth Science 2020, doi 10.3389/feart.2020.00186; SnowModel-varianter). Artikkelen selv (lest via PMC) bekrefter at den bivariate modellen var best, med minst 68,7 % treff nær 0–4 °C mot 60,7 % for modellen med bare temperatur. Hvis RH mangler, brukes en logistisk kurve med samme helning rundt +1,0 °C.

## 2. Hvor mange cm blir det (nysnøtetthet / snø-vann-forhold)

* **Baxter mfl. (2005, Weather and Forecasting 20:729)**: klimatologi for 7760 stasjoner i USA. Forholdet 10:1 er ofte ikke riktig, verken som snitt eller for enkelthendelser.
* **Roebber mfl. (2003)**: temperatur er viktigste faktor. Fuktighet er sekundært, men vind og pakking ved bakken teller også.
* **Hedstrom & Pomeroy (1998)**: tetthet som funksjon av lufttemperatur, R² = 0,84.
* **Pahaut (1976) / Vionnet mfl. (2012, Crocus, GMD 5:773)**: tetthet ut fra lufttemperatur og vind, laget ut fra data fra Col de Porte (1325 moh., Alpene).
* **Helfricht mfl. (2018, HESS 22:2655)**: testet sju parametriseringer mot automatiske målinger i høyfjellet. Ingen var helt gode, og de fleste overvurderte tettheten.

**Valg:** Crocus/Pahaut, fordi den tar med vind. Det er viktig langs kysten og i fjellet:

```
ρ_ny = max(50, 109 + 6·(T − 0 °C) + 26·√U)   kg/m³,  U = vind i 10 m (m/s)
```

T over 0 °C settes til 0. Koeffisientene er kontrollert mot Vionnet mfl. (2012), side 777: aρ = 109 kg/m³, bρ = 6 kg/m³/K, cρ = 26 kg m⁻⁷ᐟ² s⁻¹ᐟ², minst 50 kg/m³. Gir omtrent 2 cm/mm for kald snø i stille vær og 0,6 cm/mm for mild, vindpakket snø, mot fast 1 cm/mm før.

## 3. Snødybde over tid: setning, smelting og regn på snø

Tre familier av snødekkemodeller:

1. **Fysiske flerlagsmodeller** (Crocus, SNOWPACK, SNTHERM) med full energibalanse. Svært gode, men de trenger stråling, skydekke og mye mer, og er for tunge for en nettside som kjører 100 ensemblemedlemmer.
2. **Middels kompliserte modeller** (SNOW-17, seNorge, HBV) med graddøgnsmelting og en enkel setningsmodell. Brukes operasjonelt (seNorge/NVE i Norge, SNOW-17 i NWS i USA).
3. **Bare akkumulering**, som den gamle modellen.

Funn:

* **seNorge (Saloranta 2012, TC 6:1323; v1.1.1 2014, NVE-rapport 6/2014)**: 1 km grid for hele Norge, med graddøgnsmelting med sesongvariasjon, gjenfrysing, vannholdekapasitet og en setningsmodell for snødybde. Terskel 0,5 °C for regn/snø. Snødybden ble overvurdert på de høyeste stasjonene fordi setningsmodellen ga for høy tetthet.
* **Anderson (1976) / SNOW-17**: setning fra vekten av snøen over (overlagring) og omdanning (nedbrytende metamorfose), med kraftig økning når snøen er våt. Den samme formuleringen ligger til grunn for snømodellene i CLM og seNorge.
* **Hock (2003, J. Hydrol.)**: graddøgnsfaktoren øker med solinnstråling og synkende albedo, altså utover våren. En nyere studie for den nordlige halvkule rapporterer faktorer fra 0,5 til 20 mm/°C/døgn i litteraturen, med 3–5 mm/°C/døgn for dypere snødekker.

**Valg:** en lagdelt modell på SNOW-17-/seNorge-nivå, kjørt time for time per ensemblemedlem:

| Prosess | Formulering | Parametre |
|---|---|---|
| Lag | Nytt lag per døgn med snøfall, høyst 20 lag (de nederste slås sammen) | – |
| Smelting | Graddøgn, M = k·(T − 0 °C), fra toppen. Varme fra regn: P·T·c_w/L_f | k = 2,0 mm/°C/d (desember) til 3,6 (juni), cosinus over året. Snøfallet ganges med 1,2 (SCF). Begge er kalibrert mot målt snødybde, se del 9 |
| Gjenfrysing | CFR·k·(0 − T) (HBV) | CFR = 0,05 |
| Vannholdekapasitet | Fritt vann ≤ CWH·SWE, overskudd renner ut (HBV) | CWH = 0,10 |
| Overlagring | (1/ρ)dρ/dt = c1·W·exp(0,08·Ts − c2·ρ) | c1 = 0,026 cm⁻¹h⁻¹, c2 = 21 cm³/g |
| Omdanning | c3·c5·exp(c4·Ts − cx·(ρ − ρd)) (siste ledd bare når ρ > ρd) | c3 = 0,005 h⁻¹, c4 = 0,10 °C⁻¹, cx = 23, ρd = 0,15 g/cm³, c5 = 2 for våt snø (1 for tørr) |
| Maks tetthet | 550 kg/m³ | – |
| Snøtemperatur Ts | min(T_luft, 0), med ett døgns treghet | – |

Setningskonstantene er kontrollert mot SNOW-17-dokumentasjonen (Anderson 2006, ligning 14). Dette er dagens verdier, kalibrert mot flere stasjoner (blant annet SnowMIP, Alaska og Stampede Pass) fordi de opprinnelige verdiene fra 1976 (c1 = 0,01, c3 = 0,01, c4 = 0,04, cx = 46) overvurderte dype snødekker. Dokumentasjonen skriver at c5 = 0 for tørr snø, men c3 er definert som «settling rate at 0 °C», så her brukes 1 for tørr snø. Sesongvariasjonen i graddøgnsfaktoren er et eget valg innenfor området Hock (2003) oppgir, i samme ånd som seNorge. Den er ikke kalibrert.

Kontroll med syntetiske data: 50 mm nysnø ved −5 °C blir ca. 41 cm og setter seg til ca. 23 cm (225 kg/m³) etter 10 døgn. Ved +5 °C i april smelter ca. 20 mm SWE per døgn. Begge tallene ligger innenfor det litteraturen rapporterer.

## 4. Snødekket ved start (innkjøring)

Ensembleprognosene starter i dag, men snødybden avhenger av hele sesongen før. Modellenes egen snødybde er grov (25–50 km ruter, ofte feil høyde). Derfor simuleres snødekket fra **1. september** med timesdata (T, RH, nedbør, vind) fra Open-Meteos *Historical Forecast API*, nedskalert til samme punkt og høyde. Hvert ensemblemedlem starter fra dette snødekket. Reserveløsninger:

1. Open-Meteos vanlige prognose-API med `past_days=92`.
2. Modellenes egen snødybde ved start, med antatt tetthet 250 kg/m³.

## 5. Lenger frem: EC46, SEAS5 og tidligere vintre

Treffsikkerheten for enkeltdøgn forsvinner etter omtrent 2 uker. Snødekket husker likevel hele vinteren, så sannsynligheten for snødybde senere i sesongen avhenger mye av hvor mye snø som ligger nå og av vanlig vintervær. Siden bruker tre kilder for å se lenger frem:

1. **ECMWF EC46** (utvidet prognose, 51 medlemmer, 46 døgn, 6 timer): brukes i hovedvisningen på dager etter at ECMWF IFS ensemble slutter.
2. **ECMWF SEAS5** (sesongprognose, 51 medlemmer, ca. 7 måneder, 6 timer): snømodellen kjøres fra dagens simulerte snødekke og ut sesongen.
3. **Tidligere vintre** (*Ensemble Streamflow Prediction*, ESP; Day 1985, brukt operasjonelt av blant andre NWS og NVE): snømodellen kjøres fra dagens snødekke med timesdata fra ERA5 for de samme kalenderdatoene i hver av de 35 siste vintrene. Det viser hva et vanlig år gir fra dagens utgangspunkt.

Sammenligningen mellom SEAS5 og tidligere vintre viser om sesongprognosen tilfører noe. Treffsikkerheten til sesongprognoser i Nord-Europa er lav, litt bedre for vintertemperatur (NAO) enn for nedbør. Når SEAS5 ligger tett på tidligere vintre, er det det ærlige svaret.

### Biaskorreksjon av EC46 og SEAS5

Open-Meteos sesong-API høydejusterer ikke dataene (elevation-parameteret har ingen effekt), og SEAS5 har grove ruter. Målt 3. desember 2026, som snitt av ensemblene sammenlignet med det høydejusterte ECMWF IFS-ensemblet:

| Sted | SEAS5 − ECMWF ENS, døgn 1–3 | Døgn 8–14 | Nedbør over 14 døgn (SEAS5 / ENS) | EC46 − ENS, døgn 1–7 |
|---|---|---|---|---|
| Bogneset, 10 moh | −7,1 °C | −4,6 °C | 73 / 149 mm | −1,1 °C |
| Almåslia, 389 moh | −6,5 °C | −4,3 °C | 66 / 165 mm | +0,2 °C |

Avviket finnes allerede de første døgnene, mens begge prognosene har samme vær. Det er altså systematisk og ikke et prognosesignal. Uten korreksjon ga SEAS5 en median på 77 cm snø i mars ved sjøen på Bogneset, mot ca. 0 cm i tidligere vintre.

Avviket mot ERA5-normalen på stedet (35 vintre) er svært stabilt fra måned til måned. For Bogneset gir rå SEAS5 −5,0, −4,6, −5,4 og −4,5 °C for desember–mars. Det passer med en fast høydefeil på rundt 700 m i ruta. Avviket mot ECMWF-ensemblet varierer derimot med ledetiden (−7,1 °C døgn 1–3, −4,6 °C døgn 8–14) og avhenger av været akkurat nå. Et første forsøk med 7-døgnsavviket overkorrigerte, og ga Almåslia en vinter 2 °C varmere enn normalt og ~0 cm snø hele vinteren.

Korreksjon (mean bias correction, vanlig praksis for sesongprognoser; se f.eks. Manzanas mfl. 2019, *Clim. Dyn.*):

* **SEAS5, temperatur**: forskyvning per kalendermåned, slik at ensemblesnittet hver måned er lik ERA5-normalen for de samme kalenderdagene på stedet. Avviket varierer selv med årstiden (Bogneset: ca. −4,9 °C om vinteren, −3,2 °C i april). Én konstant for hele perioden underkorrigerte derfor vinteren.
* **SEAS5, nedbør**: faktor per kalendermåned (1/3–3) på samme måte.
* **EC46**: avviket mot ECMWF IFS-ensemblet de første 7 døgnene (bare 0–1 °C). EC46 brukes bare fra døgn 15 til 46 i hovedvisningen.

Konsekvens: uten SEAS5s egne tilbakeprognoser (hindcasts), som ikke finnes via Open-Meteo, kan et samlet varmt eller kaldt signal fra SEAS5 ikke skilles fra modellfeil, og det fjernes, måned for måned. Variasjonen innen hver måned og spredningen mellom medlemmene beholdes. Langtidsutsikten fra SEAS5 blir dermed i praksis en klimatologi med SEAS5s værmønstre. Forskjellen mot tidligere vintre er derfor liten og sier mer om usikkerhet enn om en spådom. SEAS5 og tidligere vintre er dermed direkte sammenlignbare.

Snømodellen tar nå et tidssteg i timer (`dt`), slik at den kan kjøres på 6-timersdata. Smelting, gjenfrysing og setning skaleres med `dt`.

## 6. Klima og påske (klima.html)

Samme snømodell (i `snomodell.js`, delt med prognosesiden) kjøres sesong for sesong, 1. september–30. juni, med bart underlag 1. september. Koden ligger i `klima-kjerne.js`.

* **Historisk vær:** ERA5/ERA5-Land fra Open-Meteos arkiv-API, døgnverdier fra 1980, med temperaturen nedskalert til valgt høyde.
* **Klimamodeller:** sju CMIP6 HighResMIP-modeller fra Open-Meteos klima-API (1990–2050, SSP5-8.5 etter 2015). Én forespørsel per modell, fordi API-et avviser for store forespørsler.
* **Døgn → time:** temperaturen følger en cosinuskurve mellom min og maks (maks kl. 15, døgnmiddelet bevares). Nedbør, RH og vind fordeles jevnt.
* **Biaskorreksjon:** Open-Meteo korrigerer allerede (ukorrigert var ca. 3 °C for kaldt i Almåslia). Det var likevel ikke nok: standardavviket for vintertemperaturen varierte fra 3,7 til 6,4 °C mellom modellene, mot 5,1 i ERA5. Derfor korrigeres temperaturen i tillegg med trendbevarende kvantilkorreksjon (detrended quantile mapping, Cannon mfl. 2015) mot ERA5 for 1991–2020, måned for måned: modellens glidende 31-årsendring trekkes fra, kvantilen flyttes til ERA5-fordelingen, og endringen legges til igjen. Nedbøren skaleres med forholdet mellom månedssummene (0,5–2). Kontroll i Almåslia: etter korreksjonen gir alle sju modellene snø ≥ 10 cm påskedag i 90–100 % av årene 1992–2020, mot 93 % med ERA5. Endringen fram mot 2031–2050 er bevart (0,5–1,5 °C for januar–april).
* **Påsken:** påskedag regnes ut med Meeus' algoritme. Sjansen for et gitt år Y beregnes fra alle modeller og alle vintre som slutter i Y ± 7 år, sjekket på datoen påsken faller i år Y. Det gir inntil 105 vintre. Et enkelt modellår er ikke en prognose for det året.

## 7. Kalibrering mot seNorge og temperaturkorreksjon av prognosene (desember 2026)

Utgangspunkt: snømodellen så ut til å smelte for lite i prognosene. Uten tilgang til stasjonsdata (Frost) er seNorge (NVE, 1 km, v2) brukt som referanse. seNorge drives av interpolerte målinger av temperatur og nedbør og er kalibrert mot norske snømålinger. Det er 18 punkter fra kyst til fjell (3–766 moh., Agder ikke med, Tromsø lengst nord) og vintrene 2018/19–2026/27. Skriptene ligger i `kalibrering/`.

**1. Selve snømodellen er ikke problemet.** Med seNorges eget pådriv (døgntemperatur og døgnnedbør, jevnt fordelt over døgnet) gir snomodell.js 103 % av seNorges snømengde (SWE) i november–januar, 104 % i februar–mars og 95 % i april–juni. seNorges effektive smeltefaktor er 2,2–2,3 mm/°C/døgn i desember–januar og 2,3–4,6 i april–mai (høyest ved lave temperaturer), altså litt lavere enn i snomodell.js (2,5–4,3). Følsomhetstest: smeltefaktor × 1,2 gir 75 % av seNorge i april–juni, × 0,8 gir 121 %. Dagens verdier er derfor beholdt.

**2. Prognosetemperaturene er for kalde.** Open-Meteos tidligere kjøringer av ECMWF IFS, GFS og GEM (deterministiske, oktober 2025–desember 2026) sammenlignet med seNorge-temperaturen for samme døgn:

| Avvik prognose − seNorge | ECMWF | GFS | GEM |
|---|---|---|---|
| Alle døgn, 1 døgns ledetid | −0,9 °C | −0,9 °C | −0,3 °C |
| Smeltedøgn med snø (seNorge > 0,5 °C og SWE > 5 mm), ledetid 0 / 1 / 3 / 5 døgn | −0,9 / −1,2 / −1,4 / −1,7 | −1,8 / −2,0 / −2,1 / −2,6 | −0,5 / −0,7 / −0,9 / −1,7 |

Avviket er størst når det ligger snø og temperaturen er rundt null. Modellenes egen snø (og grove ruter med feil høyde og sjø) holder 2 m-temperaturen nede. En prognose på −1 °C med snø på bakken var i snitt +0,1 til +0,5 °C (ECMWF/GFS). Smeltingen som skjedde i virkeligheten, kom da ikke med i prognosen. Kontroll med ensemble-API-et (bare de siste 3–4 døgnene er tilgjengelige; tøværet 2.–4. desember 2026): ECMWF-ensemblet var 0,9 °C (Almåslia) og 2,6 °C (Bogneset) for kaldt. Historisk prognose (`historical-forecast-api`, brukt til innkjøringen) var derimot nær seNorge på smeltedøgn: +0,3 °C i snitt, men +1 til +2 °C i trange fjorddaler (Sunndalsøra, Tafjord) der seNorge fanger kalde luftsjøer.

**Korreksjon** (`tempCorr` i `snomodell.js`): °C som legges til, slått opp i en tabell etter modell, ledetid (0,5, 1,5, 3,5 og 5,5+ døgn), prognosetemperatur (sju klasser fra under −4 til over 6 °C) og om medlemmets simulerte snødekke har over 5 mm SWE. Verdiene er snittavviket i hver klasse (minst 25 døgn, høyst ±2,5 °C). Raden for 5,5 døgn er glattet med raden for 3,5 døgn. I timer med nedbør er lufta godt blandet, og avviket er mindre når det ligger snø. Der ganges korreksjonen med 0,6 (ECMWF), 0,5 (GFS) og 0,2 (GEM) med snø, og 1,0, 0,95 og 0,25 uten snø, ut fra avviket på døgn med minst 5 mm. EC46 bruker ECMWF-tabellen (lengste ledetid), etter justeringen mot ECMWF IFS. GEFS-ensemblet (0,5°) bruker tabellen fra deterministisk GFS. Typisk korreksjon nær null med snø: +0,6–0,7 °C (ECMWF), +1,0–1,4 °C (GFS), +0,2–0,5 °C (GEM).

Kryssvalidert (ett punkt utelatt om gangen), døgnmiddel, alle ledetider:

| | Avvik rå → korrigert | MAE rå → korrigert |
|---|---|---|
| ECMWF, alle døgn | −0,90 → −0,11 °C | 1,67 → 1,50 °C |
| ECMWF, snø og prognose −2 til +3 °C | −0,67 → +0,01 | 1,35 → 1,22 |
| GFS, alle døgn | −0,90 → −0,02 | 1,88 → 1,67 |
| GFS, snø og prognose −2 til +3 °C | −1,07 → +0,01 | 1,78 → 1,55 |
| GEM, alle døgn | −0,29 → 0,00 | 1,33 → 1,29 |

Korreksjonen kan slås av på siden («Korriger temperatur»). Den gjør også nedbør rundt null oftere til regn, særlig ved kysten. På Bogneset falt «noe snø innen 3 døgn» fra 36 % til 15 % 6. desember 2026.

**Lokalt tillegg.** Tabellen er lik for alle steder, men avviket varierer mye. I Almåslia var siden 6. desember 2026 1–3 °C kaldere enn yr for samme høyde (389 moh) de fleste av de neste 10 døgnene, selv med tabellkorreksjonen. Derfor legges det til et lokalt avvik per modell: 0,8 × snittet av (innkjøringstemperatur − korrigert prognose) de siste 21 døgnene, høyst ±3 °C. Innkjøringstemperaturen kommer fra historisk prognose, samme kilde som snødekket ved start. Den bygger på de første timene av hver kjøring av de beste regionale modellene og ligger nær yr. Prognosene er tidligere kjøringer med 1 døgns ledetid av deterministisk ECMWF IFS og GEM (Previous Runs API, samme rutenett som ensemblene). EC46 bruker ECMWF-verdien. GEFS-ensemblet (0,5°) var ca. 2 °C varmere enn deterministisk GFS i Almåslia, så der brukes ensemblets egne siste døgn (`past_days=5`, bare 3–5 døgn tilgjengelig), krympet mot 0 med faktoren døgn/(døgn + 4).

Test (`kalibrering/local.py`), der tillegget fra 21 døgn brukes på det neste døgnet, for alle 18 punkter:

| Gjennomsnittlig feil, 1,5 døgns ledetid | Rå | Tabell | Tabell + lokalt |
|---|---|---|---|
| ECMWF mot historisk prognose | 1,97 °C | 1,58 | 1,15 |
| ECMWF mot seNorge | 1,58 | 1,37 | 1,29 |
| ECMWF i Almåslia, mot historisk prognose | 2,32 | 1,74 | 1,05 |
| GFS mot seNorge | 1,80 | 1,52 | 1,49 |
| GEM mot seNorge | 1,19 | 1,14 | 1,22 |

Historisk prognose er i snitt ca. 0,5 °C varmere enn seNorge. Med tillegget blir prognosene derfor ca. 0,5 °C varmere enn seNorge (og nærmere yr). I Almåslia ble medianen for de neste 10 døgnene 5 / 3 / 0 / 1 / −1 / −3 / −1 / 1 / 1 / 2 °C (yr: 4 / 3,0 / 0,3 / 1,8 / −0,5 / −4,3 / −1,4 / 2,0 / 2,8 / 3,9). Uten korreksjon var den 3 / 1 / −3 / −1 / −3 / −5 / −4 / −1 / 0 / 1 °C.

**3. Innkjøringen gir mindre snø enn seNorge.** Med historisk prognose som pådriv gir modellen i snitt 37 mm mindre SWE enn seNorge (kyst og fjorddaler mest). Det skyldes pådrivet, ikke modellen (jf. punkt 1). Historisk prognose er varmere enn seNorge i fjorddaler og har ofte mindre nedbør, og seNorge-nedbøren er korrigert for at målerne fanger for lite. Dette er ikke korrigert ennå.

Begrensninger: bare ett års prognoser. seNorge er selv en modell, med egne feil i fjorddaler og høyt til fjells. Tabellen er lik for alle steder, mens avviket varierer mye fra sted til sted (ECMWF på smeltedøgn: fra +0,9 °C på Voss til −4,7 °C i Tafjord). Det lokale tillegget tar bare snittet, ikke hvordan avviket avhenger av været.


## 8. Kontroll mot målinger i Stordalen og anker i finmaskede prognoser (desember 2026)

Temperaturen traff dårlig i Almåslia (Stordalen, Fjord). Til nå var all kalibrering gjort mot seNorge og mot Open-Meteos historiske prognose, ikke mot målinger. Her er prognosene kontrollert mot to uavhengige sett med målinger for 1. september–27. desember 2026 (skript: `kalibrering/frost.py`, `netatmo.py`, `frost.js`, `anker.js`):

* **Frost (MET):** 12 stasjoner innen 30 km, 2–700 moh (MET, Statens vegvesen, NIBIO). Ingen av dem ligger i Stordalen; nærmeste er FV650 Liabygda (318 moh, 10 km).
* **Netatmo:** 14 private stasjoner innen 4 km fra Almåslia. Én inne-/veggmåler er tatt ut. Medianen av de ni stasjonene innen 2 km (342–464 moh), høydejustert til 389 moh med 0,65 °C/100 m, er brukt som målt temperatur i Almåslia. Stasjonene avviker 0,5–1,9 °C (standardavvik) fra medianen.

**1. Referansen holder.** Historisk prognose fra Open-Meteo er i praksis MET Nordic (1 km, samme grunnlag som yr, etterbehandlet med målinger, også Netatmo). Mot Netatmo-serien i Almåslia: avvik +0,3 °C, gjennomsnittlig feil 0,6 °C. Mot de 12 Frost-stasjonene: avvik +0,4 °C, feil 1,2 °C (fra −1,2 °C på Korsmyra til +1,6 °C i Norddal). Analysen er altså litt for mild, men mye bedre enn alt annet, og beholdes som referanse for det lokale tillegget.

**2. De globale modellene er 2 °C for kalde her, mer enn tabellen fra del 7 fanger.** Rå ECMWF 0,25° var 1,9 °C for kald i Almåslia og 2,4 °C for kald i snitt for alle punktene (GFS 2,5 og 2,3 °C, GEM 1,5 og 0,7 °C). Tabell + lokalt tillegg fjerner snittavviket, men feilen fra time til time er fortsatt 1,5–2 °C alt det første døgnet. Varianter av det lokale tillegget ga ingen målbar gevinst (se «Forsøkt og forkastet» under).

**3. Finmaskede prognoser treffer bedre.** ICON (DWD, 7 km over Europa til 5 døgn, deretter 13 km til 7,5 døgn) og MET Nordic (ca. 2,5 døgn) har mindre feil enn snittet av de tre korrigerte globale modellene, uten noen korreksjon. ECMWF 9 km var ikke bedre enn 0,25°-utgaven etter korreksjon og brukes ikke.

**Anker** (`buildGuide` i `index.html`): ankeret er snittet av ICON og MET Nordic de første 36 timene. MET Nordics andel fases ut til 60 timer, og deretter er ankeret ICON alene. Hvert ensemble flyttes time for time med vekt × (anker − ensemblets korrigerte middel). Vekten er 0,75 det første døgnet, 0,5 døgn 2–4, og avtar så til 0 ved døgn 7. Alle medlemmene flyttes like mye. Ankerprognosene hentes i samme kall som de tidligere kjøringene (Previous Runs API). Ankeret følger valget «Korriger temperatur». Ankermodellene brukes uten lokalt tillegg, for det ga ingen sikker gevinst.

Vektene er valgt fra 13 måneder med data (15. november 2025–27. desember 2026, `DIR=frost_long`). En fast vekt på 0,75 til døgn 5, som først ble valgt fra 2,5 måneder, ga nesten ingen gevinst etter første døgn over et helt år. Det stemmer med litteraturen (`kalibrering/LITTERATUR.md`): ensemblemiddelet er like godt som en enkelt finmasket kjøring fra døgn 3–4.

Test (`DIR=frost_long FROM=2025-11-15T00:00 node anker.js`), avvik / gjennomsnittlig feil i °C mot målt temperatur. «Globale» er snittet av deterministisk ECMWF, GFS og GEM:

| Almåslia (Netatmo), 13 måneder | 1 døgn | 2 døgn | 3 døgn | 5 døgn |
|---|---|---|---|---|
| Globale, rå | −2,0 / 2,25 | −2,1 / 2,31 | −2,2 / 2,42 | −2,2 / 2,67 |
| Globale, tabell + lokalt (som før) | −0,1 / 1,42 | −0,1 / 1,46 | −0,1 / 1,58 | −0,1 / 1,97 |
| Med anker | −0,1 / 1,23 | −0,3 / 1,39 | −0,3 / 1,49 | −0,1 / 1,88 |

| Alle 13 punkter, 13 måneder | 1 døgn | 2 døgn | 3 døgn | 5 døgn |
|---|---|---|---|---|
| Globale, rå | −1,5 / 2,20 | −1,5 / 2,25 | −1,6 / 2,37 | −1,6 / 2,62 |
| Globale, tabell + lokalt (som før) | +0,2 / 1,77 | +0,2 / 1,81 | +0,1 / 1,89 | +0,2 / 2,21 |
| Med anker | +0,3 / 1,51 | +0,2 / 1,63 | +0,1 / 1,72 | +0,3 / 2,11 |

Feilen går ned 13 % det første døgnet og 5–6 % døgn 2–5 i Almåslia, og 15 %, 10 %, 9 % og 5 % for alle punktene. Sjekk mot yr 27. desember 2026: døgnmedianene for Almåslia de neste ni døgnene lå 0,6–1,5 °C over yr med anker, mot 0,7–1,9 °C uten.

**Spredning.** Ensemblene er for sikre på temperaturen i et punkt de første døgnene: 27. desember 2026 var standardavviket mellom medlemmene 0,3–0,8 °C det første døgnet (ECMWF 0,8, GEFS 0,5, GEM 0,3), mens feilen med anker har standardavvik 1,6 °C etter ett døgn, 1,8 etter to, 1,9 etter tre og 2,4 etter fem (Almåslia, 13 måneder). Hvert medlem får derfor et fast tillegg z × √(mål² − spredning²), der z er normalfordelingskvantilen for medlemmets rang (etter middeltemperatur de tre første døgnene) og målet er 1,4 °C ved start, 1,6 ved ett døgn, 1,75 ved to, 1,9 ved tre, 2,4 ved fem og 2,8 ved sju døgn. Tillegget fases ut fra døgn 7 til 10. Kalde medlemmer blir altså kaldere og milde mildere, og et medlem beholder fortegnet gjennom prognosen, slik feil i et punkt gjør i virkeligheten. Dette kan ikke etterprøves historisk, fordi Open-Meteo ikke har arkiv over ensemblene. Målet er målt feil, ikke en antakelse.

**Forsøkt og forkastet** (alle testet mot målinger, ingen ga mer enn 1–2 % mindre feil): lokalt tillegg over 30 og 45 døgn, lineær regresjon mot prognosetemperatur, vekting etter temperatur, egne tillegg per ledetid, og egne tillegg for stabilt vær (lite skyer og vind) og natt/dag over et helt år.

**Kjent svakhet: kulde.** Når det faktisk var under −3 °C i Almåslia (215 timer), var alle prognosene ca. 2 °C for milde, også ICON og MET Nordic ett døgn fram. De rå globale modellene var da uten avvik, så tabellen fra del 7 (som legger til mest i kulde på bar mark) gjør vondt verre i dalbunnen når kald luft samler seg. Noe av dette er et utvalgsfenomen (de kaldeste timene er per definisjon de prognosene bommer mest på), men ikke alt: sortert etter *varslet* temperatur under −3 °C var korrigert GEM og rå ICON fortsatt 1–2 °C for milde. Perioden har bare én kuldeperiode (12.–13. desember), så dette er ikke korrigert ennå. Det bør ses på igjen når vinteren har gitt flere kalde døgn.

Litteraturgjennomgang av metoder for slik korreksjon: `kalibrering/LITTERATUR.md`.

## 9. Snømodellen mot målt snødybde, og justering av ERA5 på klimasiden (desember 2026)

Fire stasjoner nær Stordalen måler snødybde (Frost): FV650 Liabygda (318 moh), Grønning (312), E39 Ørskogfjell (305) og FV60 Strandafjellet (504). Det er første gang snømodellen er kontrollert mot målt snø og ikke mot seNorge, som selv er en modell. Vintrene 2022/23–2026/27, 1. oktober–31. mai, i alt ca. 1 900 døgn med målt snødybde. Snømodellen er kjørt med døgndata slik klimasiden gjør (`kalibrering/sno.py`, `sno.js`).

**1. Med riktig temperatur ga modellen for lite snø.** Drevet med målt døgntemperatur og analysens nedbør ga de gamle verdiene 17 cm i snitt mot 27 cm målt, og 22 cm for lite i påsken. Rå ERA5 traff likevel godt (24 mot 23 cm), men bare fordi ERA5 er 1–2 °C for kald her: to feil som opphevet hverandre. Det forklarer også hvorfor temperaturkorreksjonen i del 7 ga for lite snø i prognosene.

**2. Ny kalibrering.** Snøfallet ganges med 1,2 (`scf`, som SCF i SNOW-17: nedbørmålere fanger for lite snø i vind, og analysene bygger på dem), og smeltefaktoren er satt ned 20 %, til 2,0–3,6 mm/°C/døgn. Valgt fra et rutenett over snøfallsfaktor (1,0–1,5), smeltefaktor (× 0,6–1,0), smelteterskel (0–1 °C) og faseterskel:

| Målt temperatur, analysens nedbør (fire stasjoner) | Snitt modell / målt | Feil | Snødøgn ≥ 5 cm modell / målt | Påske, avvik |
|---|---|---|---|---|
| Før (snøfall × 1,0, smelt 2,5–4,5) | 17 / 27 cm | 14,5 cm | 996 / 1242 | −22 cm |
| Bare snøfall × 1,2 | 23 / 27 | 12,2 | 1100 / 1242 | −13 |
| Bare smelt × 0,7 | 22 / 27 | 12,4 | 1231 / 1242 | −13 |
| **Snøfall × 1,2 og smelt × 0,8 (valgt)** | 28 / 27 | 11,9 | 1281 / 1242 | −6 |
| Snøfall × 1,3 og smelt × 0,7 | 35 / 27 | 13,8 | 1386 / 1242 | +6 |

Med målt nedbør på Grønning (måleren fanger mindre enn analysen) gir de valgte verdiene fortsatt for lite (14 mot 19 cm), så 1,2 er et forsiktig valg. Smeltefaktoren er fortsatt innenfor det seNorge og HBV bruker (del 3).

**3. ERA5 på klimasiden.** ERA5 er 2–3 °C kaldere enn analysen om vinteren (Almåslia: 4,6 °C i januar, 3,3 i desember), og 1,2–2,1 °C kaldere enn målt på de fire stasjonene. Men avviket er mye mindre på nedbørsdøgn (0,3–2,1 °C) enn på tørre døgn (2,1–4,0 °C), og analysen er selv 0,3–1,7 °C for mild på disse dalstasjonene. Å legge hele forskjellen til ERA5 gir derfor altfor lite snø:

| ERA5 som pådriv, ny snømodell (fire stasjoner) | Snitt modell / målt | Feil |
|---|---|---|
| Rå ERA5 | 37 / 23 cm | 17 cm |
| ERA5 + 30 % av (analyse − ERA5) per måned (valgt) | 24 / 23 | 10 |
| ERA5 + 100 % | 7 / 23 | 17 |
| Analysen selv | 16 / 23 | 13 |
| Til sammenligning: gammel snømodell med rå ERA5 | 24 / 23 | 11 |

Klimasiden henter derfor historisk prognose fra 2023 for stedet og legger 30 % av månedsforskjellen til ERA5 (middel, maks og min hver for seg). Klimamodellene korrigeres deretter mot justert ERA5 som før. Treffet mot målt snø er omtrent som før (feil 10 mot 11 cm), men nå uten at en for kald temperatur skjuler en snømodell som ga for lite snø. I Almåslia gir det 63 cm påskedag 2023, 53 cm i 2024, 0 cm i 2025 og 5 cm i 2026 (rå ERA5 med ny modell: 118, 104, 8 og 13 cm).

**Svakheter.** Fire stasjoner i ett område og fire vintre er lite, og verdiene kan passe dårligere andre steder i landet. Analysen (MET Nordic via Open-Meteo) er for mild på dalstasjonene, trolig fordi høydejusteringen med fast temperaturfall ikke fanger kald luft i dalbunnen. Derfor gir innkjøringen av snødekket på prognosesiden fortsatt noe for lite snø på slike steder (16 mot 23 cm). Andelen 30 % er valgt etter treff mot snødybde, ikke utledet fysisk.

## 10. Temperaturen på klimasiden mot målinger, Almåslia og Bjorli hyttefelt (desember 2026)

I del 9 ble ERA5 justert med 30 % av forskjellen mot analysen. Andelen ble valgt for å treffe målt snødybde, ikke målt temperatur, og vinteren ble stående ca. 1 °C for kald (tabellen under). Her er temperaturen kalibrert direkte mot målinger for de to stedene, og kontrollert mot snø etterpå. Skript: `kalibrering/klimatemp.py`, `klimatemp.js`, `klimasno.js`, `klimalokal.js` og `sammenlign.js`.

**Målinger.**

* **Frost (MET):** døgnverdier fra 2010 for åtte stasjoner. Bjorli (SN61630, 579 moh) har temperatur, nedbør, snødybde, fuktighet og vind for 16 vintre. E136 Bjorli, Brustuglia og Lora har temperatur. På Sunnmøre: FV650 Liabygda, E39 Ørskogfjell og FV60 Strandafjellet (temperatur og snødybde) og Grønning.
* **Netatmo:** døgnmiddel, -min og -maks. Almåslia: medianen av ti stasjoner innen 2 km, høydejustert til 389 moh (2 046 døgn, 2021–2026). Bjorli hyttefelt (62,268° N, 8,190° Ø, 625 moh): medianen av ti stasjoner på 590–700 moh, uten høydejustering (2 369 døgn, 2018–2026).
* **seNorge (NVE):** temperatur, nedbør og snø fra 1980 for alle punktene, til sammenligning.

**Hyttefeltet på Bjorli er mildere enn målestasjonen.** Netatmo-stasjonene i lia er 1–2 °C varmere enn stasjonen i dalbunnen fra desember til februar (2,0 °C på tørre døgn, 1,0 °C på nedbørsdøgn). Forskjellen ligger i nettene: døgnets laveste temperatur er 3–4 °C høyere i lia, døgnets høyeste omtrent lik. Det er kald luft som samler seg i dalbunnen, ikke målefeil. Stasjonene på 700–765 moh er like milde som dem på 600 moh om vinteren, så det er ikke brukt noe temperaturfall med høyden.

**1. ERA5 mot målt temperatur** (november–april, °C, alle døgn / nedbørsdøgn med minst 1 mm i ERA5 / tørre døgn):

| | ERA5 | Analysen (MET Nordic) |
|---|---|---|
| Almåslia (Netatmo) | −2,5 / −1,7 / −3,5 | +0,5 / +0,4 / +0,5 |
| Bjorli hyttefelt (Netatmo) | −1,3 / −0,9 / −1,7 | +0,1 / +0,1 / 0,0 |
| Bjorli målestasjon | +0,1 / −0,2 / +0,4 | +0,3 / +0,2 / +0,3 |
| Liabygda | −1,6 / −1,0 / −2,4 | +1,7 / +1,2 / +2,3 |
| Ørskogfjell | −1,7 / −1,4 / −2,0 | +0,3 / +0,2 / +0,4 |
| Strandafjellet | −1,7 / −1,4 / −2,2 | +0,3 / +0,2 / +0,4 |

ERA5 er 1,5–2,5 °C for kald på Sunnmøre og treffer i dalbunnen på Bjorli. I hyttefeltet på Bjorli er ERA5 riktig i november–januar og 1–3 °C for kald i februar–april. Avviket er størst på tørre døgn og i de kaldeste døgnene.

**2. Metoden som er valgt: kvantiljustering for nedbørsdøgn og tørre døgn** (`qmOffsets` og `applyQM` i `klima-kjerne.js`). For hver kalendermåned (med nabomånedene) og for nedbørsdøgn og tørre døgn hver for seg flyttes ERA5-temperaturen til samme kvantil i den målte fordelingen (11 kvantiler, 5–95 %). Maks og min flyttes like mye som middelet. Tabellene for de to stedene ligger i `klima-lokal.js` og brukes av klimasiden når stedet ligger innen 500 m og 60 høydemeter. Klimamodellene korrigeres deretter mot den justerte ERA5-serien som før (del 6).

Alternativene er testet ved å kalibrere mot målt temperatur på hver stasjon og kjøre snømodellen med justert ERA5 mot målt snødybde samme sted. Temperatur: avvik / gjennomsnittlig feil, november–april. Snø: snitt modell / målt, og andel døgn med minst 10 cm rundt jul, vinterferie og påske (modell / målt).

| Sunnmøre (tre stasjoner med snø, Almåslia med i temperaturen) | Temperatur | Snø | Jul | Vinterferie | Påske |
|---|---|---|---|---|---|
| ERA5 rå | −1,9 / 2,1 °C | 64 / 39 cm | 100 / 71 % | 100 / 88 % | 90 / 70 % |
| 30 % av analysen (del 9) | −1,0 / 1,7 | 39 / 39 | 93 / 71 | 99 / 88 | 65 / 70 |
| 100 % av analysen | +1,0 / 1,8 | 10 / 39 | 43 / 71 | 45 / 88 | 26 / 70 |
| Målt, ett tillegg per måned | 0,0 / 1,5 | 18 / 39 | 54 / 71 | 73 / 88 | 48 / 70 |
| Målt, nedbørsdøgn og tørre døgn hver for seg | 0,0 / 1,3 | 24 / 39 | 72 / 71 | 83 / 88 | 57 / 70 |
| **Målt, kvantiler for nedbørsdøgn og tørre døgn (valgt)** | −0,1 / 1,3 | 28 / 39 | 78 / 71 | 90 / 88 | 60 / 70 |

| Bjorli målestasjon (16 vintre) | Temperatur (fem punkter) | Snø | Påske |
|---|---|---|---|
| ERA5 rå | −0,5 / 2,1 °C | 63 / 54 cm | 107 / 86 cm |
| 30 % av analysen (del 9) | −0,3 / 2,0 | 63 / 54 | 103 / 86 |
| **Målt, kvantiler (valgt)** | 0,0 / 1,8 | 50 / 54 | 77 / 86 |

Den valgte metoden gir riktig temperatur både på nedbørsdøgn og tørre døgn, den minste feilen fra døgn til døgn, og en snøhyppighet rundt jul og vinterferie som stemmer med målt. Med 30 % var snittet for snødybden riktig, men bare fordi en for kald temperatur ga for mange snødøgn (93 mot 71 % rundt jul). Ett tillegg per måned gir for lite snø: ERA5 treffer best i kalde snøvær, og et fast tillegg gjør snøvær til regn. Analysen kan ikke brukes som fasit alene: den er 0,3–1,7 °C for mild på stasjonene på Sunnmøre, og da forsvinner snøen.

For steder uten lokal kalibrering brukes fortsatt 30 % av analysen (del 9).

**3. Snømodellen på Bjorli.** Med målt temperatur, fuktighet og vind på målestasjonen og seNorges nedbør gir snømodellen 54 cm i snitt mot 54 cm målt (feil 12,5 cm), 99 mot 93 cm i vinterferien og 70 mot 83 cm i april. Med nedbørmålerens egne tall blir det 36 cm: måleren fanger en tredel mindre vinternedbør enn seNorge regner med (2,3 mot 3,1 mm per døgn). Uten døgnsvingning i temperaturen blir det for mye snø (68 cm). Snømodellen fra del 9 er derfor beholdt uendret.

**4. Nedbøren.** ERA5 har 3,7 mm per døgn på Bjorli om vinteren (seNorge 3,1, analysen 2,3) og 5,4 mm i Almåslia (seNorge 6,9, analysen 5,7). Å skalere ERA5-nedbøren til seNorge stasjon for stasjon ga dårligere treff mot målt snø (Bjorli 39 mot 54 cm) og er ikke tatt i bruk. På Bjorli brukes ERA5-nedbøren uendret. For Almåslia, se del 11.

**5. Bjorli mot Almåslia (`sammenlign.html`).** `sammenlign.js` kjører hele kjeden for de to stedene og lagrer resultatet i `sammenlign-data.js`: justert ERA5 for 1991–2020 og de siste ti vintrene, og de sju klimamodellene for vintrene 2021–2050. Julaften er 24. desember, vinterferien 18.–24. februar (uke 8), og påsken palmesøndag–2. påskedag for de ti påskene 2027–2036. Spennet er laveste og høyeste verdi blant de sju modellene.

Sjanse for minst 10 cm snø, og døgnmiddeltemperatur. I parentes spennet mellom de sju modellene. Almåslia med nedbørfaktoren 1,2 fra del 11:

| | Modeller 2021–2050 | Historisk vær 1991–2020 | Siste ti vintre (2017–2026) | Temperatur 2021–2050 |
|---|---|---|---|---|
| Julaften, Bjorli hyttefelt | 98 % (90–100) | 100 % | 100 % | −5,4 °C (−7,4 til −3,9) |
| Julaften, Almåslia | 75 % (53–93) | 93 % | 90 % | −1,3 °C (−2,8 til −0,2) |
| Vinterferien, Bjorli hyttefelt | 100 % (100–100) | 100 % | 100 % | −4,4 °C (−5,2 til −3,3) |
| Vinterferien, Almåslia | 91 % (67–100) | 97 % | 90 % | −0,7 °C (−1,3 til +0,2) |
| Påsken, Bjorli hyttefelt | 95 % (87–99) | 99 % | 84 % | +1,8 °C (+1,3 til +2,1) |
| Påsken, Almåslia | 58 % (29–84) | 85 % | 60 % | +3,5 °C (+2,9 til +3,8) |

For påsken 2027 (28. mars) er sjansen 100 % på Bjorli og 76 % i Almåslia (53–92 %). Rå ERA5 ga 100 % for alle høytidene begge steder, og 128 cm som vanlig snødybde i Almåslia i påsken mot 59 cm med riktig temperatur og nedbør.

Kontroll mot målt snø på Bjorli målestasjon: alle de 16 påskene 2011–2026 hadde minst 22 cm på påskedag, og alle julaftener minst 16 cm. Modellen gir 84 % for hyttefeltet de siste ti vintrene, altså noe lavt. Den smelter bort snøen for tidlig i snøfattige år (2025 og 2026).

**Svakheter.**

* Netatmo-stasjoner står ofte ved hus og kan vise 0,5–1 °C for mye, særlig på solrike døgn i april (døgnets høyeste er 2 °C over målestasjonen på tørre døgn i april, mot 0,7 °C ellers). Det gjør i så fall vårtemperaturen litt for høy og påskesnøen litt for liten.
* Med riktig temperatur og uendret ERA5-nedbør blir snøen på Sunnmøre for liten (28 mot 39 cm). Det er rettet med en nedbørfaktor for Almåslia (del 11).
* Kalibreringen bygger på 5–8 år med Netatmo-målinger og brukes på ERA5 tilbake til 1980. Den forutsetter at ERA5s feil har vært den samme hele tiden.
* Klimamodellene følger utslippsbanen SSP5-8.5, men varmer mindre enn det som er målt det siste tiåret (se tallene over for «siste ti vintre»).

## 11. Nedbørfaktor for Almåslia, og sesongvarselet med justert ERA5 (desember 2026)

**1. ERA5-nedbøren i Almåslia ganges med 1,2.** Det finnes ingen nedbørmåler i Stordalen, og seNorge og analysen spriker (ERA5 5,4 mm per døgn om vinteren, analysen 5,7, seNorge 6,9). Faktoren er derfor valgt mot målt snødybde på de tre stasjonene på Sunnmøre, med temperaturen kalibrert mot målt på hver stasjon (`PF=1.2,1.3 node klimatemp.js`):

| Faktor på ERA5-nedbøren | Snø, snitt modell / målt | Feil | Liabygda | Ørskogfjell | Strandafjellet | Påske |
|---|---|---|---|---|---|---|
| 1,0 | 28 / 39 cm | 16,6 cm | 25 / 31 | 16 / 23 | 46 / 70 | 36 / 59 cm |
| **1,2 (valgt)** | 39 / 39 | 14,6 | 36 / 31 | 22 / 23 | 63 / 70 | 54 / 59 |
| 1,3 | 44 / 39 | 16,4 | 41 / 31 | 26 / 23 | 71 / 70 | 64 / 59 |
| 1,2 bare under 1 °C | 37 / 39 | 14,1 | 33 / 31 | 21 / 23 | 60 / 70 | 50 / 59 |

Alle tre stasjonene lå 20–35 % for lavt uten faktor, så det er et felles avvik i området og ikke én stasjon. Faktoren ligger mellom analysen (+6 %) og seNorge (+28 %). Den ligger i `klima-lokal.js` (`pf`) og brukes på klimasiden, i sammenligningen og i sesongvarselet. Klimamodellenes nedbør skaleres mot ERA5 og får dermed samme faktor. På Bjorli traff snøen uten faktor (50 mot 54 cm).

Svakhet: faktoren er valgt mot snø, så den retter også opp andre feil i snømodellen på disse stasjonene. Regn om sommeren blir 20 % for høyt, men det brukes ikke.

**2. Sesongvarselet (langtidsutsikten på prognosesiden) ga altfor mye snø i Almåslia.** «Tidligere vintre» kjørte snømodellen med rå ERA5, som er 2,5 °C for kald i Almåslia, og SEAS5 ble korrigert mot den samme for kalde normalen. Kalibreringen på klimasiden (del 9 og 10) var aldri tatt i bruk her. Nå justeres ERA5 først (`adjustEra5` i `index.html`, `adjustHourly` i `klima-kjerne.js`): mot målt temperatur og med nedbørfaktor der stedet har lokal kalibrering, ellers med 30 % av forskjellen mot analysen som på klimasiden. Tillegget regnes ut fra døgnets middeltemperatur og nedbør og legges på alle timene i døgnet.

**3. SEAS5 flyttes for nedbørsdøgn og tørre døgn hver for seg** (`correctSeas`). Med én forskyvning per måned ble SEAS5 liggende langt under tidligere vintre etter at ERA5 var rettet (11 mot 39 cm 1. april): nedbørsdøgn er mildere enn tørre døgn, forskjellen er mindre i SEAS5s grove ruter, og nedbørsværet ble for mildt. Nå flyttes temperaturen mot ERA5-normalen for samme slags døgn i måneden (minst 1 mm, eller tørt).

Almåslia 31. desember 2026, fra 7 cm snø. Median snødybde, SEAS5 / tidligere vintre:

| | 1. feb. | 1. mars | 1. april | Sjanse for ≥ 10 cm 1. april |
|---|---|---|---|---|
| Før | 57 / 58 cm | 71 / 90 cm | 73 / 88 cm | 98 / 97 % |
| ERA5 justert, SEAS5 som før | 27 / 41 | 29 / 61 | 11 / 39 | 51 / 74 % |
| ERA5 justert, SEAS5 for nedbørsdøgn og tørre døgn (nå) | 39 / 41 | 48 / 61 | 28 / 39 | 75 / 74 % |

På Bogneset (uten lokal kalibrering) er justeringen +0,7 °C i desember–februar, og utsikten er nesten uendret.

**4. Høytidene i langtidsutsikten, og Bjorli hyttefelt på prognosesiden.** Vinterferien (uke 8) og påsken (palmesøndag–2. påskedag) i inneværende sesong er skravert i grafen og har egne rader øverst i tabellen: median snødybde og andel av døgnene i perioden med minst 10, 30, 50 og 100 cm, for SEAS5 og for tidligere vintre. Bjorli hyttefelt (625 moh) er standardsted på prognosesiden. Langtidsutsikten der bruker kvantiltabellen mot målt temperatur fra del 10. De korte prognosene får det lokale tillegget fra del 7, som regnes ut på nytt for hvert sted fra de siste 21 døgnene mot analysen (analysen ligger 0,1 °C fra målt temperatur i hyttefeltet).

## Kjente begrensninger

* Nedbøren er ikke høydejustert: bare temperaturen nedskaleres. Orografisk forsterkning mangler, så nedbøren er trolig for lav høyt til fjells.
* Ingen snøfokk, ingen skog eller avskjæring, ingen strålingsterm i smeltingen.
* Temperaturkorreksjonen av prognosene (del 7) er laget mot seNorge. Snømodellen og klimasiden er senere kontrollert mot målinger (del 8–11), men lokal kalibrering mot målt temperatur finnes bare for Almåslia og Bjorli hyttefelt.
* RH nedskaleres ikke med høyden.
* ERA5 (ca. 30 km) og SEAS5 har grovere nedbør enn de korte prognosene. Systematiske forskjeller i nedbør mellom ERA5 og SEAS5 er ikke korrigert.

## Referanser

* Day, G. N. (1985). Extended streamflow forecasting using NWSRFS. *J. Water Resour. Plann. Manage.* 111, 157–170.
* Johnson, S. J. mfl. (2019). SEAS5: the new ECMWF seasonal forecast system. *GMD* 12, 1087–1117.

* Anderson, E. A. (1976). *A point energy and mass balance model of a snow cover.* NOAA Tech. Rep. NWS 19.
* Anderson, E. A. (2006). *Snow Accumulation and Ablation Model – SNOW-17.* NWS.
* Baxter, M. A., Graves, C. E., Moore, J. T. (2005). A climatology of snow-to-liquid ratio for the contiguous United States. *Wea. Forecasting* 20, 729–744.
* Froidurot, S. mfl. (2014). Sensitivity of precipitation phase over the Swiss Alps to different meteorological variables. *J. Hydrometeor.* 15.
* Harder, P., Pomeroy, J. (2013, 2014). Estimating precipitation phase using a psychrometric energy balance method; Hydrological model uncertainty due to precipitation-phase partitioning methods. *Hydrol. Process.*
* Hedstrom, N. R., Pomeroy, J. W. (1998). Measurements and modelling of snow interception in the boreal forest canopy. *Hydrol. Process.* 12, 1611–1625.
* Helfricht, K. mfl. (2018). Obtaining sub-daily new snow density from automated measurements in high mountain regions. *HESS* 22, 2655–2668.
* Hock, R. (2003). Temperature index melt modelling in mountain areas. *J. Hydrol.* 282, 104–115.
* Jennings, K. S., Winchell, T. S., Livneh, B., Molotch, N. P. (2018). Spatial variation of the rain–snow temperature threshold across the Northern Hemisphere. *Nat. Commun.* 9, 1148.
* Jennings, K. S., Molotch, N. P. (2019). The sensitivity of modeled snow accumulation and melt to precipitation phase methods across a climatic gradient. *HESS* 23, 3765–3786.
* Pahaut, E. (1976). La métamorphose des cristaux de neige. *Monographies de la Météorologie Nationale* 96.
* Roebber, P. J. mfl. (2003). Improving snowfall forecasting by diagnosing snow density. *Wea. Forecasting* 18.
* Saloranta, T. M. (2012). Simulating snow maps for Norway: description and statistical evaluation of the seNorge snow model. *The Cryosphere* 6, 1323–1337.
* Saloranta, T. M. (2016). Operational snow mapping with simplified data assimilation using the seNorge snow model. *J. Hydrol.* 538, 314–325.
* Saloranta, T. M. (2014). New version (v.1.1.1) of the seNorge snow model and snow maps for Norway. NVE-rapport 6/2014.
* Cannon, A. J., Sobie, S. R., Murdock, T. Q. (2015). Bias correction of GCM precipitation by quantile mapping: How well do methods preserve changes in quantiles and extremes? *J. Climate* 28, 6938–6959.
* Vionnet, V. mfl. (2012). The detailed snowpack scheme Crocus and its implementation in SURFEX v7.2. *GMD* 5, 773–791.
