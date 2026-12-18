"""Independent check of the app's phasing (app/src/lib/opdesign.ts `phasing`) with the ruptures change-point library.

Rebuilds the front-wide daily series in Python from the exported points (posture shares of every division drawn; median
km/day of the divisions moving), scales each column by its day-to-day noise, and asks ruptures for the best split:
Dynp (exact, k = 1..5 with the same BIC penalty as the app) and Pelt (exact, no cap on k).
Usage, from the repo root: python analysis/check_phasing.py   (needs: pip install ruptures numpy)
"""
import json
import math
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path

import numpy as np
import ruptures as rpt

DATA = Path(__file__).resolve().parent.parent / "app" / "src" / "data"
POSTURES = ["Attack", "Move", "Defend", "Reserve"]
R, RAD = 6371.0088, math.pi / 180
# The app's result (Metrics tab, Phasing), to compare against: first day of each phase after the first.
APP = {"typhoon": ["1941-10-01", "1941-10-08"], "smolensk": ["1941-07-21", "1941-07-28", "1941-08-05", "1941-08-09"]}
WINDOWS = {"typhoon": ("1941-09-28", "1941-10-13"), "smolensk": ("1941-07-10", "1941-09-10")}


def km(a, b):
    """Ground km between two lon/lat points, the same flat approximation as the app's `step`."""
    x = (b[0] - a[0]) * RAD * R * math.cos((a[1] + b[1]) / 2 * RAD)
    return math.hypot(x, (b[1] - a[1]) * RAD * R)


def series(region):
    start, end = WINDOWS[region]
    feats = json.loads((DATA / f"{region}_points.json").read_text(encoding="utf-8"))["features"]
    pos = defaultdict(lambda: defaultdict(list))  # division -> day -> [(lon, lat, weight)]
    tally = defaultdict(lambda: defaultdict(int))
    for f in feats:
        p, d = f["properties"], f["properties"]["Date"][:10]
        if p.get("Posture"):
            tally[d][p["Posture"]] += 1
        if p.get("DV_ClusterID") is None or f["geometry"]["type"] != "Point":
            continue
        key = f"{p['Nation']}|{p.get('Branch') or p['Branch_Type']}|{p['Num_Name']}"
        pos[key][d].append((*f["geometry"]["coordinates"], float(p.get("Frac_Unit") or 1)))
    legs = defaultdict(list)
    for days in pos.values():
        ds = sorted(days)
        at = {d: (sum(x * w for x, _, w in v) / sum(w for *_, w in v), sum(y * w for _, y, w in v) / sum(w for *_, w in v)) for d, v in days.items()}
        for a, b in zip(ds, ds[1:]):
            gap = (date.fromisoformat(b) - date.fromisoformat(a)).days
            for n in range(gap):
                legs[(date.fromisoformat(a) + timedelta(n)).isoformat()].append(km(at[a], at[b]) / gap)
    rows, d = [], date.fromisoformat(start)
    while d.isoformat() < end:
        k, t = d.isoformat(), tally[d.isoformat()]
        n = sum(t.values())
        if len(legs[k]) >= 10 and n:
            rows.append((k, [t[x] / n for x in POSTURES] + [float(np.median(legs[k]))]))
        d += timedelta(1)
    return [r[0] for r in rows], np.array([r[1] for r in rows])


def scaled(x):
    out = []
    for col in x.T:
        noise = np.median(np.abs(np.diff(col))) / (0.6745 * math.sqrt(2))
        out.append(col / (noise if noise > 0 else ((col.max() - col.min()) * 1e-3 or 1)))
    return np.array(out).T


for region in WINDOWS:
    dates, x = series(region)
    z, n = scaled(x), len(x)
    shortest, pen = (3 if n > 20 else 2), (x.shape[1] + 1) * math.log(n)
    dynp = rpt.Dynp(model="l2", min_size=shortest, jump=1).fit(z)
    best = min((dynp.cost.sum_of_costs(b := dynp.predict(n_bkps=k - 1)) + k * pen, b) for k in range(1, 6) if k * shortest <= n)[1]
    pelt = rpt.Pelt(model="l2", min_size=shortest, jump=1).fit(z).predict(pen=pen)
    starts = lambda b: [dates[i] for i in b[:-1]]
    ok = starts(best) == APP[region]
    print(f"{region}: {n} days")
    print(f"  ruptures Dynp, up to 5 phases: {starts(best)}  {'same as the app' if ok else 'DIFFERS from the app ' + str(APP[region])}")
    print(f"  ruptures Pelt, no cap:         {starts(pelt)}  ({len(pelt)} phases)")
