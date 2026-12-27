# Litteraturstudie: korrigering av 2 m-temperatur fra globale ensembler for ett punkt i dalterreng

Gjelder Almåslia i Stordalen (389 moh), vinter, med kaldluftssjøer og snødekke. Skrevet 27.12.2026.

Kildemerking: **[L]** lest i denne økten (fulltekst eller sammendrag på forlagets side), **[S]** bare sett som søketreff/utdrag, **[H]** gjengitt etter hukommelsen, ikke kontrollert nå. Nettverket slapp bare gjennom noen få verter (Copernicus GMD/HESS/TC, PMC, nature.com, weather.gov). AMS-tidsskriftene, ECMWF, arXiv, Wiley og MET sin GitHub-wiki kunne ikke leses, så mye av kjernelitteraturen står som [S] eller [H]. Tall merket [H] bør sjekkes før de siteres videre.

## Sammendrag

- Oppsettet i appen (regimeavhengig tabell, glidende lokal bias, trekk mot høyoppløst anker) ligner i hovedtrekk på det NOAA gjør i National Blend of Models og det MET gjør for yr. Det er rimelig for ett punkt med 3–4 ukers treningsdata. EMOS med flere parametere, BMA, kvantilmapping, analogmetoder og nevrale nett krever mer data enn appen har ved sidelasting.
- Den største mangelen er at spredningen ikke kalibreres. Rå ensembler er underdisperse for 2 m-temperatur mot punktobservasjoner, mest de første døgnene. Det gir for skråsikre svar på regn/snø og smelting rundt 0 °C.
- Det lokale tillegget brukes uendret ut til 35 døgn. Litteraturen støtter glidende biaskorreksjon bare ut til omtrent dag 5. Lenger ut bør tillegget gå mot en sesongverdi, og prognosen krympes mot klimatologi.
- Trekket mot ankeret er støttet, men vekten bør bestemmes av målt feil per ledetid, ikke være fast 75 % til dag 5. Det er grunn til å tro at vekten er for høy på dag 3–5.
- Fast 6,5 °C/km er dårlig begrunnet om vinteren. Det lokale tillegget fanger opp gjennomsnittsfeilen, men ikke at feilen skifter fortegn mellom inversjon og gjennomblåst vær. Et tillegg som avhenger av regime (sky, vind, modellens egen sjiktning) er faglig støttet, men gevinsten må måles.

## 1. Etablerte metoder og treningsvindu

- **MOS / EMOS (NGR).** Gneiting mfl. (2005, Mon. Wea. Rev. 133, 1098–1118, doi:10.1175/MWR2904.1) tilpasser middel a + b·x og varians c + d·S² ved å minimere CRPS, med glidende vindu på 40 døgn [H]. Raftery mfl. (2005, Mon. Wea. Rev. 133, 1155–1174, doi:10.1175/MWR2906.1) brukte 25 døgn for BMA [H]. Lang mfl. (2020, Nonlin. Processes Geophys. 27, 23–34) beskriver 30–60 døgn som det klassiske glidende vinduet og finner at trening over flere år (samme årstid) slår glidende vindu, fordi lavere estimeringsvarians betyr mer enn rask tilpasning [S].
- **Avtagende middel (Kalman-type).** Cui mfl. (2012, Wea. Forecasting 27, 396–410): B_ny = (1−w)·B_gammel + w·(prognose − analyse), w = 0,02, valgt framfor 1 % og 10 %. Forbedringen holder til omtrent dag 5 [S]. Glahn (2014, Wea. Forecasting 29, 1076) fant w = 0,025–0,05 best for temperatur [S]. NBM bruker samme metode per punkt, ledetid og element mot en høyoppløst analyse (Veenhuis 2015, NWS/MDL-presentasjon) [L]. Homleid (1995, Wea. Forecasting 10, 689–707) er den norske klassikeren med Kalman-filter per tid på døgnet [H].
- **BMA** gir lite utover enklere metoder: i NBM-testen på 335 stasjoner ga økende kompleksitet (ridge-regresjon, BMA) «diminishing returns» mot MAE-vekting [L]. EM-tilpasning overtilpasser lett på små utvalg (Veenhuis 2012, viser til Hamill 2007) [L].
- **Kvantilmapping og analogmetoder** (Hamill og Whitaker 2006; Delle Monache mfl. 2011, Mon. Wea. Rev.) trenger flere år med ensartede prognoser [H]. **Nevrale nett** (Rasp og Lerch 2018, Mon. Wea. Rev. 146, 3885–3900, doi:10.1175/MWR-D-18-0187.1) ble trent på flere år (2007–2015) og mange stasjoner samtidig [S]. Ingen av disse passer her.
- **Vurdering av appen.** Én parameter (additiv bias) på 21 døgn er godt innenfor det litteraturen bruker. At regresjon og ledetidsspesifikke tillegg ikke hjalp, stemmer med at flere parametere på 3–4 uker gir støy. Litteraturen peker heller på å kombinere en sesongbasert verdi fra flere år med et kort, avtagende avvik fra den. Faktoren 0,8 og taket ±3 °C er fornuftig krymping.

