"use client";

import L from "leaflet";
import { useEffect, useRef, useState } from "react";
import type { City, Facility, Level, Report, Simulation } from "@/lib/api";
import { depthCanvas, drawDepth } from "@/lib/depth";
import { KIND, translator, type Lang } from "@/lib/i18n";
import { addBaseLayers, addPlaces, cityBounds, createMap, marker } from "@/lib/map";

type Point = { lat: number; lon: number };
type Props = {
  city: City;
  lang: Lang;
  simulation?: Simulation;
  frame: number;
  showWater: boolean;
  showPlaces: boolean;
  levels: Map<string, Level>;
  selected: string | null;
  reports: Report[];
  pin: Point | null;
  hospital: Facility | null;
  onPlace: (id: string) => void;
  onTap?: (p: Point) => void;
};

export default function FloodMap(p: Props) {
  const {
    city,
    lang,
    simulation,
    frame,
    showWater,
    showPlaces,
    levels,
    selected,
    reports,
    pin,
    hospital,
    onPlace,
    onTap,
  } = p;
  const t = translator(lang);
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<L.Map | null>(null);
  const water = useRef<HTMLCanvasElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const m = createMap(box.current!, city);
    const canvas = depthCanvas(city.grid);
    water.current = canvas;
    // Leaflet positions any element handed to svgOverlay, so the canvas can be redrawn in place for every frame
    L.svgOverlay(canvas as unknown as SVGElement, cityBounds(city), { pane: "water", interactive: false }).addTo(m);
    let live = true;
    addBaseLayers(m, city, () => live).catch(() => live && setFailed(true));
    const resize = new ResizeObserver(() => m.invalidateSize());
    resize.observe(box.current!);
    setMap(m);
    return () => {
      live = false;
      resize.disconnect();
      m.remove();
    };
  }, [city]);

  useEffect(() => {
    const c = water.current;
    if (!map || !c) return;
    if (simulation && showWater) drawDepth(c, city.grid, simulation.depths, frame);
    else c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
  }, [map, simulation, frame, showWater, city]);

  useEffect(() => {
    if (!map || !showPlaces) return;
    const places = addPlaces(map, city.localities, { levels, selected, lang, onPlace });
    return places.remove;
  }, [map, city, levels, showPlaces, selected, lang, onPlace]);

  useEffect(() => {
    if (!map) return;
    const group = L.layerGroup(
      reports.map((r) =>
        L.marker([r.lat, r.lon], {
          icon: marker(`hazard hazard-${r.kind}`),
          title: KIND[r.kind][lang],
          alt: KIND[r.kind][lang],
        }),
      ),
    ).addTo(map);
    return () => {
      group.remove();
    };
  }, [map, reports, lang]);

  useEffect(() => {
    if (!map || !pin) return;
    const mk = L.marker([pin.lat, pin.lon], { icon: marker("pin"), zIndexOffset: 3000, interactive: false }).addTo(map);
    if (!map.getBounds().contains([pin.lat, pin.lon])) map.panTo([pin.lat, pin.lon]);
    return () => {
      mk.remove();
    };
  }, [map, pin]);

  useEffect(() => {
    if (!map || !hospital) return;
    const mk = L.marker([hospital.lat, hospital.lon], { icon: marker("pin"), interactive: false }).addTo(map);
    map.setView([hospital.lat, hospital.lon], 15);
    return () => {
      mk.remove();
    };
  }, [map, hospital]);

  useEffect(() => {
    const l = city.localities.find((x) => x.id === selected);
    if (map && l) map.flyTo([l.lat, l.lon], Math.max(map.getZoom(), 14.5), { duration: 0.6 });
  }, [map, selected, city]);

  useEffect(() => {
    if (!map || !onTap) return;
    const tap = (e: L.LeafletMouseEvent) => onTap({ lat: e.latlng.lat, lon: e.latlng.lng });
    // Without a mouse: arrow keys move the map and Enter drops the pin in the middle
    const enter = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.target !== e.currentTarget) return;
      const { lat, lng: lon } = map.getCenter();
      onTap({ lat, lon });
    };
    const container = map.getContainer();
    map.on("click", tap);
    container.addEventListener("keydown", enter);
    container.classList.add("placing");
    return () => {
      map.off("click", tap);
      container.removeEventListener("keydown", enter);
      container.classList.remove("placing");
    };
  }, [map, onTap]);

  return (
    <>
      <div ref={box} className="map" role="application" aria-label={t(onTap ? "mapPlace" : "mapLabel")} />
      {failed && (
        <p className="map-note" role="alert">
          {t("mapFailed")}
        </p>
      )}
    </>
  );
}
