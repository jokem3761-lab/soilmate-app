// Helpers for the history graph.
// The ESP32 writes history/<potId>/<unixSeconds> = { moisture, temperature, humidity, light }

export const RANGES = [
  { key: "6h", label: "6 hours", seconds: 6 * 3600 },
  { key: "24h", label: "24 hours", seconds: 24 * 3600 },
  { key: "7d", label: "7 days", seconds: 7 * 24 * 3600 },
];

export function parseHistory(value) {
  if (!value || typeof value !== "object") return [];
  const points = [];
  for (const [key, row] of Object.entries(value)) {
    const t = Number(key);
    if (!Number.isFinite(t) || !row || typeof row !== "object") continue;
    points.push({
      t,
      moisture: typeof row.moisture === "number" ? row.moisture : null,
      temperature: typeof row.temperature === "number" ? row.temperature : null,
      humidity: typeof row.humidity === "number" ? row.humidity : null,
      light: typeof row.light === "number" ? row.light : null,
    });
  }
  points.sort((a, b) => a.t - b.t);
  return points;
}

// Keep at most `max` points so the chart stays fast. The newest point is always kept.
export function downsample(points, max) {
  if (points.length <= max) return points;
  const step = Math.ceil(points.length / max);
  const out = [];
  for (let i = 0; i < points.length; i += step) out.push(points[i]);
  const last = points[points.length - 1];
  if (out[out.length - 1] !== last) out.push(last);
  return out;
}
