"use client";

import type { City, Forecast } from "@/lib/api";
import { RAIN, type Lang, type T } from "@/lib/i18n";

const percent = (v: number) => `${Math.round(v * 100)}%`;

export default function ForecastView({
  city,
  forecast: f,
  error,
  lang,
  t,
  onPlace,
  onRetry,
}: {
  city: City;
  forecast?: Forecast;
  error?: string;
  lang: Lang;
  t: T;
  onPlace: (id: string) => void;
  onRetry: () => void;
}) {
  if (error)
    return (
      <section>
        <h1>{t("fcTitle")}</h1>
        <p className="notice">{error}</p>
        <button className="button" onClick={onRetry}>
          {t("retry")}
        </button>
      </section>
    );
  if (!f)
    return (
      <section>
        <h1>{t("fcTitle")}</h1>
        <p className="running">{t("forecast")}</p>
      </section>
    );

  const locale = lang === "hi" ? "hi-IN" : "en-IN";
  const atRisk = new Set(f.days.flatMap((d) => d.places.filter((p) => p.flooded >= 0.1).map((p) => p.id)));
  const top = Math.max(5, ...f.hours.map((h) => h.mm));
  return (
    <section>
      <h1>{atRisk.size ? t("fcRisk", { n: atRisk.size }) : t("fcCalm")}</h1>
      {!f.aiAvailable && <p className="notice">{t("fcAiDown")}</p>}
      {f.days.map((d, i) => {
        const places = d.places.filter((p) => p.flooded > 0).slice(0, 6);
        return (
          <article className="day" key={d.date}>
            <h2>
              {new Date(`${d.date}T12:00`).toLocaleDateString(locale, {
                weekday: "long",
                day: "numeric",
                month: "short",
              })}
            </h2>
            <p className="day-rain">
              <b>
                {d.rainMm} {t("mm")}
              </b>{" "}
              {RAIN[d.category][lang]}
              {d.highMm > 0 && <small>{t("fcRange", { a: d.lowMm, b: d.highMm })}</small>}
            </p>
            {d.rainMm > 0 && (
              <>
                <div className="hours" role="img" aria-label={`${d.rainMm} mm`}>
                  {f.hours.slice(i * 24, i * 24 + 24).map((h) => (
                    <span key={h.time} title={`${h.time.slice(11)}  ${h.mm} mm`}>
                      <i style={{ height: `${(h.mm / top) * 100}%` }} />
                    </span>
                  ))}
                </div>
                <div className="hour-axis" aria-hidden="true">
                  <span>0:00</span>
                  <span>6:00</span>
                  <span>12:00</span>
                  <span>18:00</span>
                  <span>24:00</span>
                </div>
              </>
            )}
            <p className="fact">
              <span>{t("fcHeavy")}</span>
              <b>{percent(d.chanceHeavy)}</b>
            </p>
            {places.length > 0 && (
              <>
                <h3>{t("fcPlaces")}</h3>
                <ul className="chances">
                  {places.map((p) => (
                    <li key={p.id}>
                      <button onClick={() => onPlace(p.id)}>{city.localities.find((l) => l.id === p.id)![lang]}</button>
                      <span className="meter">
                        <i style={{ width: percent(p.flooded) }} />
                      </span>
                      <b>{percent(p.flooded)}</b>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </article>
        );
      })}
      {f.aiAvailable && !f.days.some((d) => d.places.some((p) => p.flooded > 0)) && (
        <p>{t("fcNoPlaces", { n: f.members })}</p>
      )}
      <p className="quiet">{t("fcSoil", { r: f.pastFiveDaysMm, s: t(f.soilWet ? "soaked" : "notSoaked") })}</p>
      <p className="quiet">{t("fcHow", { n: f.members })}</p>
      <p>
        <a href="https://mausam.imd.gov.in/" target="_blank" rel="noreferrer">
          {t("fcOfficial")}
        </a>
      </p>
      <p className="quiet">
        Open-Meteo, ECMWF.{" "}
        {t("updated", { t: new Date(f.fetchedAt).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" }) })}
      </p>
    </section>
  );
}
