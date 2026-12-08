"""Step 2. Turn raw inputs into the files the app uses (written to /data).

terrain.bin   little-endian float32 layers, row 0 = north: elevation m, curve number,
              drain coverage 0-1, channel depth m, Manning n; then int32 nearest-channel index, uint8 class
grid.json     grid geometry       drains/roads/water.geojson  map layers       facilities.json  hospitals
"""
import heapq, json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy.interpolate import RBFInterpolator
from shapely.geometry import LineString
from skimage.graph import route_through_array
from skimage.draw import line as raster_line, polygon as raster_poly
from skimage.morphology import skeletonize

RAW = Path(__file__).parent / "raw"
OUT = Path(__file__).parents[2] / "data"
W0, S0, E0, N0 = 79.84, 23.08, 80.04, 23.26           # raw extent
W, S, E, N = 79.855, 23.095, 80.015, 23.24            # model extent
LAT0, LON0 = 23.17, 79.93
KX, KY = 111320 * np.cos(np.radians(LAT0)), 110574.0
DX = 60.0
NX, NY = int((E - W) * KX / DX), int((N - S) * KY / DX)
# Curve numbers for hydrologic soil group D (black cotton soil), average wetness; USDA TR-55 table 2-2
CN = {10: 80, 20: 80, 30: 84, 40: 88, 50: 93, 60: 91, 80: 100, 90: 100}
CORE = (79.880, 23.128, 79.990, 23.225)               # where the official drawing aligns well

# Official drain map pixel -> metres east/north of (LAT0, LON0). Lakes, river and road crossings.
CONTROL = [((494,496),(-1105,380)),((957,277),(5592,3238)),((431,622),(-2043,-1541)),((366,624),(-3024,-1460)),
 ((701,225),(2150,4175)),((1215,590),(9192,-390)),((197,985),(-5700,-6600)),((222,240),(-4040,3300)),
 ((240,130),(-3700,6200)),((750,935),(3000,-6000)),((790,870),(3160,-5000)),((535,935),(-500,-6140)),
 ((425,548),(-2100,-440)),((616,430),(800,1290))]
OSM_CHANNELS = {262093490:"Omti",262095355:"Omti",925094510:"Omti",921927855:"Omti",260968660:"Omti",262095354:"Omti",
 925094509:"Omti",921927856:"Omti",260968666:"Omti",260968668:"Omti",260968670:"Omti",921918411:"Omti",921918412:"Omti",
 437117918:"Moti",638684901:"Moti",638684902:"Moti",220958763:"Khandari",220958764:"Khandari",
 199876709:"Gaur",49834623:"Narmada",262093491:"Pariyat",219680351:"Pariyat"}

def load(n): return json.loads((RAW / f"{n}.json").read_text())["elements"]
def cell(lon, lat): return int((N - lat) / (N - S) * NY), int((lon - W) / (E - W) * NX)
def inside(c): return 0 <= c[0] < NY and 0 <= c[1] < NX

def trace(mask, minlen):
    """Skeletonise a colour mask and walk it into polylines."""
    sk = skeletonize(ndi.binary_closing(mask, iterations=2))
    pts = {tuple(p) for p in np.argwhere(sk)}
    nb = lambda p: [(p[0]+a, p[1]+b) for a in (-1,0,1) for b in (-1,0,1) if (a or b) and (p[0]+a, p[1]+b) in pts]
    ends = sorted(p for p in pts if len(nb(p)) == 1)
    for s in ends + sorted(pts):
        if s not in pts: continue
        path = [s]; pts.discard(s)
        while (q := nb(path[-1])):
            path.append(q[0]); pts.discard(q[0])
        if len(path) >= minlen: yield np.array(path, float)[:, ::-1]

def name_main(c):
    """Name a digitised main drain from where it lies on the official zone map."""
    lon, lat = np.mean([p[0] for p in c]), np.mean([p[1] for p in c])
    if lat < 23.16: return "Shah" if lon < 79.923 else "Khandari"
    if lon > 79.932 or (lat > 23.226 and lon > 79.905): return "Urdana"
    return "Moti"

