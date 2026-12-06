import json, urllib.request, statistics as st, glob, os, time
from datetime import date, timedelta
pts = {d['name']: d for d in (json.load(open(f)) for f in glob.glob('data/*.json'))}
day0 = date(2018,9,1); os.makedirs('prev', exist_ok=True)
MODELS = ['ecmwf_ifs025','gfs_global','gem_global']
VARS = 'temperature_2m,temperature_2m_previous_day1,temperature_2m_previous_day3,temperature_2m_previous_day5'
def get(u):
    for k in range(5):
        try: return json.load(urllib.request.urlopen(u, timeout=180))
        except Exception as e: err = e; time.sleep(4)
    raise err
agg = {}
for name, p in pts.items():
    tm = {(day0+timedelta(i)).isoformat(): (v, p['swe'][i]) for i, v in enumerate(p['tm'])}
    for m in MODELS:
        fn = f'prev/{name}_{m}.json'
        if not os.path.exists(fn):
            u = f"https://previous-runs-api.open-meteo.com/v1/forecast?latitude={p['lat']}&longitude={p['lon']}&elevation={p['alt']}&models={m}&hourly={VARS}&start_date=2025-10-15&end_date=2026-12-04&timezone=UTC"
            try: json.dump(get(u), open(fn,'w'))
            except Exception as e: print('feil', name, m, e); continue
        h = json.load(open(fn)).get('hourly')
        if not h: continue
        t = h['time']; pos = {x: i for i, x in enumerate(t)}
        for var in VARS.split(','):
            T = h[var]
            for d, (v, swe) in tm.items():
                if v is None or not ('2025-10-15' < d <= '2026-12-04'): continue
                dd = date.fromisoformat(d); s = pos.get((dd-timedelta(1)).isoformat()+'T07:00')
                if s is None: continue
                vals = [T[i] for i in range(s, s+24) if i < len(T) and T[i] is not None]
                if len(vals) < 20: continue
                cls = 'smelt' if (v > 0.5 and swe and swe > 5) else ('mild' if v > 0.5 else 'kald')
                agg.setdefault((m, var, cls), []).append(st.mean(vals) - v)
                agg.setdefault((m, var, cls, name), []).append(st.mean(vals) - v)
json.dump({'|'.join(k): v for k, v in agg.items()}, open('prev_agg.json','w'))
for m in MODELS:
    for var in VARS.split(','):
        r = [f"{c}: {st.mean(agg[(m,var,c)]):+.2f} (n={len(agg[(m,var,c)])})" for c in ['smelt','mild','kald'] if (m,var,c) in agg]
        print(f"{m:13s} {var.replace('temperature_2m','T'):18s}", '  '.join(r))
