"use client";

import L from "leaflet";
import { useEffect, useRef, useState } from "react";
import { getJson, type City, type Facility, type Level, type Report, type Simulation } from "@/lib/api";
import { depthCanvas, drawDepth, hillshade, LEVEL_COLOUR } from "@/lib/depth";
import { KIND, type Lang } from "@/lib/i18n";

type Point = { lat: number; lon: number };
type Props = {
  city: City; lang: Lang; simulation?: Simulation; frame: number; showWater: boolean; showPlaces: boolean; levels: Map<string, Level>; selected: string | null;
  reports: Report[]; pin: Point | null; hospital: Facility | null;
  onPlace: (id: string) => void; onTap?: (p: Point) => void;
};

const ROADS = [
  { color: "#7c8783", weight: 1.6, dashArray: "6 4" },
  { color: "#a9aaa2", weight: 2.4 },
  { color: "#bdbeb7", weight: 1.5 },
  { color: "#d0d2cc", weight: 0.8 },
];

const RANK: Record<Level, number> = { CLEAR: 0, WATCH: 1, FLOODED: 2, DANGEROUS: 3, SEVERE: 4 };

const marker = (className: string, html = "") => L.divIcon({ className: "", html: `<span class="${className}">${html}</span>`, iconSize: [0, 0] });

