"""Step 4. Writes data/evidence.json, shown on the Evidence page.

Does the model put water where floods were reported?

Compares modelled depth around the reported localities with depth around random built-up points at least
500 m from any of them. AUC is the chance that a reported place is modelled deeper than a random one
(0.5 = no skill, 1 = perfect). Ground height alone is scored the same way as a baseline.
"""
import json, sys
from pathlib import Path
import numpy as np

DATA = Path(__file__).parents[2] / "data"
g = json.loads((DATA / "grid.json").read_text()); NX, NY, DX = g["nx"], g["ny"], g["dx"]
raw = (DATA / "terrain.bin").read_bytes(); n = NX * NY
z, cn, cover, chan, rough = np.frombuffer(raw, "<f4", 5 * n).reshape(5, NY, NX)
flags = np.frombuffer(raw, "u1", n, 24 * n).reshape(NY, NX)
ground = (flags & 1 == 0) & (chan == 0)
yy, xx = np.mgrid[:NY, :NX]

def near(r, c, radius=250): return (np.hypot(yy - r, xx - c) * DX <= radius) & ground
def depth(d, r, c): return np.percentile(d[near(r, c)], 90, method="lower")
def auc(pos, neg): return np.mean([(p > neg).mean() + .5 * (p == neg).mean() for p in pos])

def main(files):
    loc = json.loads((DATA / "localities.json").read_text())["localities"]
    pos = [(int((g["north"] - l["lat"]) / (g["north"] - g["south"]) * NY), int((l["lon"] - g["west"]) / (g["east"] - g["west"]) * NX)) for l in loc]
    rng = np.random.default_rng(7)
    far = np.min([np.hypot(yy - r, xx - c) * DX for r, c in pos], axis=0)
    r0, r1 = min(p[0] for p in pos) - 16, max(p[0] for p in pos) + 16
    c0, c1 = min(p[1] for p in pos) - 16, max(p[1] for p in pos) + 16
    ok = np.argwhere((flags & 2 > 0) & ground & (far > 500) & (yy > r0) & (yy < r1) & (xx > c0) & (xx < c1))
    neg = ok[rng.choice(len(ok), 600, replace=False)]
    out = {"reported": len(pos), "control": len(neg)}
    low = lambda r, c: -(np.mean(z[near(r, c)]))
    out["elevation_auc"] = round(auc([low(*p) for p in pos], np.array([low(*q) for q in neg])), 3)
    for f in files:
        d = np.fromfile(f, "<f4").reshape(NY, NX)
        a, b = np.array([depth(d, *p) for p in pos]), np.array([depth(d, *q) for q in neg])
        boot = [auc(rng.choice(a, len(a)), rng.choice(b, len(b))) for _ in range(500)]
        out[Path(f).stem] = dict(auc=round(auc(a, b), 3), ci=[round(v, 2) for v in np.percentile(boot, [5, 95])],
            reported_over_15cm=int((a >= .15).sum()), control_over_15cm_pct=round(float((b >= .15).mean() * 100)),
            median_reported_cm=round(float(np.median(a) * 100)), median_control_cm=round(float(np.median(b) * 100)))
        out[Path(f).stem]["places"] = {l["id"]: round(float(v) * 100) for l, v in zip(loc, a)}
    return out

if __name__ == "__main__":
    jul2019, jul2024 = sys.argv[1:]
    result = main([jul2019, jul2024])
    v = {k: result[k] for k in ("reported", "control", "elevation_auc")}
    v |= {"jul2019": result[Path(jul2019).stem], "jul2024": result[Path(jul2024).stem]}
    ai = json.loads((Path(__file__).parents[1] / "model" / "metrics.json").read_text())
    (DATA / "evidence.json").write_text(json.dumps({"validation": v, "ai": ai}, indent=1))
    print(json.dumps(v, indent=1))
