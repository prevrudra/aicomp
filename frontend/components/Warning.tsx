"use client";

import { useEffect, useRef, useState } from "react";
import type { City, Simulation } from "@/lib/api";
import { translator, type Lang } from "@/lib/i18n";

/** The simulated warning system: a ready-to-send message, always marked as a drill. */
export default function Warning({
  city,
  sim,
  lang,
  onClose,
}: {
  city: City;
  sim: Simulation;
  lang: Lang;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  const t = translator(lang);
  useEffect(() => {
    ref.current!.showModal();
    return () => window.speechSynthesis?.cancel();
  }, []);

  const worst = sim.summary.localities.filter((l) => l.depthCm >= 15).slice(0, 8);
  const message = [
    t("msgHead"),
    "",
    t("msgRain", { r: sim.storm.rainMm, h: sim.storm.hours }),
    ...(worst.length
      ? worst.map(
          (w) =>
            "• " +
            t("msgPlace", { p: city.localities.find((l) => l.id === w.id)![lang], d: Math.ceil(w.depthCm / 5) * 5 }),
        )
      : [t("msgNone")]),
    "",
    t("msgDo"),
  ].join("\n");

  const speak = () => {
    const u = new SpeechSynthesisUtterance(message.replaceAll("•", ""));
    u.lang = lang === "hi" ? "hi-IN" : "en-IN";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  };

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="warn-title">
      <h2 id="warn-title">{t("warnTitle")}</h2>
      <p className="notice">{t("warnNote")}</p>
      <pre className="message">{message}</pre>
      <div className="row">
        <a
          className="button primary"
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noreferrer"
        >
          {t("share")}
        </a>
        <button className="button" onClick={() => navigator.clipboard.writeText(message).then(() => setCopied(true))}>
          {copied ? t("copied") : t("copy")}
        </button>
        <button className="button" onClick={speak}>
          {t("listen")}
        </button>
        <button className="button" onClick={() => ref.current!.close()}>
          {t("close")}
        </button>
      </div>
    </dialog>
  );
}
