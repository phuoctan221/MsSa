import React, { useMemo, useState } from "react";

const compact = (n) => {
  const v = Number(n) || 0;
  if (v >= 1e9) return (v / 1e9).toFixed(1).replace(/\.0$/, "") + "B";
  if (v >= 1e6) return (v / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
  if (v >= 1e3) return (v / 1e3).toFixed(1).replace(/\.0$/, "") + "K";
  return String(v);
};
const full = (n) => (Number(n) || 0).toLocaleString("vi-VN");

export function LineChart({ data = [], series = [], height = 250 }) {
  const [hidden, setHidden] = useState([]);
  const [hover, setHover] = useState(null);
  const active = series.filter((s) => !hidden.includes(s.key));
  const W = 760;
  const H = height;
  const P = { l: 48, r: 18, t: 18, b: 34 };
  const plotW = W - P.l - P.r;
  const plotH = H - P.t - P.b;
  const max = Math.max(
    1,
    ...data.flatMap((row) =>
      active.map((s) => Number(row[s.key]) || 0),
    ),
  );
  const x = (i) =>
    data.length <= 1 ? P.l + plotW / 2 : P.l + (i * plotW) / (data.length - 1);
  const y = (v) => P.t + plotH - ((Number(v) || 0) / max) * plotH;
  const step = data.length > 1 ? plotW / (data.length - 1) : plotW;

  return (
    <div className="chart-block">
      <div className="chart-legend">
        {series.map((s) => (
          <button
            key={s.key}
            type="button"
            className={
              "legend-item" + (hidden.includes(s.key) ? " muted" : "")
            }
            onClick={() =>
              setHidden((v) =>
                v.includes(s.key)
                  ? v.filter((key) => key !== s.key)
                  : [...v, s.key],
              )
            }
          >
            <i style={{ background: s.color }} /> {s.label}
          </button>
        ))}
      </div>
      <div className="chart-canvas">
        <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img">
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => (
            <g key={ratio}>
              <line
                x1={P.l}
                x2={W - P.r}
                y1={P.t + plotH * ratio}
                y2={P.t + plotH * ratio}
                className="chart-gridline"
              />
              <text x={P.l - 8} y={P.t + plotH * ratio + 4} className="chart-axis">
                {compact(max * (1 - ratio))}
              </text>
            </g>
          ))}
          {active.map((s) => (
            <g key={s.key}>
              <polyline
                fill="none"
                stroke={s.color}
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={data
                  .map((row, i) => `${x(i)},${y(row[s.key])}`)
                  .join(" ")}
              />
              {data.map((row, i) => (
                <circle
                  key={row.key + "-" + i}
                  cx={x(i)}
                  cy={y(row[s.key])}
                  r={hover === i ? 5 : 3}
                  fill="#fff"
                  stroke={s.color}
                  strokeWidth="2"
                />
              ))}
            </g>
          ))}
          {data.map((row, i) => (
            <rect
              key={"hit-" + row.key}
              x={Math.max(P.l, x(i) - step / 2)}
              y={P.t}
              width={step}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            />
          ))}
          {data.map((row, i) =>
            i % Math.max(1, Math.ceil(data.length / 8)) === 0 ||
            i === data.length - 1 ? (
              <text
                key={"label-" + row.key}
                x={x(i)}
                y={H - 10}
                textAnchor="middle"
                className="chart-axis"
              >
                {row.label}
              </text>
            ) : null,
          )}
        </svg>
        {hover !== null && data[hover] && (
          <div
            className="chart-tooltip"
            style={{ left: `${(x(hover) / W) * 100}%` }}
          >
            <b>{data[hover].label}</b>
            {active.map((s) => (
              <span key={s.key}>
                <i style={{ background: s.color }} />
                {s.label}: <strong>{full(data[hover][s.key])}</strong>
              </span>
            ))}
          </div>
        )}
      </div>
      {!data.length && <div className="chart-empty">Chưa có dữ liệu</div>}
    </div>
  );
}

