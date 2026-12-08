"use client";

import { useEffect } from "react";
import type { Simulation } from "@/lib/api";
import type { T } from "@/lib/i18n";

const clock = (h: number) => `${Math.floor(h + 1e-6)}:${String(Math.round((h % 1) * 60) % 60).padStart(2, "0")}`;

/** Rain bars with a scrubber underneath. Dragging it moves the water on the map. */
export default function Timeline({
  sim,
  frame,
  playing,
  t,
  onFrame,
  onPlaying,
}: {
  sim: Simulation;
  frame: number;
  playing: boolean;
  t: T;
  onFrame: (f: number) => void;
  onPlaying: (p: boolean) => void;
}) {
  const { frames, frameHours, rainByFrame } = sim.summary;
  const max = Math.max(...rainByFrame);
  const last = frames - 1;

  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => (frame >= last ? onPlaying(false) : onFrame(frame + 1)), frame === 0 ? 400 : 170);
    return () => clearTimeout(id);
  }, [playing, frame, last, onFrame, onPlaying]);

  const toggle = () => {
    if (!playing && frame >= last) onFrame(0);
    onPlaying(!playing);
  };
  const now = (frame + 1) * frameHours;

  return (
    <div className="timeline">
      <button className="play" onClick={toggle} aria-label={playing ? t("pause") : t("play")}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          {playing ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" /> : <path d="M8 4.5v15l12-7.5z" />}
        </svg>
      </button>
      <div className="track">
        <div className="bars" aria-hidden="true">
          {rainByFrame.map((mm, i) => (
            <span key={i} className={i <= frame ? "on" : ""} style={{ height: `${max ? (mm / max) * 100 : 0}%` }} />
          ))}
          <em style={{ left: `${(sim.storm.hours / (frames * frameHours)) * 100}%` }}>{t("rainOver")}</em>
        </div>
        <input
          type="range"
          min={0}
          max={last}
          value={frame}
          aria-label={t("time")}
          aria-valuetext={`${clock(now)} ${t("hours")}`}
          onChange={(e) => {
            onPlaying(false);
            onFrame(+e.target.value);
          }}
        />
      </div>
      <output>
        {clock(now)}
        <small>{t("hours")}</small>
      </output>
    </div>
  );
}
