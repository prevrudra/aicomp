"use client";

import { useState } from "react";
import { stormQuery, useApi, type City, type Simulation, type Storm, type Summary } from "@/lib/api";
import { LEVEL_COLOUR } from "@/lib/depth";
import { LEVEL, type Lang, type T } from "@/lib/i18n";

type Preset = { storm: Storm; name: Record<Lang, string>; note: Record<Lang, string> };
export const PRESETS: Preset[] = [
  {
    storm: { rainMm: 108.2, hours: 5, blockage: 0.5, wet: false },
    name: { en: "2 July 2019", hi: "2 जुलाई 2019" },
    note: {
      en: "108.2 mm measured. Duration of 5 hours is our estimate from “for hours” in the report.",
      hi: "108.2 मिमी दर्ज। 5 घंटे की अवधि हमारा अनुमान है।",
    },
  },
  {
    storm: { rainMm: 119.6, hours: 10, blockage: 0.5, wet: true },
    name: { en: "22 July 2024", hi: "22 जुलाई 2024" },
    note: { en: "119.6 mm measured, falling overnight until 8 am.", hi: "119.6 मिमी दर्ज, रात से सुबह 8 बजे तक।" },
  },
  {
    storm: { rainMm: 45, hours: 1.5, blockage: 0.5, wet: false },
    name: { en: "9 June 2026", hi: "9 जून 2026" },
    note: {
      en: "About 90 minutes of hard rain. No measurement was published, so 45 mm is our assumption.",
      hi: "करीब 90 मिनट तेज़ बारिश। माप प्रकाशित नहीं हुआ, 45 मिमी हमारा अनुमान है।",
    },
  },
  {
    storm: { rainMm: 12, hours: 1, blockage: 0, wet: false },
    name: { en: "Design storm", hi: "डिज़ाइन बारिश" },
    note: {
      en: "12 mm in one hour: what the city’s drains were sized for.",
      hi: "एक घंटे में 12 मिमी: शहर की नालियाँ इसी के लिए बनी थीं।",
    },
  },
];
const BLOCKAGE = [
  ["clean", 0],
  ["half", 0.5],
  ["choked", 0.9],
] as const;
const same = (a: Storm, b: Storm) => stormQuery(a) === stormQuery(b);

export default function Simulator({
  city,
  storm,
  sim,
  busy,
  error,
  lang,
  t,
  onStorm,
  onPlace,
  onWarn,
}: {
  city: City;
  storm: Storm;
  sim?: Simulation;
  busy: boolean;
  error: string | null;
  lang: Lang;
  t: T;
  onStorm: (s: Storm) => void;
  onPlace: (id: string) => void;
  onWarn: () => void;
}) {
  // Sliders move freely; the model runs when they are let go
  const [draft, setDraft] = useState<Partial<Storm>>({});
  const shown = { ...storm, ...draft };
  const commit = () => {
    if (Object.keys(draft).length) {
      onStorm(shown);
      setDraft({});
    }
  };
  const choose = (s: Partial<Storm>) => {
    onStorm({ ...shown, ...s });
    setDraft({});
  };
  const release = { onPointerUp: commit, onKeyUp: commit, onBlur: commit };

  const s = sim?.summary;
  const { data: clean } = useApi<Summary>(
    sim && sim.storm.blockage > 0 && !busy ? `/api/simulation?${stormQuery({ ...sim.storm, blockage: 0 })}` : null,
  );
  const saving = s && clean && s.floodedKm2 > 0 ? Math.round((1 - clean.floodedKm2 / s.floodedKm2) * 100) : null;
  const preset = PRESETS.find((p) => same(p.storm, shown));

  return (
    <section>
      <h1>{t("simTitle")}</h1>
      <div className="presets" role="group" aria-label={t("past")}>
        {PRESETS.map((p) => (
          <button key={p.name.en} aria-pressed={p === preset} onClick={() => choose(p.storm)}>
            {p.name[lang]}
          </button>
        ))}
      </div>
      {preset && <p className="quiet preset-note">{preset.note[lang]}</p>}

      <label className="slider">
        <span>{t("rain")}</span>
        <output>
          {shown.rainMm} {t("mm")}
        </output>
        <input
          type="range"
          min={10}
          max={250}
          step={5}
          value={shown.rainMm}
          onChange={(e) => setDraft({ ...draft, rainMm: +e.target.value })}
          {...release}
        />
      </label>
      <label className="slider">
        <span>{t("over")}</span>
        <output>
          {shown.hours} {shown.hours === 1 ? t("hour") : t("hours")}
        </output>
        <input
          type="range"
          min={1}
          max={12}
          step={0.5}
          value={shown.hours}
          onChange={(e) => setDraft({ ...draft, hours: +e.target.value })}
          {...release}
        />
      </label>
      <fieldset className="segments">
        <legend>{t("drains")}</legend>
        {BLOCKAGE.map(([k, v]) => (
          <label key={k}>
            <input
              type="radio"
              name="blockage"
              checked={shown.blockage === v}
              onChange={() => choose({ blockage: v })}
            />
            <span>{t(k)}</span>
          </label>
        ))}
      </fieldset>
      <label className="check">
        <input type="checkbox" checked={shown.wet} onChange={(e) => choose({ wet: e.target.checked })} />
        {t("wet")}
      </label>

      <div className={`result ${busy ? "busy" : ""}`} aria-live="polite" aria-busy={busy}>
        {busy && <p className="running">{t("running")}</p>}
        {error && <p className="notice">{error}</p>}
        {s && (
          <>
            <p className="headline">
              {s.floodedKm2 >= 0.05 ? t("floodedArea", { a: s.floodedKm2.toFixed(1) }) : t("noFlood")}
            </p>
            <p>
              {t("peak", { p: Math.round(s.peakMmPerHour), d: Math.round(s.designMmPerHour) })}{" "}
              {saving !== null &&
                s.floodedKm2 >= 0.05 &&
                (saving >= 5 ? t("compare", { a: clean!.floodedKm2.toFixed(1), p: saving }) : t("compareSame"))}
            </p>
            <button className="button primary" onClick={onWarn}>
              {t("warn")}
            </button>
            <h2>{t("places")}</h2>
            <table className="places">
              <thead>
                <tr>
                  <th>{t("place")}</th>
                  <th className="num">{t("deepest")}</th>
                  <th className="num">{t("from")}</th>
                </tr>
              </thead>
              <tbody>
                {s.localities.map((r) => (
                  <tr key={r.id} onClick={() => onPlace(r.id)}>
                    <td>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onPlace(r.id);
                        }}
                      >
                        {city.localities.find((l) => l.id === r.id)![lang]}
                      </button>
                      <small title={LEVEL[r.level].meaning[lang]}>
                        <i style={{ background: LEVEL_COLOUR[r.level] }} />
                        {LEVEL[r.level][lang]}
                      </small>
                    </td>
                    <td className="num">
                      {r.depthCm} {t("cm")}
                    </td>
                    <td className="num">{r.hoursToFlood === null ? "–" : `${r.hoursToFlood} ${t("h")}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </section>
  );
}
