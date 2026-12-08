"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  simulate,
  stormQuery,
  useApi,
  type City,
  type Facility,
  type Forecast,
  type Level,
  type Report,
  type Simulation,
  type Storm,
} from "@/lib/api";
import { DEPTH_CLASSES } from "@/lib/depth";
import { translator, type Lang } from "@/lib/i18n";
import EvidenceView from "./EvidenceView";
import ForecastView from "./ForecastView";
import HelpView from "./HelpView";
import PlaceDetail from "./PlaceDetail";
import ReportView from "./ReportView";
import Simulator, { PRESETS } from "./Simulator";
import Timeline from "./Timeline";
import Warning from "./Warning";

const FloodMap = dynamic(() => import("./FloodMap"), { ssr: false });
const VIEWS = ["simulate", "forecast", "report", "help", "evidence"] as const;
type View = (typeof VIEWS)[number];

export default function App() {
  const [lang, setLang] = useState<Lang>("en");
  const [view, setView] = useState<View>("simulate");
  const [storm, setStorm] = useState<Storm>(PRESETS[0].storm);
  const [sim, setSim] = useState<Simulation>();
  const [failure, setFailure] = useState<{ storm: string; text: string } | null>(null);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [pin, setPin] = useState<{ lat: number; lon: number } | null>(null);
  const [hospital, setHospital] = useState<Facility | null>(null);
  const [warning, setWarning] = useState(false);
  const [reload, setReload] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const t = translator(lang);

  const { data: city, error: cityError } = useApi<City>("/api/city");
  const { data: reports } = useApi<Report[]>(`/api/reports?v=${reload}`);
  const forecast = useApi<Forecast>(view === "forecast" ? `/api/forecast?try=${attempt}` : null);
  const [shownReports, setShownReports] = useState<Report[]>([]);
  if (reports && reports !== shownReports) setShownReports(reports);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    const abort = new AbortController();
    simulate(storm, abort.signal).then(
      (s) => {
        setSim(s);
        const stillOnly = matchMedia("(prefers-reduced-motion: reduce)").matches;
        setFrame(stillOnly ? s.summary.frames - 1 : 0);
        setPlaying(!stillOnly);
      },
      (e: Error) => {
        if (!abort.signal.aborted) setFailure({ storm: stormQuery(storm), text: e.message });
      },
    );
    return () => abort.abort();
  }, [storm]);
  // Other people's reports appear while the report tab is open
  useEffect(() => {
    if (view !== "report") return;
    const id = setInterval(() => setReload((n) => n + 1), 10000);
    return () => clearInterval(id);
  }, [view]);

  const error = failure?.storm === stormQuery(storm) ? failure.text : null;
  const busy = !error && (!sim || stormQuery(sim.storm) !== stormQuery(storm));
  const place = city?.localities.find((l) => l.id === selected);
  const openPlace = useCallback((id: string) => {
    setView("simulate");
    setSelected(id);
    setPin(null);
  }, []);
  const go = (v: View) => {
    setView(v);
    setSelected(null);
    setPin(null);
    setHospital(null);
  };
  // Markers show the simulation or the forecast, never one while reading about the other
  const levels = useMemo(() => {
    const m = new Map<string, Level>();
    if (view === "simulate") sim?.summary.localities.forEach((l) => m.set(l.id, l.level));
    if (view === "forecast")
      forecast.data?.days.forEach((d) =>
        d.places.forEach((p) => {
          if (p.flooded >= 0.5) m.set(p.id, "FLOODED");
          else if (p.flooded >= 0.1 && !m.has(p.id)) m.set(p.id, "WATCH");
        }),
      );
    return m;
  }, [view, sim, forecast.data]);
  const mapView = view !== "evidence";

  return (
    <div className={`app view-${view}`}>
      <header>
        <p className="brand">
          {t("brand")} <span>{t("city")}</span>
        </p>
        <nav aria-label={t("pages")}>
          {VIEWS.map((v) => (
            <button key={v} aria-current={v === view ? "page" : undefined} onClick={() => go(v)}>
              {t(v)}
            </button>
          ))}
        </nav>
        <button
          className="lang"
          onClick={() => setLang(lang === "en" ? "hi" : "en")}
          lang={lang === "en" ? "hi" : "en"}
        >
          {lang === "en" ? "हिंदी" : "English"}
        </button>
      </header>
      {cityError && (
        <main className="message-page">
          <p className="notice">{t("backendDown")}</p>
          <button className="button" onClick={() => location.reload()}>
            {t("retry")}
          </button>
        </main>
      )}
      {!city && !cityError && (
        <main className="message-page">
          <p className="running">{t("loading")}</p>
        </main>
      )}
      {city && (
        <main>
          <div className="stage" hidden={!mapView}>
            <FloodMap
              city={city}
              lang={lang}
              simulation={sim}
              frame={frame}
              showWater={view === "simulate"}
              showPlaces={view === "simulate" || view === "forecast"}
              levels={levels}
              selected={selected}
              reports={shownReports}
              pin={pin}
              hospital={hospital}
              onPlace={openPlace}
              onTap={view === "report" ? setPin : undefined}
            />
            {view === "simulate" && (
              <div className="key" role="group" aria-label={t("depth")}>
                <b>
                  {t("depth")}, {t("cm")}
                </b>
                <ul>
                  {DEPTH_CLASSES.map((c) => (
                    <li key={c.cm}>
                      <i style={{ background: `rgb(${c.colour.join()})` }} />
                      {c.label}
                    </li>
                  ))}
                </ul>
                <p>
                  <i className="line main" />
                  {t("mainDrain")}
                </p>
                <p>
                  <i className="line" />
                  {t("sideDrain")}
                </p>
              </div>
            )}
            {view === "simulate" && sim && (
              <Timeline sim={sim} frame={frame} playing={playing} t={t} onFrame={setFrame} onPlaying={setPlaying} />
            )}
          </div>
          <div className="panel" key={view + (selected ?? "")}>
            {view === "simulate" &&
              (place ? (
                <PlaceDetail
                  place={place}
                  city={city}
                  storm={storm}
                  lang={lang}
                  t={t}
                  onBack={() => setSelected(null)}
                />
              ) : (
                <Simulator
                  city={city}
                  storm={storm}
                  sim={sim}
                  busy={busy}
                  error={error}
                  lang={lang}
                  t={t}
                  onStorm={setStorm}
                  onPlace={openPlace}
                  onWarn={() => setWarning(true)}
                />
              ))}
            {view === "forecast" && (
              <ForecastView
                city={city}
                forecast={forecast.data}
                error={forecast.error}
                onRetry={() => setAttempt(attempt + 1)}
                lang={lang}
                t={t}
                onPlace={openPlace}
              />
            )}
            {view === "report" && (
              <ReportView
                city={city}
                reports={shownReports}
                pin={pin}
                lang={lang}
                t={t}
                onPin={setPin}
                onChange={() => setReload((n) => n + 1)}
              />
            )}
            {view === "help" && <HelpView lang={lang} t={t} onHospital={setHospital} />}
            {view === "evidence" && <EvidenceView city={city} lang={lang} />}
          </div>
        </main>
      )}
      {warning && city && sim && <Warning city={city} sim={sim} lang={lang} onClose={() => setWarning(false)} />}
    </div>
  );
}
