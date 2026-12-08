"""Step 1. Download every raw input into pipeline/raw/. Needs internet; run once.

Sources: Copernicus DEM GLO-30 (AWS), ESA WorldCover 2021 (AWS), OpenStreetMap (Overpass),
and the drain map on page 11 of the Joint Committee report in NGT O.A. 625/2024.
"""
import json, time, urllib.parse, urllib.request
from pathlib import Path
import fitz, numpy as np, rasterio
from rasterio.merge import merge
from rasterio.windows import from_bounds

RAW = Path(__file__).parent / "raw"
BBOX = (79.84, 23.08, 80.04, 23.26)  # west, south, east, north
DEM = "/vsicurl/https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N23_00_E0{0}_00_DEM/Copernicus_DSM_COG_10_N23_00_E0{0}_00_DEM.tif"
WC = "/vsicurl/https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N21E078_Map.tif"
REPORT = "https://www.greentribunal.gov.in/sites/default/files/news_updates/" + urllib.parse.quote(
    "REPORT OF JOINT COMMITTEE IN OA NO. 625 of 2024 NEWS ITEM TITLED JABALPUR NALO KE PAKKA KARNE MEI PAUNE CHAR SAU CRORE KAHRCH AUR WORK AB BHI ADHURA.pdf")
B = "(23.08,79.84,23.26,80.04)"
QUERIES = {
    "water": f'(way["waterway"]{B};way["natural"="water"]{B};relation["natural"="water"]{B};);out geom;',
    "roads": f'(way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential)$"]{B};way["railway"="rail"]{B};);out geom;',
    "poi": f'(nwr["amenity"~"^(hospital|fire_station|police|shelter|community_centre)$"]{B};nwr["place"]{B};);out center tags;',
}

def get(url, data=None, tries=5):
    for k in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers={"User-Agent": "monsoon-shield-pipeline"})
            return urllib.request.urlopen(req, timeout=200).read()
        except Exception:
            if k == tries - 1: raise
            time.sleep(15)

def main():
    RAW.mkdir(exist_ok=True)
    tiles = [rasterio.open(DEM.format(e)) for e in ("79", "80")]
    np.save(RAW / "dem.npy", merge(tiles, bounds=BBOX)[0][0])
    with rasterio.open(WC) as d:
        np.save(RAW / "wc.npy", d.read(1, window=from_bounds(*BBOX, d.transform)))
    for name, q in QUERIES.items():
        body = urllib.parse.urlencode({"data": "[out:json][timeout:150];" + q}).encode()
        raw = get("https://overpass-api.de/api/interpreter", body)
        json.loads(raw)
        (RAW / f"{name}.json").write_bytes(raw)
    doc = fitz.open(stream=get(REPORT), filetype="pdf")
    images = [doc.extract_image(i[0]) for i in doc[10].get_images(full=True)]
    (RAW / "drain_map.jpeg").write_bytes(max(images, key=lambda i: i["width"])["image"])

if __name__ == "__main__":
    main()