## 2. Hvordan MET gjør det, og hva som bør regnes som sannhet

- Nipen mfl. (2020, BAMS 101, E43–E57, doi:10.1175/BAMS-D-18-0237.1): MEPS (2,5 km) nedskaleres til 1 km og slås sammen med offisielle stasjoner og Netatmo ved ensemble-optimal interpolasjon, der hver kilde vektes etter usikkerhet. Analysen brukes til å biaskorrigere prognosen punkt for punkt [S]. Korreksjonen betyr mest de første 12 timene; feil over 3 °C ble omtrent halvert og MAE redusert med rundt 30 % (konferansesammendrag, ikke kontrollert mot artikkelen) [S]. Artikkelen framhever kaldluftssjøer som noe observasjonene retter opp [S].
- Lussana mfl. (2019, Q. J. R. Meteorol. Soc., doi:10.1002/qj.3646) beskriver interpolasjonen [S]. Kvalitetskontroll av Netatmo: TITAN (Båserud mfl. 2020, Adv. Sci. Res. 17, 153–163) [H]. seNorge_2018: Lussana mfl. (2019, Earth Syst. Sci. Data 11, 1531–1551) [H]. MEPS/HarmonEPS: Frogner mfl. (2019, Wea. Forecasting 34, 1909–1937) [H]. Detaljer om høydekorreksjonen i gridpp (lokal gradient fra modellen i et nabolag, med −6,5 °C/km som reserve) husker jeg bare omtrentlig [H].
- **Sannhet uten offisiell stasjon:** MET Nordic-analysen i punktet er det beste valget for trening, fordi den er timesoppløst, har Netatmo innebygd med kvalitetskontroll og er den samme størrelsen som ankeret varsler. seNorge er døgnverdier interpolert fra offisielle stasjoner uten Netatmo, og vil glatte ut inversjoner i daler uten stasjon. Medianen av minst tre Netatmo-stasjoner (høydejustert) bør beholdes som uavhengig kontroll, men den er ikke helt uavhengig siden analysen bruker de samme stasjonene. Merk at tabellen er tilpasset seNorge og det lokale tillegget MET Nordic; tillegget må da også dekke forskjellen mellom de to produktene.
- Préaux mfl. (2025, Geosci. Model Dev. 18, 8723–8749, doi:10.5194/gmd-18-8723-2025): på klare, stille netter over snø kan temperaturen i 2 m og 5 m avvike 2,5 °C, og følerhøyden alene kan forklare flere graders tilsynelatende modellbias [L]. Netatmo-følere på husvegg i ulik høyde over snøen har samme problem.

## 3. Høydekorreksjon og inversjoner

- Gao mfl. (2012, Hydrol. Earth Syst. Sci. 16, 4661–4673, doi:10.5194/hess-16-4661-2012), 12 stasjoner i Alpene, ERA-Interim: fast (månedlig) gradient ga MAE 2,60 °C på 3-timersdata, modellens egne gradienter mellom trykkflater (925–700 hPa) 1,64 °C. Gradientene er mindre og mer variable om vinteren, og avviket mot målt gradient er størst november–februar, trolig på grunn av lokale inversjoner modellen ikke gjengir [L].
- Fiddes og Gruber (2014, Geosci. Model Dev. 7, 387–405, doi:10.5194/gmd-7-387-2014), TopoSCALE: interpolerer trykkflatedata til terrenghøyden i stedet for fast gradient [L, sammendrag].
- Sheridan mfl. (2010, Meteorol. Appl., doi:10.1002/met.177) anslår lokal gradient fra modellfeltene; det hjelper i stabile forhold, men virkningen på RMSE var begrenset. Sheridan mfl. (2018, J. Appl. Meteor. Climatol.) legger til egne dal- og åsparametriseringer [S].
- Minder mfl. (2010, J. Geophys. Res.) fant midlere bakkenære gradienter på om lag 4–5 °C/km, klart under 6,5 [H].
- **Konklusjon:** 6,5 °C/km er forsvarlig som middel i gjennomblåst, fuktig vær, men ikke i stabilt vintervær. I kaldluftssjøer er feilen typisk flere grader og kan nå 5–10 °C på enkeltnetter [H, kvalitativt]. Ingen frittstående gradientmetode fanger en dalinversjon; det krever observasjoner (MET Nordic) eller en regimeavhengig statistisk korreksjon.

