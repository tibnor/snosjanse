# Målte temperaturer (Frost, MET) for stasjoner rundt Almåslia i Stordalen, og Open-Meteo-data for de samme punktene.
# Frost krever klient-ID (brukernavn i Basic auth): FROST_ID=... python3 frost.py. Data lagres i frost/ (ikke i git).
import json, urllib.request, urllib.parse, os, sys, time, base64
S, E = os.environ.get("S", "2026-09-01"), "2026-12-27"
DIR = os.environ.get("DIR", "frost")
ALM = ("almaslia", 62.3958, 7.1972, 389.2)
ST = ["SN60670","SN60620","SN61070","SN60225","SN60310","SN61310","SN60810","SN60650","SN60500","SN60800","SN60400","SN60640"]
HDR = {}
if os.environ.get("FROST_ID"): HDR["Authorization"] = "Basic " + base64.b64encode((os.environ["FROST_ID"] + ":").encode()).decode()
def get(u, hdr={}, n=4):
    for k in range(n):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=hdr), timeout=180))
        except Exception as e: print("retry", u[:100], e, file=sys.stderr); time.sleep(5)
    raise RuntimeError(u)
os.makedirs(DIR, exist_ok=True)
src = get("https://frost.met.no/sources/v0.jsonld?ids=" + ",".join(ST), HDR)["data"]
pts = [ALM]
for s in src:
    lon, lat = s["geometry"]["coordinates"]; fn = f"{DIR}/{s['id']}.json"
    pts.append((s["id"], lat, lon, s["masl"]))
    if os.path.exists(fn): continue
    d = None
    for res in ["PT1H", "PT10M"]:   # veistasjonene (Statens vegvesen) har bare 10-minuttersverdier; hele timer brukes
        q = urllib.parse.urlencode({"sources": s["id"], "referencetime": f"{S}/2026-12-28", "elements": "air_temperature", "timeresolutions": res})
        try: d = get("https://frost.met.no/observations/v0.jsonld?" + q, HDR, 1)["data"]; break
        except Exception as e: pass
    if d is None: print("ingen data", s["id"], s["name"]); continue
    d = [r for r in d if r["referenceTime"][14:16] == "00"]
    obs = {}
    for r in d:
        o = [x for x in r["observations"] if x.get("timeOffset", "PT0H") == "PT0H"] or r["observations"]
        obs[r["referenceTime"][:13] + ":00"] = o[0]["value"]
    json.dump({"id": s["id"], "name": s["name"], "lat": lat, "lon": lon, "masl": s["masl"], "holder": s.get("stationHolders"), "obs": obs}, open(fn, "w"))
    print(s["id"], s["name"], s["masl"], len(obs))
XV = os.environ.get("XV", "")   # ekstra variabler (1 døgns ledetid), f.eks. cloud_cover,wind_speed_10m
PV = ",".join([v + "_previous_day1" for v in XV.split(",") if v] + ["temperature_2m" + x for x in ["", "_previous_day1", "_previous_day2", "_previous_day3", "_previous_day5", "_previous_day7"]])
for name, lat, lon, masl in pts:
    q = f"?latitude={lat}&longitude={lon}&elevation={masl}&timezone=GMT&start_date={S}&end_date={E}"
    for kind, u in [("hf", f"https://historical-forecast-api.open-meteo.com/v1/forecast{q}&hourly=temperature_2m,precipitation&models=metno_seamless,ecmwf_ifs025,icon_seamless,ukmo_seamless"),
                    ("prev", f"https://previous-runs-api.open-meteo.com/v1/forecast{q}&hourly={PV}&models=ecmwf_ifs025,gem_global,gfs_global"),
                    ("prev2", f"https://previous-runs-api.open-meteo.com/v1/forecast{q}&hourly={PV}&models=metno_seamless,ecmwf_ifs,icon_seamless")]:
        fn = f"{DIR}/{name}_{kind}.json"
        if os.path.exists(fn): continue
        j = get(u); json.dump(j, open(fn, "w")); time.sleep(1)
    print("om", name)
