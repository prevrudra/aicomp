"use client";

import { useApi, type City, type Curve, type Place, type Storm } from "@/lib/api";
import type { Lang, T } from "@/lib/i18n";
import Chart from "./Chart";

/** Cleaner to siltier: an ordered scale, so one hue from light to dark. */
const COLOURS = ["#b5843f", "#85551f", "#3d240a"];

/** Rain at which a depth curve first passes 15 cm, between the modelled points. */
function tippingPoint(rain: number[], depth: number[]): number | null {
  const i = depth.findIndex((d) => d >= 15);
  if (i < 0) return null;
  if (i === 0) return rain[0];
  return rain[i - 1] + ((15 - depth[i - 1]) / (depth[i] - depth[i - 1])) * (rain[i] - rain[i - 1]);
}

export default function PlaceDetail({
  place,
  city,
  storm,
  lang,
  t,
  onBack,
}: {
  place: Place;
  city: City;
  storm: Storm;
  lang: Lang;
  t: T;
  onBack: () => void;
}) {
  const { data, error } = useApi<Curve>(`/api/places/${place.id}/curve?hours=${storm.hours}&wet=${storm.wet}`);
  const [clean, , choked] = data ? data.depthCm.map((d) => tippingPoint(data.rainMm, d)) : [];
  const top = data ? Math.max(40, Math.ceil(Math.max(...data.depthCm.flat()) / 20) * 20) : 40;
  const step = top > 100 ? 40 : top > 60 ? 20 : 10;
  const near = (mm: number) => Math.round(mm / 5) * 5;

  return (
    <section>
      <button className="back" onClick={onBack}>
        ← {t("back")}
      </button>
      <h2>{t("curveTitle", { p: place[lang] })}</h2>
      <p className="quiet">{t("curveSub", { h: storm.hours })}</p>
      {error && <p className="notice">{error}</p>}
      {data && (
        <>
          <Chart
            label={t("curveTitle", { p: place[lang] })}
            xLabel={t("rainAxis")}
            yLabel={t("depthAxis")}
            xMax={200}
            yMax={top}
            xTicks={[0, 50, 100, 150, 200]}
            yTicks={Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step)}
            threshold={{ y: 15, text: "15" }}
            series={[t("clean"), t("half"), t("choked")].map((name, k) => ({
              name,
              colour: COLOURS[k],
              points: [[0, 0], ...data.rainMm.map((mm, i) => [mm, data.depthCm[k][i]] as [number, number])],
            }))}
          />
          <p className="finding">
            {clean != null && choked != null
              ? t("tipping", { c: near(clean), b: near(choked) })
              : choked != null
                ? t("tippingOne", { b: near(choked) })
                : clean == null
                  ? t("tippingNever")
                  : null}
          </p>
        </>
      )}
      <h3>{t("record")}</h3>
      <ul className="sources">
        {place.reports
          .map((id) => city.events.find((e) => e.id === id)!)
          .sort((a, b) => b.date.localeCompare(a.date))
          .map((e) => (
            <li key={e.id}>
              <a href={e.url} target="_blank" rel="noreferrer">
                {e.label}
              </a>
            </li>
          ))}
      </ul>
      <p className="quiet">
        {t("located")}: {place.basis}
      </p>
    </section>
  );
}