## 4. Modellbias over snø og stabile grensesjikt

- Haiden mfl. (2018, ECMWF Newsletter 157, 20–25) knytter vedvarende bias i 2 m-temperatur til koblingen mellom atmosfære og underlag, turbulent blanding, stråling og skyer [S]. Relatert arbeid peker på klarvær over snø som verstefall [S]. Sandu mfl. (2013, J. Adv. Model. Earth Syst., doi:10.1002/jame.20013) forklarer hvorfor globale modeller blander for mye i stabil sjiktning [H].
- Arduini mfl. (2019, J. Adv. Model. Earth Syst.) og Day mfl. (2020, samme tidsskrift): flerlags snøskjema reduserer den positive biasen i minimumstemperatur over snø og gir bedre døgnsvingning [S]. Skjemaet ble operativt i IFS syklus 48r1 i juni 2023 [H]. Data fra før dette beskriver altså en annen modell, noe som taler for adaptive metoder.
- **Vurdering:** biasen avhenger av tilstand (snø, sky, vind, tid på døgnet), og det støtter tabellens inndeling etter snø og vått/tørt. Det lokale tillegget har ingen slik avhengighet. I dalbunnen venter en at feilen skifter fortegn: modellen er for varm i klare, stille netter og for kald ellers (rå ECMWF −1,9 °C i snitt). Et middel over 21 døgn blander de to.

## 5. Kalibrering av spredningen

- Rå ensembler er underdisperse for 2 m-temperatur mot stasjoner; dette er selve motivasjonen for EMOS og BMA (Gneiting mfl. 2005; Raftery mfl. 2005; Hagedorn mfl. 2008, Mon. Wea. Rev. 136, 2608–2619) [H]. Rang-histogrammet i Veenhuis (2012) viser U-form selv etter enkel kalibrering [L]. Årsaken er særlig representativitetsfeil (rute mot punkt), som ensemblet ikke inneholder.
- Appens egne tall viser det samme: MAE 1,3–1,4 °C med anker tilsvarer et standardavvik i feilen på om lag 1,6–1,7 °C, mens rå ensemblespredning på dag 1 normalt er godt under 1 °C [H].
- Enkleste løsning med lite data er EMOS-variansen σ² = c + d·S² med d = 1 og c(ledetid) lik restvariansen etter biaskorreksjon, eller «dressing» av medlemmene (Roulston og Smith 2003, Tellus A 55, 16–30) [H]. For en akkumulerende snømodell må tillegget henge sammen i tid: gi hvert medlem ett fast avvik (eller AR(1) med lang hukommelse), tildelt etter rang slik at rekkefølgen bevares (ensemble copula coupling, Schefzik mfl. 2013, Statist. Sci.) [H]. Uavhengig støy per time midles bort og hjelper ikke.

## 6. Trekk mot høyoppløst deterministisk modell

- Prinsippet er godt støttet. NBM biaskorrigerer hver kilde mot analysen og vekter etter nylig MAE per ledetid (Woodcock og Engel 2005, Wea. Forecasting 20, 101–111); dette slo likevekting [L]. IMPROVER (Roberts mfl. 2023, BAMS) setter vekter etter relativ treffsikkerhet per ledetid og lar dem endre seg gradvis med ledetiden [S].
- Vekten bør følge feilvariansene: w_anker = σ_ens² / (σ_ens² + σ_anker²) ved ukorrelerte feil, lavere ved korrelerte. Fordelen til en høyoppløst enkeltkjøring er lokal representativitet og avtar raskt; fra omtrent dag 3–4 er ensemblemiddelet vanligvis like godt eller bedre i RMSE [H]. Fast 75 % til dag 5 er derfor trolig for høyt på dag 3–5.
- MET Nordic-prognosen rekker bare ca. 2,5 døgn [H]. Etter det består ankeret av ICON alene, så ankeret skifter karakter midt i det flate vektområdet. Vekten bør ta hensyn til det.

## 7. Ledetid over 10 døgn