export function BarChart({ data = [], color = "#2563eb", height = 250 }) {
  const [hover, setHover] = useState(null);
  const W = 760;
  const H = height;
  const P = { l: 42, r: 14, t: 18, b: 42 };
  const plotW = W - P.l - P.r;
  const plotH = H - P.t - P.b;
  const max = Math.max(1, ...data.map((d) => Number(d.value) || 0));
  const slot = plotW / Math.max(1, data.length);
  const barW = Math.min(52, slot * 0.62);

  return (
    <div className="chart-block">
      <div className="chart-canvas">
        <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img">
          {[0, 0.5, 1].map((ratio) => (
            <g key={ratio}>
              <line
                x1={P.l}
                x2={W - P.r}
                y1={P.t + plotH * ratio}
                y2={P.t + plotH * ratio}
                className="chart-gridline"
              />
              <text x={P.l - 8} y={P.t + plotH * ratio + 4} className="chart-axis">
                {compact(max * (1 - ratio))}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const h = ((Number(d.value) || 0) / max) * plotH;
            const bx = P.l + i * slot + (slot - barW) / 2;
            return (
              <g key={d.label + "-" + i}>
                <rect
                  x={bx}
                  y={P.t + plotH - h}
                  width={barW}
                  height={Math.max(h, 1)}
                  rx="6"
                  fill={color}
                  opacity={hover === null || hover === i ? 1 : 0.45}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                />
                <text
                  x={bx + barW / 2}
                  y={H - 12}
                  textAnchor="middle"
                  className="chart-axis"
                >
                  {d.label.length > 12 ? d.label.slice(0, 11) + "…" : d.label}
                </text>
              </g>
            );
          })}
        </svg>
        {hover !== null && data[hover] && (
          <div
            className="chart-tooltip"
            style={{ left: `${((P.l + hover * slot + slot / 2) / W) * 100}%` }}
          >
            <b>{data[hover].label}</b>
            <span>
              Số lượng: <strong>{full(data[hover].value)}</strong>
            </span>
          </div>
        )}
      </div>
      {!data.length && <div className="chart-empty">Chưa có dữ liệu</div>}
    </div>
  );
}

const COLORS = ["#2563eb", "#7c3aed", "#0891b2", "#ea580c", "#16a34a", "#e11d48"];
const R = 70;
const C = 2 * Math.PI * R;

export function DonutChart({ data = [] }) {
  const [hover, setHover] = useState(null);
  const total = useMemo(
    () => data.reduce((sum, d) => sum + (Number(d.value) || 0), 0),
    [data],
  );
  let offset = 0;
  const segments = data.map((d, i) => {
    const value = Math.max(0, Number(d.value) || 0);
    const pct = total ? value / total : 0;
    const segment = {
      ...d,
      value,
      pct,
      offset,
      color: d.color || COLORS[i % COLORS.length],
    };
    offset += pct;
    return segment;
  });
  const active = hover !== null ? segments[hover] : null;

  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 200 200" className="donut-svg" role="img">
        <circle
          cx="100"
          cy="100"
          r={R}
          fill="none"
          stroke="#eef2f7"
          strokeWidth="24"
        />
        {segments.map((s, i) => (
          <circle
            key={s.label + "-" + i}
            cx="100"
            cy="100"
            r={R}
            fill="none"
            stroke={s.color}
            strokeWidth={hover === i ? 30 : 24}
            strokeDasharray={`${s.pct * C} ${C}`}
            strokeDashoffset={-s.offset * C}
            transform="rotate(-90 100 100)"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          >
            <title>{`${s.label}: ${full(s.value)}`}</title>
          </circle>
        ))}
        <text x="100" y="95" textAnchor="middle" className="donut-value">
          {active ? full(active.value) : full(total)}
        </text>
        <text x="100" y="117" textAnchor="middle" className="donut-label">
          {active ? active.label : "Tổng"}
        </text>
      </svg>
      <div className="donut-legend">
        {segments.map((s, i) => (
          <div
            key={s.label + "-" + i}
            className={"donut-legend-row" + (hover === i ? " active" : "")}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          >
            <i style={{ background: s.color }} />
            <span>{s.label}</span>
            <b>{Math.round(s.pct * 100)}%</b>
          </div>
        ))}
        {!segments.length && <div className="chart-empty">Chưa có dữ liệu</div>}
      </div>
    </div>
  );
}
