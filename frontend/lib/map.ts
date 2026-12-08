import L from "leaflet";
import { getJson, type City, type Level, type Place } from "./api";
import { hillshade, LEVEL_COLOUR } from "./depth";
import type { Lang } from "./i18n";

const CREDITS = "© OpenStreetMap contributors · Terrain © Copernicus / ESA · Drains: JMC, NGT O.A. 625/2024";
const CITY_CENTRE: L.LatLngBoundsLiteral = [
  [23.143, 79.878],
  [23.2, 79.958],
];
/** Drawing order of the map's own layers, lowest first. */
const PANES = { relief: 200, roads: 250, water: 300, lines: 350 };

/** Road styles by the class number in roads.geojson: railway, main, secondary, small. */
const ROADS: L.PathOptions[] = [
  { color: "#7c8783", weight: 1.6, dashArray: "6 4" },
  { color: "#a9aaa2", weight: 2.4 },
  { color: "#bdbeb7", weight: 1.5 },
  { color: "#d0d2cc", weight: 0.8 },
];
const MAIN_DRAIN: L.PathOptions = { color: "#0d7a63", weight: 2.6 };
const SIDE_DRAIN: L.PathOptions = { color: "#4aa48f", weight: 1.1 };
const LAKE: L.PathOptions = { stroke: false, fillColor: "#8fc7bd", fillOpacity: 0.9 };

const RANK: Record<Level, number> = { CLEAR: 0, WATCH: 1, FLOODED: 2, DANGEROUS: 3, SEVERE: 4 };

export const cityBounds = ({ grid: g }: City) => L.latLngBounds([g.south, g.west], [g.north, g.east]);

export const marker = (className: string, html = "") =>
  L.divIcon({ className: "", html: `<span class="${className}">${html}</span>`, iconSize: [0, 0] });

export function createMap(box: HTMLElement, city: City): L.Map {
  const map = L.map(box, {
    zoomControl: false,
    preferCanvas: true,
    minZoom: 11,
    maxZoom: 17,
    zoomSnap: 0.25,
    maxBounds: cityBounds(city).pad(0.15),
    maxBoundsViscosity: 0.8,
  });
  map.fitBounds(CITY_CENTRE);
  L.control.zoom({ position: "topright" }).addTo(map);
  map.attributionControl.setPrefix(false).addAttribution(CREDITS);
  for (const [name, z] of Object.entries(PANES)) map.createPane(name).style.zIndex = String(z);
  map.getPane("water")!.style.pointerEvents = "none";
  return map;
}

/** Loads relief, lakes, roads and drains. Stops adding them once `isLive` says the map is gone. */
export async function addBaseLayers(map: L.Map, city: City, isLive: () => boolean): Promise<void> {
  const addLayer = async (name: string, pane: keyof typeof PANES, style: (f?: GeoJSON.Feature) => L.PathOptions) => {
    const data = await getJson<GeoJSON.FeatureCollection>(`/api/layers/${name}`);
    if (!isLive()) return;
    const options = { style, interactive: false, pane, renderer: L.canvas({ pane, padding: 0.3 }) };
    L.geoJSON(data, options as L.GeoJSONOptions).addTo(map);
  };
  const addRelief = async () => {
    const response = await fetch("/api/terrain");
    if (!response.ok) throw new Error(`Terrain: ${response.status}`);
    const heights = new Float32Array(await response.arrayBuffer());
    if (isLive()) L.imageOverlay(hillshade(city.grid, heights), cityBounds(city), { pane: "relief" }).addTo(map);
  };
  const addLakesThenRoads = async () => {
    await addLayer("water", "roads", () => LAKE);
    await addLayer("roads", "roads", (f) => ROADS[f!.properties!.k]);
  };
  await Promise.all([
    addRelief(),
    addLakesThenRoads(),
    addLayer("drains", "lines", (f) => (f!.properties!.kind === "main" ? MAIN_DRAIN : SIDE_DRAIN)),
  ]);
}

/** One marker per place, worst first. Names are set as text, never as HTML. */
export function addPlaces(
  map: L.Map,
  places: Place[],
  {
    levels,
    selected,
    lang,
    onPlace,
  }: {
    levels: Map<string, Level>;
    selected: string | null;
    lang: Lang;
    onPlace: (id: string) => void;
  },
): { remove: () => void } {
  const levelOf = (id: string) => levels.get(id) ?? "CLEAR";
  const rank = (id: string) => (id === selected ? 9 : RANK[levelOf(id)]);
  const markers = [...places]
    .sort((a, b) => rank(b.id) - rank(a.id))
    .map((place) => {
      const level = levelOf(place.id);
      const classes = ["place", RANK[level] >= RANK.FLOODED && "place-wet", selected === place.id && "place-on"];
      const icon = marker(
        classes.filter(Boolean).join(" "),
        `<i style="background:${LEVEL_COLOUR[level]}"></i><b></b>`,
      );
      const name = place[lang];
      return L.marker([place.lat, place.lon], { icon, title: name, alt: name, zIndexOffset: rank(place.id) * 200 }).on(
        "click",
        () => onPlace(place.id),
      );
    });
  const group = L.layerGroup(markers).addTo(map);
  const elements = markers.map((m) => m.getElement()!.querySelector<HTMLElement>(".place")!);
  elements.forEach((e, i) => {
    e.querySelector("b")!.textContent = markers[i].options.title!;
  });

  const tidy = () => declutter(elements, map.getContainer().getBoundingClientRect());
  tidy();
  map.on("moveend", tidy);
  return {
    remove: () => {
      map.off("moveend", tidy);
      group.remove();
    },
  };
}

/**
 * Keeps place names from overlapping. The first in the list are labelled first. A name goes left if the right side is
 * taken or off the map, and is left off if neither side is free.
 */
function declutter(elements: HTMLElement[], edge: DOMRect) {
  elements.forEach((e) => e.classList.remove("no-label", "label-left"));
  const taken = elements.map((e) => e.querySelector("i")!.getBoundingClientRect());
  elements.forEach((element, own) => {
    const name = element.querySelector("b")!;
    if (!name.offsetWidth) return;
    const isFree = () => {
      const r = name.getBoundingClientRect();
      const inside = r.left > edge.left && r.right < edge.right;
      return inside && !taken.some((other, i) => i !== own && overlaps(r, other));
    };
    if (!isFree()) element.classList.add("label-left");
    if (isFree()) taken.push(name.getBoundingClientRect());
    else element.classList.add("no-label");
  });
}

/** Names may touch by 3 px above and below. */
const overlaps = (a: DOMRect, b: DOMRect) =>
  a.left < b.right && a.right > b.left && a.top + 3 < b.bottom && a.bottom - 3 > b.top;
