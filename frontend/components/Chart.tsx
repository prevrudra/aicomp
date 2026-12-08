"use client";

import { useEffect, useRef, useState } from "react";

export type Series = { name: string; colour: string; points: [number, number][]; dots?: boolean };

const M = { left: 40, right: 14, top: 12, bottom: 40 };

/** Line chart with one scale, a crosshair tooltip and direct labels at the line ends. */
export default function Chart({
  series,
  xLabel,
  yLabel,
  xMax,
  yMax,
  xTicks,
  yTicks,
  threshold,
  height = 260,
  label,
}: {
  series: Series[];
  xLabel: string;
  yLabel: string;
  xMax: number;
  yMax: number;
  xTicks: number[];
  yTicks: number[];
  threshold?: { y: number; text: string };
  height?: number;
  label: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);
  const w = width - M.left - M.right,
    h = height - M.top - M.bottom;
  const X = (v: number) => M.left + (v / xMax) * w,
    Y = (v: number) => M.top + h - (Math.min(v, yMax) / yMax) * h;
  const nearest = (s: Series, x: number) =>
    s.points.reduce((a, b) => (Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a));
  const at = hover === null ? null : nearest(series[0], hover)[0];

  return (
    <div className="chart" ref={box}>
      <div className="legend">
        {series.map((s) => (
          <span key={s.name}>
            <i style={{ background: s.colour }} className={s.dots ? "dot" : ""} />
            {s.name}
          </span>
        ))}
      </div>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={label}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const v = ((e.clientX - r.left - M.left) / w) * xMax;
            setHover(v >= 0 && v <= xMax ? v : null);
          }}
          onPointerLeave={() => setHover(null)}
        >
          {yTicks.map((v) => (
            <g key={v}>
              <line x1={M.left} x2={width - M.right} y1={Y(v)} y2={Y(v)} className="grid" />
              <text x={M.left - 8} y={Y(v) + 4} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          {xTicks.map((v) => (
            <text key={v} x={X(v)} y={height - 22} textAnchor="middle">
              {v}
            </text>
          ))}
          <text x={width - M.right} y={height - 4} textAnchor="end" className="axis">
            {xLabel}
          </text>
          <text x={M.left} y={height - 4} className="axis">
            {yLabel}
          </text>
          {threshold && (
            <g>
              <line x1={M.left} x2={width - M.right} y1={Y(threshold.y)} y2={Y(threshold.y)} className="threshold" />
              <text x={M.left + 6} y={Y(threshold.y) - 6}>
                {threshold.text}
              </text>
            </g>
          )}
          {series.map((s) =>
            s.dots ? (
              s.points.map(([x, y]) => <circle key={x} cx={X(x)} cy={Y(y)} r={4.5} fill={s.colour} className="ring" />)
            ) : (
              <polyline
                key={s.name}
                points={s.points.map(([x, y]) => `${X(x)},${Y(y)}`).join(" ")}
                fill="none"
                stroke={s.colour}
                strokeWidth={2}
                strokeLinejoin="round"
              />
            ),
          )}
          {at !== null && <line x1={X(at)} x2={X(at)} y1={M.top} y2={M.top + h} className="cross" />}
          {at !== null &&
            series.map((s) => {
              const p = nearest(s, at);
              return <circle key={s.name} cx={X(p[0])} cy={Y(p[1])} r={4.5} fill={s.colour} className="ring" />;
            })}
        </svg>
      )}
      {at !== null && (
        <div className="tip" style={{ left: Math.min(Math.max(X(at), 80), width - 80) }}>
          <b>
            {xLabel}: {Math.round(at * 10) / 10}
          </b>
          {series.map((s) => (
            <span key={s.name}>
              <i style={{ background: s.colour }} />
              {s.name}: {Math.round(nearest(s, at)[1])}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
