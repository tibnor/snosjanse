import json, urllib.request, os, sys, time
from pyproj import Transformer
tr = Transformer.from_crs(4326, 25833, always_xy=True)
PTS = [
 ("bogneset",62.4555,6.2506),("almaslia",62.3958,7.1972),
 ("sunndal",62.67,8.57),("stranda",62.31,6.95),("tafjord",62.23,7.42),
 ("geilo",60.53,8.20),("tryvann",59.985,10.67),("lillehammer",61.12,10.47),
 ("byasen",63.41,10.33),("tromso",69.65,18.93),("floyen",60.395,5.345),
 ("voss",60.63,6.42),("roros",62.57,11.38),("hemsedal",60.86,8.55),
 ("orsta",62.20,6.13),("kristiansund",63.11,7.73),("dombas",62.07,9.12),("trysil",61.31,12.26),
]
S, E = "2018-09-01", "2026-12-05"
os.makedirs("data", exist_ok=True)
def get(u):
    for k in range(4):
        try:
            return json.load(urllib.request.urlopen(u, timeout=180))
        except Exception as e:
            print("retry", u[:90], e, file=sys.stderr); time.sleep(3)
    raise RuntimeError(u)
for name, lat, lon in PTS:
    fn = f"data/{name}.json"
    if os.path.exists(fn): continue
    x0, y0 = tr.transform(lon, lat)
    out = {"name": name, "lat": lat, "lon": lon}
    x = y = None
    for dx, dy in [(0,0),(1000,0),(-1000,0),(0,1000),(0,-1000),(1000,1000),(-1000,-1000),(1000,-1000),(-1000,1000),(2000,0),(0,2000),(-2000,0),(0,-2000)]:
        try:
            jj = json.load(urllib.request.urlopen(f"https://gts.nve.no/api/GridTimeSeries/{round(x0+dx)}/{round(y0+dy)}/2024-01-01/2024-01-02/tm.json", timeout=60))
            if "Data" in jj: x, y = round(x0+dx), round(y0+dy); break
        except Exception: pass
    if x is None: print("no cell", name); continue
    for th in ["tm", "rr", "sd", "swe", "qsw"]:
        j = get(f"https://gts.nve.no/api/GridTimeSeries/{x}/{y}/{S}/{E}/{th}.json")
        out[th] = [None if v == 65535 else v for v in j["Data"]]
        out["alt"] = j["Altitude"]; out["start"] = j["StartDate"]
    vars_ = "temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m"
    q = f"?latitude={lat}&longitude={lon}&elevation={out['alt']}&hourly={vars_}&wind_speed_unit=ms&timezone=Europe%2FOslo"
    h = get(f"https://archive-api.open-meteo.com/v1/archive{q}&start_date={S}&end_date=2026-11-30")["hourly"]
    out["era5"] = h
    try:
        h2 = get(f"https://historical-forecast-api.open-meteo.com/v1/forecast{q}&start_date=2022-09-01&end_date=2026-12-04")["hourly"]
        out["hf"] = h2
    except Exception as e: print("hf fail", name, e)
    json.dump(out, open(fn, "w"))
    print(name, out["alt"], len(out["sd"]), len(h["time"]))
