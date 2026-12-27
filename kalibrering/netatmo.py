# Netatmo-stasjoner (utemoduler) nær Almåslia i Stordalen: timesmidler av temperatur siden 1. september.
# Krever tilgangstoken med read_station: NETATMO_TOKEN=... python3 netatmo.py. Data lagres i frost/ (ikke i git).
import json, urllib.request, urllib.parse, os, math, time, calendar
LAT, LON, RKM = 62.3958, 7.1972, 5.0
Y0, M0 = map(int, os.environ.get("S", "2026-09").split("-")[:2]); DIR = os.environ.get("DIR", "frost")
T0, T1 = calendar.timegm((Y0,M0,1,0,0,0)), calendar.timegm((2026,12,28,0,0,0))
HDR = {"Authorization": "Bearer " + os.environ.get("NETATMO_TOKEN", "x")}
def get(path, **q):
    u = "https://api.netatmo.com/api/" + path + "?" + urllib.parse.urlencode(q)
    for k in range(4):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=HDR), timeout=120))["body"]
        except Exception as e: print("retry", path, e); time.sleep(5)
    raise RuntimeError(path)
os.makedirs(DIR, exist_ok=True)
pub = get("getpublicdata", lat_ne=LAT+0.06, lon_ne=LON+0.12, lat_sw=LAT-0.06, lon_sw=LON-0.12, required_data="temperature", filter="false")
n = 0
for s in pub:
    lon, lat = s["place"]["location"]; d = math.hypot((lat-LAT)*111.2, (lon-LON)*51.6)
    if d > RKM: continue
    mod = [m for m, v in s["measures"].items() if "temperature" in v.get("type", [])]
    if not mod: continue
    obs = {}; t = T0
    while t < T1:
        # timesmiddel; tidsstempelet er midt i timen, så verdien legges på timen som slutter (som Open-Meteo)
        b = get("getmeasure", device_id=s["_id"], module_id=mod[0], scale="1hour", type="temperature", date_begin=t, date_end=T1, optimize="false", real_time="false")
        if not b: break
        ks = sorted(int(k) for k in b)
        for k in ks:
            v = b[str(k)][0]
            if v is not None: obs[time.strftime("%Y-%m-%dT%H:00", time.gmtime(k + 1800))] = v
        if ks[-1] <= t: break
        t = ks[-1] + 1; time.sleep(0.5)
    n += 1
    json.dump({"id": f"NA{n}", "name": f"Netatmo {s['place'].get('city') or ''} {d:.1f} km", "lat": round(lat, 4), "lon": round(lon, 4), "masl": s["place"].get("altitude"), "km": round(d, 1), "obs": obs}, open(f"{DIR}/NA{n}.json", "w"))
    print(f"NA{n}", round(d, 1), "km", s["place"].get("altitude"), "moh", len(obs), "timer", min(obs) if obs else "")
# Felles serie for Almåslia (389,2 moh): median av stasjonene innen 2 km, høydejustert med 0,65 °C/100 m, minst 4 stasjoner.
import glob, statistics, shutil
ss = [x for x in (json.load(open(f)) for f in glob.glob(f"{DIR}/NA*.json")) if x["km"] <= 2 and x["masl"]]
ts = sorted({t for x in ss for t in x["obs"]}); obs = {}
for t in ts:
    v = [x["obs"][t] + 0.0065 * (x["masl"] - 389.2) for x in ss if t in x["obs"]]
    if len(v) >= 4: obs[t] = round(statistics.median(v), 2)
json.dump({"id": "ALM", "name": f"ALMÅSLIA (Netatmo, {len(ss)} st.)", "masl": 389.2, "obs": obs}, open(f"{DIR}/ALM.json", "w"))
for k in ["hf", "prev", "prev2"]: shutil.copy(f"{DIR}/almaslia_{k}.json", f"{DIR}/ALM_{k}.json")
print("ALM", len(ss), "stasjoner", len(obs), "timer")
