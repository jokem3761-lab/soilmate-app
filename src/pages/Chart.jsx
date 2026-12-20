import { useState, useMemo } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceArea,
} from "recharts";
import { useHistory } from "../hooks/useHistory";
import { METRIC_KEYS, METRICS } from "../lib/careRules";
import { RANGES, downsample } from "../lib/history";
import { formatDateTime, formatTick } from "../lib/format";

const COLORS = { moisture: "#1e88e5", temperature: "#e53935", humidity: "#00897b", light: "#f9a825" };

function MetricChart({ metric, points, range, withDate }) {
  const m = METRICS[metric];
  const fixedDomain = metric === "moisture" || metric === "humidity";
  return (
    <div className="chart-card">
      <h3>
        {m.icon} {m.label} ({m.unit})
      </h3>
      <ResponsiveContainer width="100%" height={180}>
        <LineChart data={points} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
          {range && (
            <ReferenceArea y1={range.min} y2={range.max} fill="#66bb6a" fillOpacity={0.15} ifOverflow="hidden" />
          )}
          <XAxis
            dataKey="t"
            type="number"
            domain={["dataMin", "dataMax"]}
            tickCount={4}
            tickFormatter={(t) => formatTick(t, withDate)}
            fontSize={11}
          />
          <YAxis domain={fixedDomain ? [0, 100] : ["auto", "auto"]} fontSize={11} width={48} />
          <Tooltip
            labelFormatter={(t) => formatDateTime(t)}
            formatter={(value) => [`${value} ${m.unit}`, m.label]}
          />
          <Line
            type="monotone"
            dataKey={metric}
            stroke={COLORS[metric]}
            strokeWidth={2}
            dot={false}
            connectNulls
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function Chart({ potId, plant }) {
  const [rangeKey, setRangeKey] = useState("24h");
  const range = RANGES.find((r) => r.key === rangeKey) || RANGES[1];
  const { points, loading, error } = useHistory(potId, range.seconds);
  const shown = useMemo(() => downsample(points, 300), [points]);

  return (
    <>
      <h2 className="plant-title">{plant ? plant.name : potId.replace("pot", "Pot ")} history</h2>

      <div className="segmented">
        {RANGES.map((r) => (
          <button
            key={r.key}
            className={r.key === rangeKey ? "active" : ""}
            onClick={() => setRangeKey(r.key)}
          >
            {r.label}
          </button>
        ))}
      </div>

      {loading && <p className="status-msg">Loading...</p>}
      {error && <p className="error-msg">Could not load history: {error}</p>}
      {!loading && !error && shown.length < 2 && (
        <p className="status-msg">
          Not enough history yet. The pot saves one reading about every 5 minutes, so check back soon.
        </p>
      )}
      {!loading &&
        !error &&
        shown.length >= 2 &&
        METRIC_KEYS.map((metric) => (
          <MetricChart
            key={metric}
            metric={metric}
            points={shown}
            range={plant && plant.care ? plant.care[metric] : null}
            withDate={range.seconds > 24 * 3600}
          />
        ))}
      {plant && shown.length >= 2 && <p className="hint">The green band is the healthy range for {plant.name}.</p>}
    </>
  );
}