- Standard er ledetidsavhengig modellklima fra hindcast. Mouatadid mfl. (2023, Nature Commun. 14, 3482, doi:10.1038/s41467-023-38874-y) beskriver ECMWF-standarden: trekk fra middelet av 11-medlems reforecast for de siste 20 årene innenfor ±6 dager, legg til observert middel. Deres «Dynamical++» lærer tillegget som observert minus varslet middel i et vindu rundt måldatoen over flere år, og midler over flere utstedelsesdatoer (tidsforskjøvet ensemble) [L].
- Glidende biaskorreksjon hjelper til omtrent dag 5 (Cui mfl. 2012) [S]; for lengre ledetider trengs reforecast (Hagedorn mfl. 2008; Hamill mfl. 2013, BAMS) [H].
- Uten hindcast: (a) la det lokale tillegget gå mot en sesongverdi med økende ledetid, (b) krymp avviket fra klimatologi med en faktor som avtar med ledetid, (c) midl over de siste kjøringene. Previous Runs API gir bare ledetider til 7 døgn, så modelldrift lenger ut kan ikke måles direkte.

## Prioriterte endringer

Alt under kan gjøres i nettleseren. Jeg har ikke kontrollert i denne økten hvilke variabler Open-Meteo faktisk tilbyr; det må sjekkes der det er nevnt.

1. **Kalibrer spredningen.** For hver ledetidsklasse: c = var(MET Nordic − korrigert ensemblemiddel) − midlere S², fra Previous Runs (dag 1–7) for siste 30–60 døgn, minst 0. Gi medlem i et fast avvik √c·z_i, der z_i er normalkvantiler tildelt etter rang. Hold c konstant fra dag 7. Forventet gevinst: riktigere sannsynlighet for regn/snø og smelting, lavere CRPS, ingen endring i MAE. Kontroll: forholdet spredning/feil nær 1, flatt rang-histogram, Brier-skår for T < 0,5 °C.
2. **Datastyrt ankervekt.** Beregn MSE per ledetid for anker og for korrigert ensemblemiddel (Previous Runs), sett w = MSE_ens / (MSE_ens + MSE_anker), glatt over ledetid, tak 0,8. Behandle MET Nordic og ICON hver for seg, så vekten faller når MET Nordic tar slutt. Forventet: liten gevinst dag 1–2, trolig 0,1–0,2 °C i MAE dag 3–5 (min antakelse, ikke fra litteraturen). Kontroll: MAE per ledetid mot dagens faste 75 %.
3. **Ledetidsavhengig lokalt tillegg.** b(ledetid) = b_sesong + (b_21d − b_sesong)·exp(−ledetid/τ), τ = 5–10 døgn. b_sesong er middelavviket for samme årstid (±30–45 dager, alle tilgjengelige år) mellom MET Nordic eller seNorge og Historical Forecast API. Etter dag 10–15: krymp avviket fra stedets klimatologi med en faktor som går mot 0,3–0,5 ved dag 35. Kontroll er vanskelig uten arkiv av lange ledetider; begynn å lagre prognoser.
4. **Regime- og døgnavhengig tillegg med krymping.** To klasser, stabil (snø, skydekke < 50 %, vind < 3 m/s, eller svak/negativ gradient mellom modellens 925- og 850 hPa-temperatur) og resten: b_k = (n_k·middel_k + κ·b_alle)/(n_k + κ), κ ≈ 5 døgn. Fra mars tilsvarende for dag/natt. Faglig godt støttet, men gevinsten er usikker siden den enkle regresjonen ikke hjalp. Størst nytte dag 3–10, der ankeret ikke lenger hjelper. Kontroll: betinget bias per klasse, MAE i kuldeperioder.
5. **Avtagende middel i stedet for fast vindu** (w = 0,05 per døgn) og **MAE-vekting mellom ECMWF, GEFS og GEM** som i NBM. Liten, men billig gevinst.
6. **Nåtidskorreksjon:** siste observerte avvik (analyse minus prognose nå) lagt til med halveringstid 6–12 timer. Hjelper bare første døgn.
7. **Ikke anbefalt:** full EMOS-regresjon, BMA, kvantilmapping, analoger eller nevrale nett på sidelastingsdata; å erstatte tillegget med en «bedre» fast høydegradient.

Felles kontroll: rullerende test utenfor treningsperioden over minst én hel vinter, mot både MET Nordic og Netatmo-medianen, med CRPS, MAE per ledetid, rang-histogram og Brier-skår rundt 0 °C. Sammenlign parvis med blokk-bootstrap per døgn.
