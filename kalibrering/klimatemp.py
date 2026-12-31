# Data til kalibrering av temperaturen på klimasiden (del 10 i SNOMODELL.md), for Almåslia og Bjorli hyttefelt.
# Henter i tre trinn, hvert trinn lagrer i klima/ (ikke i git) og hopper over det som finnes fra før:
#   python3 klimatemp.py frost     målt døgntemperatur, nedbør og snødybde (Frost) for stasjonene under
#   python3 klimatemp.py netatmo   døgnverdier fra Netatmo-stasjoner innen 3 km fra de to stedene
#   python3 klimatemp.py senorge seNorge (NVE) for de samme punktene, fra 1980
#   python3 klimatemp.py om        ERA5 og historisk prognose (Open-Meteo) for stasjonene og de to stedene
#   python3 klimatemp.py cmip      de sju klimamodellene for de to stedene
# Frost og Netatmo krever FROST_ID og NETATMO_TOKEN (se frost.py og netatmo.py).
import json, urllib.request, urllib.parse, os, sys, time, base64, math, calendar
S, E = "2010-01-01", os.environ.get("E", "2026-12-28")
SITES = [("almaslia", "Almåslia", 62.3958, 7.1972, 389.2), ("bjorli", "Bjorli hyttefelt", 62.268, 8.19, 625.0)]
# Stasjoner med målt temperatur. De fire første ligger rundt Bjorli (Lesja), de fire siste rundt Stordalen.
ST = ["SN61630", "SN61620", "SN61580", "SN16845", "SN60670", "SN61070", "SN60225", "SN60620"]
DAILY = "temperature_2m_mean,temperature_2m_max,temperature_2m_min,precipitation_sum,relative_humidity_2m_mean,wind_speed_10m_mean"
CMIP = ["CMCC_CM2_VHR4", "EC_Earth3P_HR", "FGOALS_f3_H", "HiRAM_SIT_HR", "MPI_ESM1_2_XR", "MRI_AGCM3_2_S", "NICAM16_8S"]
D = "klima"; os.makedirs(D, exist_ok=True)
FH = {}
if os.environ.get("FROST_ID"): FH["Authorization"] = "Basic " + base64.b64encode((os.environ["FROST_ID"] + ":").encode()).decode()
NH = {"Authorization": "Bearer " + os.environ.get("NETATMO_TOKEN", "x")}

def get(u, hdr={}, n=4, wait=20, timeout=240):
    for k in range(n):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=hdr), timeout=timeout))
        except urllib.error.HTTPError as e:
            body = e.read()[:200].decode("utf8", "replace")
            if e.code in (404, 412): return None            # Frost: ingen data
            if "Daily API request limit" in body: raise SystemExit("Open-Meteo: daglig grense nådd, prøv igjen i morgen")
            print("retry", e.code, u[:90], body, file=sys.stderr); time.sleep(wait * (k + 1))
        except Exception as e: print("retry", u[:90], e, file=sys.stderr); time.sleep(wait * (k + 1))
    raise RuntimeError(u)

def frost():
    for s in get("https://frost.met.no/sources/v0.jsonld?ids=" + ",".join(ST), FH)["data"]:
        fn = f"{D}/{s['id']}.json"
        if os.path.exists(fn): continue
        lon, lat = s["geometry"]["coordinates"]; obs = {}
        for el, key in [("mean(air_temperature P1D)", "T"), ("max(air_temperature P1D)", "Tx"), ("min(air_temperature P1D)", "Tn"),
                        ("sum(precipitation_amount P1D)", "P"), ("surface_snow_thickness", "sd"),
                        ("mean(relative_humidity P1D)", "RH"), ("mean(wind_speed P1D)", "U")]:
            o = {}
            for y in range(int(S[:4]), int(E[:4]) + 1, 4):   # fire år om gangen (grense på antall verdier)
                q = urllib.parse.urlencode({"sources": s["id"], "referencetime": f"{max(S, f'{y}-01-01')}/{min(E, f'{y + 3}-12-31')}", "elements": el, "timeresolutions": "P1D"})
                j = get("https://frost.met.no/observations/v0.jsonld?" + q, FH)
                for r in (j or {}).get("data", []):
                    # temperatur: døgnet 00–00 UTC (PT0H) der det finnes, ellers 06–06. Nedbør og snødybde: kl. 06.
                    x = sorted(r["observations"], key=lambda z: ["PT0H", "PT6H"].index(z.get("timeOffset")) if z.get("timeOffset") in ("PT0H", "PT6H") else 9)[0]
                    if x["value"] is not None and (key != "sd" or x["value"] >= 0): o[r["referenceTime"][:10]] = x["value"]
            obs[key] = o
        json.dump({"id": s["id"], "name": s["name"], "lat": lat, "lon": lon, "masl": s["masl"], "obs": obs}, open(fn, "w"))
        print(s["id"], s["name"], s["masl"], {k: len(v) for k, v in obs.items()})

