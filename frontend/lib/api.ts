import { useEffect, useState } from "react";

export type Level = "CLEAR" | "WATCH" | "FLOODED" | "DANGEROUS" | "SEVERE";
export type Storm = { rainMm: number; hours: number; blockage: number; wet: boolean };
export type Grid = { nx: number; ny: number; west: number; south: number; east: number; north: number };
export type FloodEvent = { id: string; date: string; label: string; rainMm: number | null; url: string };
export type Place = { id: string; en: string; hi: string; lat: number; lon: number; basis: string; reports: string[] };
export type City = { grid: Grid; events: FloodEvent[]; localities: Place[] };
export type PlaceResult = {
  id: string;
  depthCm: number;
  hoursToFlood: number | null;
  level: Level;
  pastReports: number;
};
export type Summary = {
  peakMmPerHour: number;
  designMmPerHour: number;
  frames: number;
  frameHours: number;
  rainByFrame: number[];
  floodedKm2ByFrame: number[];
  floodedKm2: number;
  unsafeKm2: number;
  runoffShare: number;
  localities: PlaceResult[];
};
export type Simulation = { storm: Storm; summary: Summary; depths: Uint8Array };
export type RainCategory = "DRY" | "LIGHT" | "MODERATE" | "HEAVY" | "VERY_HEAVY" | "EXTREMELY_HEAVY";
export type ForecastDay = {
  date: string;
  rainMm: number;
  category: RainCategory;
  lowMm: number;
  highMm: number;
  chanceHeavy: number;
  places: { id: string; flooded: number }[];
};
export type Forecast = {
  fetchedAt: string;
  pastFiveDaysMm: number;
  soilWet: boolean;
  aiAvailable: boolean;
  members: number;
  hours: { time: string; mm: number }[];
  days: ForecastDay[];
};
export type Curve = { rainMm: number[]; depthCm: number[][]; blockage: number[] };
export type Kind = "OPEN_CHAMBER" | "WATERLOGGING" | "BLOCKED_DRAIN" | "FALLEN_WIRE" | "FALLEN_TREE";
export type Report = {
  id: number;
  kind: Kind;
  lat: number;
  lon: number;
  note: string | null;
  createdAt: string;
  seen: number;
  fixed: number;
};
export type Facility = { name: string; lat: number; lon: number; emergency: boolean; phone: string | null };
export type Validation = {
  auc: number;
  ci: [number, number];
  reported_over_15cm: number;
  control_over_15cm_pct: number;
  places: Record<string, number>;
};
export type Evidence = {
  validation: { reported: number; control: number; elevation_auc: number; jul2019: Validation; jul2024: Validation };
  ai: {
    model: string;
    trained_on: number;
    tested_on: number;
    mean_error_cm: number;
    error_95_cm: number;
    flood_calls_correct_pct: number;
    floods_caught_pct: number;
    false_alarm_pct: number;
  };
};

export const stormQuery = (s: Storm) => `rainMm=${s.rainMm}&hours=${s.hours}&blockage=${s.blockage}&wet=${s.wet}`;

async function request(path: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(path, init);
  if (!res.ok) {
    const problem = await res.json().catch(() => null);
    throw new Error(problem?.detail ?? `${res.status} ${res.statusText}`);
  }
  return res;
}

export const getJson = async <T>(path: string, signal?: AbortSignal): Promise<T> =>
  (await request(path, { signal })).json();
export const postJson = async <T>(path: string, body?: unknown): Promise<T> =>
  (
    await request(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    })
  ).json();

export async function simulate(storm: Storm, signal: AbortSignal): Promise<Simulation> {
  const q = stormQuery(storm);
  const [summary, depths] = await Promise.all([
    getJson<Summary>(`/api/simulation?${q}`, signal),
    request(`/api/simulation/depths?${q}`, { signal }).then((r) => r.arrayBuffer()),
  ]);
  return { storm, summary, depths: new Uint8Array(depths) };
}

type Loaded<T> = { path: string; data?: T; error?: string };

/** Loads JSON for a path. Returns nothing while loading, then data or an error message. */
export function useApi<T>(path: string | null): { data?: T; error?: string } {
  const [state, setState] = useState<Loaded<T> | null>(null);
  useEffect(() => {
    if (!path) return;
    const abort = new AbortController();
    getJson<T>(path, abort.signal).then(
      (data) => setState({ path, data }),
      (e: Error) => abort.signal.aborted || setState({ path, error: e.message }),
    );
    return () => abort.abort();
  }, [path]);
  return state && state.path === path ? state : {};
}