export default function FloodMap(p: Props) {
  const { city, lang, simulation, frame, showWater, showPlaces, levels, selected, reports, pin, hospital, onPlace, onTap } = p;
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<L.Map | null>(null);
  const water = useRef<HTMLCanvasElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const g = city.grid;
    const bounds = L.latLngBounds([g.south, g.west], [g.north, g.east]);
    const m = L.map(box.current!, { zoomControl: false, preferCanvas: true, minZoom: 11, maxZoom: 17, zoomSnap: 0.25, maxBounds: bounds.pad(0.15), maxBoundsViscosity: 0.8 });
    m.fitBounds([[23.143, 79.878], [23.2, 79.958]]);
    L.control.zoom({ position: "topright" }).addTo(m);
    m.attributionControl.setPrefix(false).addAttribution("© OpenStreetMap contributors · Terrain © Copernicus / ESA · Drains: JMC, NGT O.A. 625/2024");
    for (const [name, z] of [["relief", 200], ["roads", 250], ["water", 300], ["lines", 350]] as const) m.createPane(name).style.zIndex = String(z);
    m.getPane("water")!.style.pointerEvents = "none";
    const canvas = depthCanvas(g);
    water.current = canvas;
    // Leaflet positions any element handed to svgOverlay, so the canvas can be redrawn in place for every frame
    L.svgOverlay(canvas as unknown as SVGElement, bounds, { pane: "water", interactive: false }).addTo(m);

    let live = true;
    const layer = async (name: string, style: (f?: GeoJSON.Feature) => L.PathOptions, pane: string) => {
      const data = await getJson<GeoJSON.FeatureCollection>(`/api/layers/${name}`);
      if (live) L.geoJSON(data, { style, interactive: false, pane, renderer: L.canvas({ pane, padding: 0.3 }) } as L.GeoJSONOptions).addTo(m);
    };
    Promise.all([
      fetch("/api/terrain").then((r) => r.arrayBuffer()).then((b) => { if (live) L.imageOverlay(hillshade(g, new Float32Array(b)), bounds, { pane: "relief" }).addTo(m); }),
      layer("water", () => ({ stroke: false, fillColor: "#8fc7bd", fillOpacity: 0.9 }), "roads")
        .then(() => layer("roads", (f) => ROADS[f!.properties!.k], "roads")),
      layer("drains", (f) => (f!.properties!.kind === "main" ? { color: "#0d7a63", weight: 2.6 } : { color: "#4aa48f", weight: 1.1 }), "lines"),
    ]).catch(() => live && setFailed(true));
    const resize = new ResizeObserver(() => m.invalidateSize());
    resize.observe(box.current!);
    setMap(m);
    return () => { live = false; resize.disconnect(); m.remove(); };
  }, [city]);

  useEffect(() => {
    const c = water.current;
    if (!map || !c) return;
    if (simulation && showWater) drawDepth(c, city.grid, simulation.depths, frame);
    else c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
  }, [map, simulation, frame, showWater, city]);

  useEffect(() => {
    if (!map || !showPlaces) return;
    const rank = (id: string) => (id === selected ? 9 : RANK[levels.get(id) ?? "CLEAR"]);
    const places = [...city.localities].sort((a, b) => rank(b.id) - rank(a.id)).map((l) => {
      const level = levels.get(l.id) ?? "CLEAR";
      const icon = marker(`place ${RANK[level] >= 2 ? "place-wet" : ""} ${selected === l.id ? "place-on" : ""}`, `<i style="background:${LEVEL_COLOUR[level]}"></i><b></b>`);
      const mk = L.marker([l.lat, l.lon], { icon, title: l[lang], alt: l[lang], zIndexOffset: rank(l.id) * 200 });
      return mk.on("click", () => onPlace(l.id));
    });
    const group = L.layerGroup(places).addTo(map);
    places.forEach((mk) => { mk.getElement()!.querySelector("b")!.textContent = mk.options.title!; });
    // Worst places are labelled first. A name goes left if the right side is taken or off the map, and is left off if neither side is free
    const declutter = () => {
      const els = places.map((mk) => mk.getElement()!.querySelector<HTMLElement>(".place")!);
      els.forEach((e) => e.classList.remove("no-label", "label-left"));
      const edge = map.getContainer().getBoundingClientRect();
      const taken = els.map((e) => e.querySelector("i")!.getBoundingClientRect());
      els.forEach((e, i) => {
        const name = e.querySelector("b")!;
        const free = () => {
          const r = name.getBoundingClientRect();
          return r.left > edge.left && r.right < edge.right && !taken.some((q, k) => k !== i && r.left < q.right && r.right > q.left && r.top + 3 < q.bottom && r.bottom - 3 > q.top);
        };
        if (!name.offsetWidth) return;
        if (!free()) e.classList.add("label-left");
        if (free()) taken.push(name.getBoundingClientRect());
        else e.classList.add("no-label");
      });
    };
    declutter();
    map.on("moveend", declutter);
    return () => { map.off("moveend", declutter); group.remove(); };
  }, [map, city, levels, showPlaces, selected, lang, onPlace]);

  useEffect(() => {
    if (!map) return;
    const group = L.layerGroup(reports.map((r) => L.marker([r.lat, r.lon], { icon: marker(`hazard hazard-${r.kind}`), title: KIND[r.kind][lang], alt: KIND[r.kind][lang] }))).addTo(map);
    return () => { group.remove(); };
  }, [map, reports, lang]);

  useEffect(() => {
    if (!map || !pin) return;
    const mk = L.marker([pin.lat, pin.lon], { icon: marker("pin"), zIndexOffset: 3000, interactive: false }).addTo(map);
    if (!map.getBounds().contains([pin.lat, pin.lon])) map.panTo([pin.lat, pin.lon]);
    return () => { mk.remove(); };
  }, [map, pin]);

  useEffect(() => {
    if (!map || !hospital) return;
    const mk = L.marker([hospital.lat, hospital.lon], { icon: marker("pin"), interactive: false }).addTo(map);
    map.setView([hospital.lat, hospital.lon], 15);
    return () => { mk.remove(); };
  }, [map, hospital]);

  useEffect(() => {
    const l = city.localities.find((x) => x.id === selected);
    if (map && l) map.flyTo([l.lat, l.lon], Math.max(map.getZoom(), 14.5), { duration: 0.6 });
  }, [map, selected, city]);

  useEffect(() => {
    if (!map || !onTap) return;
    const tap = (e: L.LeafletMouseEvent) => onTap({ lat: e.latlng.lat, lon: e.latlng.lng });
    map.on("click", tap);
    map.getContainer().classList.add("placing");
    return () => { map.off("click", tap); map.getContainer().classList.remove("placing"); };
  }, [map, onTap]);

  return (
    <>
      <div ref={box} className="map" />
      {failed && <p className="map-note" role="alert">Some map layers did not load. Reload the page to try again.</p>}
    </>
  );
}