def drains():
    img = np.asarray(Image.open(RAW / "drain_map.jpeg").convert("RGB")).astype(int)
    r, g, b = img[..., 0], img[..., 1], img[..., 2]
    legend = np.zeros(r.shape, bool); legend[975:, 1260:] = True
    warp = RBFInterpolator(np.array([c[0] for c in CONTROL], float), np.array([c[1] for c in CONTROL], float),
                           kernel="thin_plate_spline", smoothing=2000, degree=1)
    masks = {"main": (b > 130) & (r < 80) & (g < 80) & (b - g > 80),
             "secondary": ((b > 170) & (r < 110) & (g > 110) & (g < 205)) | ((g > 180) & (r < 110) & (b < 110))}
    out = []
    for e in load("water"):
        if e["id"] in OSM_CHANNELS:
            c = [(p["lon"], p["lat"]) for p in e["geometry"]]
            out.append(dict(kind="main", name=OSM_CHANNELS[e["id"]], source="OpenStreetMap", coords=c))
    for kind, m in masks.items():
        for p in trace(m & ~legend, 8 if kind == "main" else 10):
            ls = LineString(warp(p)).simplify(12)
            if ls.length < 110: continue
            c = [(LON0 + x / KX, LAT0 + y / KY) for x, y in ls.coords]
            mid = c[len(c) // 2]
            if kind == "secondary" and not (CORE[0] < mid[0] < CORE[2] and CORE[1] < mid[1] < CORE[3]): continue
            if kind == "main" and mid[0] < 79.9 and mid[1] > 23.165: continue     # Omti: OSM line is better
            if kind == "main" and 79.9 < mid[0] < 79.95 and 23.155 < mid[1] < 23.18: continue
            out.append(dict(kind=kind, name=name_main(c) if kind == "main" else None, source="JMC drain map, NGT O.A. 625/2024", coords=c))
    return out

def rasterise(lines):
    m = np.zeros((NY, NX), bool)
    for c in lines:
        q = [cell(*p) for p in c]
        for a, b_ in zip(q, q[1:]):
            rr, cc = raster_line(*a, *b_); k = (rr >= 0) & (rr < NY) & (cc >= 0) & (cc < NX); m[rr[k], cc[k]] = True
    return m

def snap_to_valley(c, z):
    """Outside the surveyed core the old drawing is off by a few hundred metres: follow the valley floor instead."""
    q = [k for k in (cell(*p) for p in c) if inside(k)]
    if len(q) < 2: return c
    corridor = ndi.distance_transform_edt(~rasterise([c])) * DX
    above = z - ndi.minimum_filter(z, 13)
    cost = np.where(corridor < 600, 1 + 12 * np.clip(above, 0, 3), 1e6)
    lo = lambda k: min(((a, b) for a in range(max(k[0]-5, 0), min(k[0]+6, NY)) for b in range(max(k[1]-5, 0), min(k[1]+6, NX)) if corridor[a, b] < 400), key=lambda t: z[t])
    path, _ = route_through_array(cost, lo(q[0]), lo(q[-1]), fully_connected=True, geometric=True)
    if len(path) < 2: return c
    ls = LineString([(W + (j + .5) / NX * (E - W), N - (i + .5) / NY * (N - S)) for i, j in path]).simplify(.0003)
    return list(ls.coords)

def priority_flood(z):
    """Barnes et al. (2014): lowest surface with no closed pits."""
    f = np.full_like(z, np.inf); seen = np.zeros(z.shape, bool); h = []
    for i in range(NY):
        for j in range(NX):
            if i in (0, NY-1) or j in (0, NX-1): f[i, j] = z[i, j]; seen[i, j] = True; heapq.heappush(h, (z[i, j], i, j))
    while h:
        v, i, j = heapq.heappop(h)
        for a, b_ in ((1,0),(-1,0),(0,1),(0,-1)):
            y, x = i+a, j+b_
            if 0 <= y < NY and 0 <= x < NX and not seen[y, x]:
                seen[y, x] = True; f[y, x] = max(z[y, x], v); heapq.heappush(h, (f[y, x], y, x))
    return f

def regrid(a, fn):
    """Aggregate a raw raster onto the 60 m model grid."""
    h, w = a.shape; out = np.zeros((NY, NX))
    ys = (N0 - (N - np.arange(NY + 1) / NY * (N - S))) / (N0 - S0) * h
    xs = ((W + np.arange(NX + 1) / NX * (E - W)) - W0) / (E0 - W0) * w
    for i in range(NY):
        for j in range(NX):
            out[i, j] = fn(a[int(ys[i]):max(int(ys[i+1]), int(ys[i])+1), int(xs[j]):max(int(xs[j+1]), int(xs[j])+1)])
    return out

def geojson(features): return json.dumps({"type": "FeatureCollection", "features": features}, separators=(",", ":"), ensure_ascii=False)
def feature(coords, props, kind="LineString"):
    c = [[round(x, 5), round(y, 5)] for x, y in coords]
    return {"type": "Feature", "properties": props, "geometry": {"type": kind, "coordinates": [c] if kind == "Polygon" else c}}

def main():
    OUT.mkdir(exist_ok=True)
    dr = drains()
    dem, wc = np.load(RAW / "dem.npy"), np.load(RAW / "wc.npy")
    # The satellite surface includes roofs, so take a low percentile to get nearer to street level.
    z = regrid(dem, lambda b: np.percentile(b, 25))
    built = regrid(wc, lambda b: np.mean(b == 50))
    cn = regrid(wc, lambda b: np.mean([CN.get(int(v), 88) for v in b.ravel()]))
    z = np.where(built > .5, ndi.median_filter(z, 3), z)
    for d in dr:
        if d["kind"] == "main" and d["name"] in ("Moti", "Urdana") and d["source"] != "OpenStreetMap" and np.mean([p[1] for p in d["coords"]]) > 23.2:
            d["coords"] = snap_to_valley(d["coords"], z)

    lakes = np.zeros((NY, NX), bool); water_f = []
    for e in load("water"):
        if e["tags"].get("natural") == "water" and "geometry" in e:
            c = [(p["lon"], p["lat"]) for p in e["geometry"]]
            rr, cc = raster_poly(*zip(*[cell(*p) for p in c]), (NY, NX)); lakes[rr, cc] = True
            water_f.append(feature(c, {"name": e["tags"].get("name")}, "Polygon"))
        elif e["tags"].get("natural") == "water":
            for m in e.get("members", []):
                if m.get("geometry") and m["geometry"][0] == m["geometry"][-1]:
                    water_f.append(feature([(p["lon"], p["lat"]) for p in m["geometry"]], {"name": e["tags"].get("name")}, "Polygon"))
    lakes |= regrid(wc, lambda b: np.mean(b == 80)) > .5

    main_m = rasterise([d["coords"] for d in dr if d["kind"] == "main"])
    sec_m = rasterise([d["coords"] for d in dr if d["kind"] == "secondary"])
    # Channels are narrower than a cell; this depth gives a 60 m cell about the same conveyance as the design section.
    big = rasterise([d["coords"] for d in dr if d["name"] in ("Omti", "Urdana")])
    rivers = rasterise([d["coords"] for d in dr if d["name"] in ("Narmada", "Gaur", "Pariyat")])
    chan = np.where(main_m, np.where(rivers, 3.0, np.where(big, 1.0, .8)), 0.0)

    # Take channel beds from the lowest ground nearby, then cap false pits left by satellite noise at 0.6 m.
    z = np.where(main_m, ndi.minimum_filter(z, 3), z)
    filled = priority_flood(z)
    z = np.where(main_m | lakes, filled, np.maximum(z, filled - .6))

    d_main, near = ndi.distance_transform_edt(~main_m, return_indices=True)
    d_any = ndi.distance_transform_edt(~(main_m | sec_m)) * DX
    cover = np.where(built > .2, np.exp(-d_any / 250), 0) * np.where(lakes, 0, 1)
    nearest = np.where(d_main * DX < 4000, near[0] * NX + near[1], -1)
    n = np.where(main_m, .025, np.where(built > .5, .05, .06))
    klass = (lakes | rivers).astype("u1") + 2 * (built > .5).astype("u1") + 4 * rivers.astype("u1")
    with open(OUT / "terrain.bin", "wb") as f:
        for a in (z, cn, cover, chan, n): f.write(a.astype("<f4").tobytes())
        f.write(nearest.astype("<i4").tobytes()); f.write(klass.tobytes())
    (OUT / "grid.json").write_text(json.dumps(dict(nx=NX, ny=NY, dx=DX, west=W, south=S, east=E, north=N)))

    (OUT / "drains.geojson").write_text(geojson([feature(d["coords"], {k: d[k] for k in ("kind", "name", "source")}) for d in dr]))
    (OUT / "water.geojson").write_text(geojson(water_f))
    roads = []
    for e in load("roads"):
        t = e["tags"]; c = [(p["lon"], p["lat"]) for p in e["geometry"]]
        kind = "rail" if t.get("railway") else t["highway"]
        ls = LineString(c).simplify(.00005)
        roads.append(feature(ls.coords, {"k": {"trunk": 1, "motorway": 1, "primary": 1, "secondary": 2, "tertiary": 2, "rail": 0}.get(kind, 3)}))
    (OUT / "roads.geojson").write_text(geojson(roads))
    fac = []
    for e in load("poi"):
        t = e["tags"]; c = e.get("center", e)
        if t.get("amenity") == "hospital" and t.get("name"):
            fac.append(dict(name=t["name"], lat=round(c["lat"], 5), lon=round(c["lon"], 5), emergency=t.get("emergency") == "yes", phone=t.get("phone") or t.get("contact:phone")))
    (OUT / "facilities.json").write_text(json.dumps(sorted(fac, key=lambda f: f["name"]), ensure_ascii=False, indent=1))
    km = lambda k: round(sum(LineString([((x-LON0)*KX, (y-LAT0)*KY) for x, y in d["coords"]]).length for d in dr if d["kind"] == k) / 1000, 1)
    print(f"grid {NX}x{NY}, main {km('main')} km, secondary {km('secondary')} km, built {built.mean():.0%}, pits>10cm {(filled - z > .1).mean():.1%}, {len(roads)} roads, {len(fac)} hospitals")

if __name__ == "__main__":
    main()
