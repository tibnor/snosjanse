import json, statistics as st, glob
from datetime import date, timedelta
pts = {d['name']: d for d in (json.load(open(f)) for f in glob.glob('data/*.json'))}
day0 = date(2018,9,1)
CENT = [-5, -3, -1.25, 0.25, 2, 4.5, 8]
EDGES = [-99,-4,-2,-0.5,1,3,6,99]
LEADS = {'temperature_2m':0.5,'temperature_2m_previous_day1':1.5,'temperature_2m_previous_day3':3.5,'temperature_2m_previous_day5':5.5}
CAP = 2.5; MINN = 25
# samples: (model, lead, snow, f, truth, point, smeltflag)
S = []
for m in ['ecmwf_ifs025','gfs_global','gem_global']:
  for name, p in pts.items():
    h = json.load(open(f'prev/{name}_{m}.json'))['hourly']; pos = {x:i for i,x in enumerate(h['time'])}
    for var, L in LEADS.items():
      for i, v in enumerate(p['tm']):
        dd = day0+timedelta(i); ds = dd.isoformat()
        if v is None or not ('2025-10-15' < ds <= '2026-12-04'): continue
        s = pos.get((dd-timedelta(1)).isoformat()+'T07:00')
        if s is None: continue
        vals = [x for x in h[var][s:s+24] if x is not None]
        if len(vals) < 20: continue
        snow = (p['swe'][i-1] or 0) > 5
        S.append((m, L, snow, st.mean(vals), v, name, snow and v > 0.5))
def build(samples):
    T = {}
    for m in ['ecmwf_ifs025','gfs_global','gem_global']:
      for snow in [True, False]:
        rows = []
        for L in LEADS.values():
          r = []
          for k in range(7):
            x = [t - f for (mm, LL, sn, f, t, *_ ) in samples if mm == m and LL == L and sn == snow and EDGES[k] <= f < EDGES[k+1]]
            r.append(st.mean(x) if len(x) >= MINN else None)
          # fyll hull med nabo
          for k in range(7):
            if r[k] is None:
              nb = [r[j] for j in (k-1, k+1) if 0 <= j < 7 and r[j] is not None]
              r[k] = nb[0] if nb else 0.0
          rows.append([max(-CAP, min(CAP, v)) for v in r])
        T[(m, snow)] = rows
    return T
def interp(xs, ys, x):
    if x <= xs[0]: return ys[0]
    if x >= xs[-1]: return ys[-1]
    for k in range(len(xs)-1):
        if xs[k] <= x <= xs[k+1]: w = (x-xs[k])/(xs[k+1]-xs[k]); return ys[k]*(1-w)+ys[k+1]*w
def corr(T, m, L, snow, f):
    rows = T[(m, snow)]; Ls = list(LEADS.values())
    per = [interp(CENT, r, f) for r in rows]
    return interp(Ls, per, L)
if __name__ == '__main__':
    names = sorted(pts)
    out = {}
    for n in names:
        Tn = build([s for s in S if s[5] != n])
        for s in S:
            if s[5] != n: continue
            m, L, snow, f, t, _, sm = s
            c = corr(Tn, m, L, snow, f)
            for key in [(m,'alle'), (m,'smelt' if sm else 'x'), (m, 'nær0' if snow and -2 <= f <= 3 else 'x')]:
                o = out.setdefault(key, [[],[],[],[]]); o[0].append(f-t); o[1].append(f+c-t)
    for m in ['ecmwf_ifs025','gfs_global','gem_global']:
        for c in ['alle','smelt','nær0']:
            a, b = out[(m,c)][0], out[(m,c)][1]
            print(f"{m:13s} {c:6s} n={len(a):5d}  bias rå {st.mean(a):+.2f} → korr {st.mean(b):+.2f}   MAE rå {st.mean(map(abs,a)):.2f} → korr {st.mean(map(abs,b)):.2f}")
    Tall = build(S)
    json.dump({f"{m}|{int(sn)}": v for (m, sn), v in Tall.items()}, open('table.json','w'))
    for (m, sn), v in Tall.items(): print(m, 'snø' if sn else 'bart', [[round(x,1) for x in r] for r in v])