def netatmo():
    T0, T1 = calendar.timegm((2015, 1, 1, 0, 0, 0)), calendar.timegm(time.strptime(E, "%Y-%m-%d"))
    def nget(path, **q): return (get("https://api.netatmo.com/api/" + path + "?" + urllib.parse.urlencode(q), NH) or {}).get("body")
    for sid, name, LAT, LON, masl in SITES:
        fn = f"{D}/netatmo_{sid}.json"
        if os.path.exists(fn): continue
        kx = 111.2 * math.cos(math.radians(LAT)); out = []
        pub = nget("getpublicdata", lat_ne=LAT + 0.04, lon_ne=LON + 0.08, lat_sw=LAT - 0.04, lon_sw=LON - 0.08, required_data="temperature", filter="false")
        for s in pub or []:
            lon, lat = s["place"]["location"]; d = math.hypot((lat - LAT) * 111.2, (lon - LON) * kx)
            mod = [m for m, v in s["measures"].items() if "temperature" in v.get("type", [])]
            if d > 3 or not mod: continue
            obs = {}; t = T0
            while t < T1:
                b = nget("getmeasure", device_id=s["_id"], module_id=mod[0], scale="1day", type="temperature,min_temp,max_temp", date_begin=t, date_end=T1, optimize="false", real_time="false")
                if not b: break
                ks = sorted(int(k) for k in b)
                for k in ks:
                    v = b[str(k)]
                    if v[0] is not None: obs[time.strftime("%Y-%m-%d", time.gmtime(k))] = v
                if ks[-1] <= t: break
                t = ks[-1] + 1; time.sleep(0.5)
            out.append({"km": round(d, 2), "masl": s["place"].get("altitude"), "lat": round(lat, 4), "lon": round(lon, 4), "obs": obs})
            print(sid, round(d, 1), "km", s["place"].get("altitude"), "moh", len(obs), "døgn", min(obs) if obs else "")
        json.dump(out, open(fn, "w"))

def senorge():
    # seNorge (NVE, 1 km): døgntemperatur, nedbør, snødybde og snømengde, bygget på interpolerte målinger. Krever pyproj.
    from pyproj import Transformer
    tr = Transformer.from_crs(4326, 25833, always_xy=True)
    pts = [(s[0], s[2], s[3]) for s in SITES]
    for sid in ST:
        s = json.load(open(f"{D}/{sid}.json")); pts.append((sid, s["lat"], s["lon"]))
    for pid, lat, lon in pts:
        fn = f"{D}/{pid}_sn.json"
        if os.path.exists(fn): continue
        x, y = (round(v) for v in tr.transform(lon, lat)); out = {}
        for th in ["tm", "rr", "sd", "swe"]:
            j = get(f"https://gts.nve.no/api/GridTimeSeries/{x}/{y}/1980-09-01/{E}/{th}.json")
            out[th] = [None if v == 65535 else v for v in j["Data"]]; out["alt"] = j["Altitude"]; out["start"] = j["StartDate"]
        json.dump(out, open(fn, "w")); print(pid, "seNorge", out["alt"], "moh", len(out["tm"]), out["start"])

def chunks(url, a, b, step, pause=2):
    # henter år for år og setter sammen (lange forespørsler henger eller avvises)
    out = None
    for y in range(int(a[:4]), int(b[:4]) + 1, step):
        s0, s1 = max(a, f"{y}-01-01"), min(b, f"{y + step - 1}-12-31")
        if s0 > s1: continue
        j = get(f"{url}&start_date={s0}&end_date={s1}", timeout=90)
        if out is None: out = j
        else:
            for k, v in j["daily"].items(): out["daily"][k] += v
        time.sleep(pause)
    return out

def om():
    pts = [(s[0], s[2], s[3], s[4], "1980-09-01") for s in SITES]
    for sid in ST:
        s = json.load(open(f"{D}/{sid}.json")); pts.append((sid, s["lat"], s["lon"], s["masl"], S))
    for pid, lat, lon, masl, start in pts:
        q = f"?latitude={lat}&longitude={lon}&elevation={masl}&daily={DAILY}&wind_speed_unit=ms&timezone=Europe%2FOslo"
        for kind, u, a, step in [("era", "https://archive-api.open-meteo.com/v1/archive" + q, start, 10),
                                 ("hf", "https://historical-forecast-api.open-meteo.com/v1/forecast" + q, "2023-01-01", 1)]:
            fn = f"{D}/{pid}_{kind}.json"
            if os.path.exists(fn): continue
            json.dump(chunks(u, a, E, step), open(fn, "w")); print(pid, kind, flush=True)

def cmip():
    # modell for modell, så begge stedene har de samme modellene hvis døgnkvoten tar slutt underveis
    for m in CMIP:
        for sid, name, lat, lon, masl in SITES:
            q = f"?latitude={lat}&longitude={lon}&elevation={masl}&daily={DAILY}&wind_speed_unit=ms&timezone=Europe%2FOslo"
            fn = f"{D}/{sid}_{m}.json"
            if os.path.exists(fn): continue
            json.dump(chunks(f"https://climate-api.open-meteo.com/v1/climate{q}&models={m}", "1990-09-01", "2050-12-31", 10, 4), open(fn, "w")); print(sid, m, flush=True)

for step in sys.argv[1:] or ["frost", "netatmo", "om", "cmip"]: {"frost": frost, "netatmo": netatmo, "senorge": senorge, "om": om, "cmip": cmip}[step]()
