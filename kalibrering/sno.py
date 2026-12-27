# Målt snødybde (Frost) for fire stasjoner nær Stordalen, og døgndata fra ERA5 og historisk prognose (MET Nordic)
# for de samme punktene. Brukes av sno.js. FROST_ID=... python3 sno.py. Data lagres i frost_sno/ (ikke i git).
import json, urllib.request, urllib.parse, os, sys, time, base64
ST = ["SN60670", "SN60620", "SN61070", "SN60225"]
S, E = "2022-09-01", "2026-12-26"
DAILY = "temperature_2m_mean,temperature_2m_max,temperature_2m_min,precipitation_sum,relative_humidity_2m_mean,wind_speed_10m_mean"
HDR = {}
if os.environ.get("FROST_ID"): HDR["Authorization"] = "Basic " + base64.b64encode((os.environ["FROST_ID"] + ":").encode()).decode()
def get(u, hdr={}, n=6):
    for k in range(n):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=hdr), timeout=180))
        except Exception as e: print("retry", u[:80], e, file=sys.stderr); time.sleep(20 + 20 * k)
    raise RuntimeError(u)
os.makedirs("frost_sno", exist_ok=True)
for s in get("https://frost.met.no/sources/v0.jsonld?ids=" + ",".join(ST), HDR)["data"]:
    lon, lat = s["geometry"]["coordinates"]; fn = f"frost_sno/{s['id']}.json"
    if os.path.exists(fn): continue
    sd = {}
    for res in ["P1D", "PT1H"]:
        q = urllib.parse.urlencode({"sources": s["id"], "referencetime": f"{S}/{E}", "elements": "surface_snow_thickness", "timeresolutions": res})
        try: d = get("https://frost.met.no/observations/v0.jsonld?" + q, HDR, 1)["data"]
        except Exception: continue
        for r in d:   # døgnverdi, eller timeverdien kl. 06 UTC
            t = r["referenceTime"]; v = r["observations"][0]["value"]
            if (res == "P1D" or t[11:16] == "06:00") and v is not None and v >= 0: sd[t[:10]] = v
        if sd: break
    # målt døgntemperatur og -nedbør (der de finnes), til å skille feil i snømodellen fra feil i pådrivet
    obs = {}
    for el, key in [("mean(air_temperature P1D)", "T"), ("max(air_temperature P1D)", "Tx"), ("min(air_temperature P1D)", "Tn"), ("sum(precipitation_amount P1D)", "P")]:
        q = urllib.parse.urlencode({"sources": s["id"], "referencetime": f"{S}/{E}", "elements": el, "timeresolutions": "P1D"})
        try: d = get("https://frost.met.no/observations/v0.jsonld?" + q, HDR, 1)["data"]
        except Exception: continue
        o = {}
        for r in d:
            x = sorted(r["observations"], key=lambda z: z.get("timeOffset", ""))[0]   # PT0H for temperatur, PT6H for nedbør
            if x["value"] is not None: o[r["referenceTime"][:10]] = x["value"]
        obs[key] = o
    q = f"?latitude={lat}&longitude={lon}&elevation={s['masl']}&daily={DAILY}&wind_speed_unit=ms&timezone=Europe%2FOslo&start_date={S}&end_date={E}"
    old = json.load(open(fn + ".old")) if os.path.exists(fn + ".old") else {}
    out = {"id": s["id"], "name": s["name"], "masl": s["masl"], "sd": sd, "obs": obs,
           "era": old.get("era") or get("https://archive-api.open-meteo.com/v1/archive" + q), "hf": old.get("hf") or get("https://historical-forecast-api.open-meteo.com/v1/forecast" + q)}
    json.dump(out, open(fn, "w")); print(s["id"], s["name"], s["masl"], len(sd), "døgn med snødybde"); time.sleep(5)
