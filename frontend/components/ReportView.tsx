"use client";

import { useState } from "react";
import { postJson, type City, type Kind, type Report } from "@/lib/api";
import { KIND, type Lang, type T } from "@/lib/i18n";

type Point = { lat: number; lon: number };
const KINDS = Object.keys(KIND) as Kind[];
const VOTED = "monsoon-shield-votes";
const readVotes = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(VOTED) ?? "[]");
  } catch {
    return [];
  }
};

export default function ReportView({
  city,
  reports,
  pin,
  lang,
  t,
  onPin,
  onChange,
}: {
  city: City;
  reports: Report[];
  pin: Point | null;
  lang: Lang;
  t: T;
  onPin: (p: Point | null) => void;
  onChange: () => void;
}) {
  const [kind, setKind] = useState<Kind>("OPEN_CHAMBER");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [votes, setVotes] = useState(readVotes);

  const locate = () => {
    if (!navigator.geolocation) return setStatus({ ok: false, text: t("repNoGps") });
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => {
        const g = city.grid;
        if (c.latitude < g.south || c.latitude > g.north || c.longitude < g.west || c.longitude > g.east)
          return setStatus({ ok: false, text: t("repOutside") });
        setStatus(null);
        onPin({ lat: c.latitude, lon: c.longitude });
      },
      () => setStatus({ ok: false, text: t("repNoGps") }),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin) return setStatus({ ok: false, text: t("repTap") });
    setSending(true);
    try {
      await postJson("/api/reports", { kind, ...pin, note });
      setStatus({ ok: true, text: t("repSent") });
      setNote("");
      onPin(null);
      onChange();
    } catch (err) {
      setStatus({ ok: false, text: (err as Error).message });
    } finally {
      setSending(false);
    }
  };

  const vote = async (id: number, what: "seen" | "fixed") => {
    try {
      await postJson(`/api/reports/${id}/${what}`);
      const next = [...votes, `${id}`];
      setVotes(next);
      localStorage.setItem(VOTED, JSON.stringify(next));
      onChange();
    } catch (err) {
      setStatus({ ok: false, text: (err as Error).message });
    }
  };

  return (
    <section>
      <h1>{t("repTitle")}</h1>
      <p>{t("repIntro")}</p>
      <form onSubmit={send}>
        <fieldset className="kinds">
          <legend>{t("repKind")}</legend>
          {KINDS.map((k) => (
            <label key={k}>
              <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} />
              <span>
                <i className={`hazard hazard-${k}`} />
                {KIND[k][lang]}
              </span>
            </label>
          ))}
        </fieldset>
        {kind === "FALLEN_WIRE" && <p className="notice">{t("repWire")}</p>}
        <p className="field-label">{t("repWhere")}</p>
        <div className="row">
          <button type="button" className="button" onClick={locate}>
            {t("repHere")}
          </button>
          <span className="quiet">{pin ? t("repPlaced") : t("repTap")}</span>
        </div>
        <label className="field">
          <span>{t("repNote")}</span>
          <input id="report-note" maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} />
          <small>{t("repNoteHint")}</small>
        </label>
        <button className="button primary" disabled={sending}>
          {t("repSend")}
        </button>
        <p role="status" className={status ? (status.ok ? "good" : "notice") : ""}>
          {status?.text}
        </p>
      </form>
      <p className="quiet">{t("repCall")}</p>
      <h2>{t("repOpen")}</h2>
      {reports.length === 0 && <p className="quiet">{t("repNone")}</p>}
      <ul className="reports">
        {reports.map((r) => (
          <li key={r.id}>
            <i className={`hazard hazard-${r.kind}`} />
            <div>
              <b>{KIND[r.kind][lang]}</b>
              {r.note && <p>{r.note}</p>}
              <small>
                {new Date(r.createdAt).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN", {
                  day: "numeric",
                  month: "short",
                  hour: "numeric",
                  minute: "2-digit",
                })}
                , {r.seen === 1 ? t("repPerson") : t("repPeople", { n: r.seen })}
              </small>
              {!votes.includes(`${r.id}`) && (
                <div className="row">
                  <button className="button small" onClick={() => vote(r.id, "seen")}>
                    {t("repSeen")}
                  </button>
                  <button className="button small" onClick={() => vote(r.id, "fixed")}>
                    {t("repFixed")}
                  </button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
