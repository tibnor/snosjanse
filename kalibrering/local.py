# Stedsavhengig rest-korreksjon: snitt av (referanse − (prognose + tabellkorr)) siste N døgn, brukt på de neste 7 døgnene.
import json, statistics as st, glob
from datetime import date, timedelta, datetime
import table as TB
pts = {d['name']: d for d in (json.load(open(f)) for f in glob.glob('data/*.json'))}
day0 = date(2018,9,1)
T = {tuple([k.split('|')[0], k.split('|')[1]=='1']): v for k, v in json.load(open('table_s.json')).items()}
T = {(m, s): v for (m, s), v in T.items()}
def corr(m, L, snow, f): return TB.corr(T, m, L, snow, f)
VARS = {'temperature_2m_previous_day1':1.5,'temperature_2m_previous_day3':3.5,'temperature_2m_previous_day5':5.5}
N, SHR, CAP = 21, 0.8, 3.0
out = {}
for name, p in pts.items():
    hf = p['hf']; hpos = {t:i for i,t in enumerate(hf['time'])}
    tm = {(day0+timedelta(i)).isoformat(): (v, p['swe'][i-1]) for i,v in enumerate(p['tm'])}
    for m in ['ecmwf_ifs025','gfs_global','gem_global']:
        pr = json.load(open(f'prev/{name}_{m}.json'))['hourly']; ppos = {t:i for i,t in enumerate(pr['time'])}
        # døgnserier (seNorge-døgn) for prognose, hf
        rec = []
        for d in sorted(tm):
            if not ('2025-10-20' <= d <= '2026-12-04') or tm[d][0] is None: continue
            dd = date.fromisoformat(d); s = ppos.get((dd-timedelta(1)).isoformat()+'T07:00'); sh = hpos.get((dd-timedelta(1)).isoformat()+'T08:00')
            if s is None or sh is None: continue
            h = st.mean(hf['temperature_2m'][sh:sh+24])
            snow = (tm[d][1] or 0) > 5
            r = {'d': d, 'sen': tm[d][0], 'hf': h, 'snow': snow}
            for v, L in VARS.items():
                vals = [x for x in pr[v][s:s+24] if x is not None]
                if len(vals) < 20: break
                f = st.mean(vals); r[L] = (f, f + corr(m, L, snow, f))
            else: rec.append(r)
        for k in range(N, len(rec)):
            past = rec[k-N:k]
            # rest mot hf, beregnet på 1,5-døgnsprognosene (de har kjent fasit før prognosestart; forenklet)
            res = SHR * st.mean(x['hf'] - x[1.5][1] for x in past); res = max(-CAP, min(CAP, res))
            x = rec[k]
            for L in VARS.values():
                f, fc = x[L]
                for ref in ['sen', 'hf']:
                    o = out.setdefault((m, L, ref), [[],[],[]])
                    o[0].append(f - x[ref]); o[1].append(fc - x[ref]); o[2].append(fc + res - x[ref])
                if name == 'almaslia':
                    o = out.setdefault((m, L, 'alm'), [[],[],[]]); o[0].append(f - x['hf']); o[1].append(fc - x['hf']); o[2].append(fc + res - x['hf'])
for (m, L, ref), (a, b, c) in sorted(out.items()):
    print(f"{m:13s} L={L} mot {ref:3s}: bias rå {st.mean(a):+.2f} tabell {st.mean(b):+.2f} lokal {st.mean(c):+.2f} | MAE {st.mean(map(abs,a)):.2f} {st.mean(map(abs,b)):.2f} {st.mean(map(abs,c)):.2f}")
