// Shared rules. Used by the web app AND by the notification checker (scripts/check-plants.js),
// so the app and the alerts always agree. Keep this file free of React and browser code.

export const POT_IDS = ["pot1", "pot2", "pot3"];

export const METRIC_KEYS = ["moisture", "temperature", "humidity", "light"];

export const METRICS = {
  moisture: { label: "Soil moisture", unit: "%", icon: "💧", lowest: 0, highest: 100 },
  temperature: { label: "Temperature", unit: "°C", icon: "🌡️", lowest: -10, highest: 60 },
  humidity: { label: "Humidity", unit: "%", icon: "☁️", lowest: 0, highest: 100 },
  light: { label: "Light", unit: "lux", icon: "☀️", lowest: 0, highest: 200000 },
};

// Show the "sensor offline" warning in the app after 2 minutes without data
export const OFFLINE_UI_SEC = 120;
// Send an "offline" notification after 30 minutes without data
export const OFFLINE_ALERT_SEC = 30 * 60;

// Do not repeat the same notification more often than this
export const COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours
export const FERTILIZER_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours

export const DEFAULT_CARE = {
  moisture: { min: 30, max: 80 },
  temperature: { min: 15, max: 35 },
  humidity: { min: 30, max: 85 },
  light: { min: 200, max: 30000 },
};

// Starting points only. The user can change every number.
export const PRESETS = {
  succulent: {
    label: "Succulent / cactus",
    fertilizerEveryDays: 60,
    care: {
      moisture: { min: 10, max: 35 },
      temperature: { min: 18, max: 35 },
      humidity: { min: 20, max: 60 },
      light: { min: 1000, max: 30000 },
    },
  },
  tropical: {
    label: "Tropical leafy plant",
    fertilizerEveryDays: 30,
    care: {
      moisture: { min: 40, max: 70 },
      temperature: { min: 20, max: 30 },
      humidity: { min: 50, max: 80 },
      light: { min: 500, max: 10000 },
    },
  },
  herb: {
    label: "Herb",
    fertilizerEveryDays: 21,
    care: {
      moisture: { min: 35, max: 65 },
      temperature: { min: 18, max: 30 },
      humidity: { min: 40, max: 70 },
      light: { min: 2000, max: 30000 },
    },
  },
  custom: {
    label: "Custom",
    fertilizerEveryDays: 30,
    care: DEFAULT_CARE,
  },
};

export const NOTIFY_KEYS = ["moisture", "temperature", "humidity", "light", "fertilizer", "offline"];

export function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

// Today's date in Malaysia time as YYYY-MM-DD
export function todayMY(nowMs = Date.now()) {
  return new Date(nowMs).toLocaleDateString("en-CA", { timeZone: "Asia/Kuala_Lumpur" });
}

// Firebase keys cannot contain . $ # [ ] /
export function tokenKey(token) {
  return String(token).replace(/[.$#[\]/]/g, "_");
}

export function newPlant(potId = "pot1", nowMs = Date.now()) {
  const preset = PRESETS.succulent;
  return {
    name: "",
    type: "succulent",
    potId,
    care: cloneJson(preset.care),
    fertilizer: {
      enabled: false,
      everyDays: preset.fertilizerEveryDays,
      product: "",
      lastDate: todayMY(nowMs),
    },
    notify: {
      enabled: true,
      metrics: {
        moisture: true,
        temperature: true,
        humidity: true,
        light: false, // light changes every night, so it is off by default
        fertilizer: true,
        offline: true,
      },
    },
  };
}

// Returns an object { fieldName: "message" }. Empty object = valid.
export function validatePlant(plant) {
  const errors = {};
  const name = typeof plant.name === "string" ? plant.name.trim() : "";
  if (!name) errors.name = "Please enter a name.";
  else if (name.length > 40) errors.name = "Name is too long (max 40 letters).";

  if (!POT_IDS.includes(plant.potId)) errors.potId = "Please choose a pot.";

  for (const key of METRIC_KEYS) {
    const m = METRICS[key];
    const r = plant.care && plant.care[key];
    const min = r ? r.min : NaN;
    const max = r ? r.max : NaN;
    if (typeof min !== "number" || typeof max !== "number" || !Number.isFinite(min) || !Number.isFinite(max)) {
      errors[key] = `${m.label}: enter both numbers.`;
    } else if (min < m.lowest || max > m.highest) {
      errors[key] = `${m.label}: numbers must be between ${m.lowest} and ${m.highest}.`;
    } else if (min >= max) {
      errors[key] = `${m.label}: the minimum must be smaller than the maximum.`;
    }
  }

  const f = plant.fertilizer;
  if (f && f.enabled) {
    if (!Number.isInteger(f.everyDays) || f.everyDays < 1 || f.everyDays > 365) {
      errors.everyDays = "Fertilizer: enter a whole number of days from 1 to 365.";
    }
    if (typeof f.lastDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(f.lastDate) || Number.isNaN(Date.parse(f.lastDate))) {
      errors.lastDate = "Fertilizer: choose the date it was last fertilized.";
    }
    if (typeof f.product === "string" && f.product.length > 60) {
      errors.product = "Fertilizer name is too long (max 60 letters).";
    }
  }
  return errors;
}

function fmt(n) {
  return String(Number(Number(n).toFixed(1)));
}

const MESSAGES = {
  moisture: {
    low: (n, v, l) => `${n} is thirsty: soil moisture is ${fmt(v)}% (minimum ${fmt(l)}%). Please water it.`,
    high: (n, v, l) => `${n} is too wet: soil moisture is ${fmt(v)}% (maximum ${fmt(l)}%). Let it dry out.`,
  },
  temperature: {
    low: (n, v, l) => `${n} is too cold: ${fmt(v)}°C (minimum ${fmt(l)}°C).`,
    high: (n, v, l) => `${n} is too hot: ${fmt(v)}°C (maximum ${fmt(l)}°C).`,
  },
  humidity: {
    low: (n, v, l) => `${n}: the air is too dry, humidity ${fmt(v)}% (minimum ${fmt(l)}%).`,
    high: (n, v, l) => `${n}: the air is too humid, ${fmt(v)}% (maximum ${fmt(l)}%).`,
  },
  light: {
    low: (n, v, l) => `${n} needs more light: ${fmt(v)} lux (minimum ${fmt(l)} lux).`,
    high: (n, v, l) => `${n} gets too much light: ${fmt(v)} lux (maximum ${fmt(l)} lux).`,
  },
};

// Compare one sensor reading with the plant's care ranges.
// Returns a list of problems. An empty list means everything is fine.
export function evaluateReading(plant, reading) {
  const issues = [];
  if (!plant || !reading) return issues;
  const name = plant.name || "Your plant";
  for (const metric of METRIC_KEYS) {
    const value = reading[metric];
    const range = plant.care && plant.care[metric];
    if (typeof value !== "number" || !Number.isFinite(value) || !range) continue;
    if (typeof range.min !== "number" || typeof range.max !== "number") continue;
    const m = METRICS[metric];
    let level = null;
    let limit = null;
    if (value < range.min) {
      level = "low";
      limit = range.min;
    } else if (value > range.max) {
      level = "high";
      limit = range.max;
    }
    if (!level) continue;
    issues.push({
      key: `${metric}-${level}`,
      metric,
      level,
      value,
      limit,
      message: MESSAGES[metric][level](name, value, limit),
      short: `${m.icon} ${m.label} ${fmt(value)}${m.unit} (${level === "low" ? "min" : "max"} ${fmt(limit)})`,
    });
  }
  return issues;
}

export function fertilizerStatus(plant, nowMs = Date.now()) {
  const f = plant && plant.fertilizer;
  if (!f || !f.enabled) return { enabled: false, due: false };
  const every = Number(f.everyDays);
  if (!Number.isFinite(every) || every < 1) return { enabled: true, due: false };
  if (typeof f.lastDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(f.lastDate)) {
    return { enabled: true, due: false, unknown: true };
  }
  const last = Date.parse(`${f.lastDate}T00:00:00+08:00`);
  if (!Number.isFinite(last)) return { enabled: true, due: false, unknown: true };
  const daysSince = Math.floor((nowMs - last) / 86400000);
  return { enabled: true, due: daysSince >= every, daysSince, daysLeft: every - daysSince };
}

export function isOffline(lastUpdatedSec, nowMs, limitSec) {
  if (typeof lastUpdatedSec !== "number" || !Number.isFinite(lastUpdatedSec) || lastUpdatedSec <= 0) return false;
  return Math.floor(nowMs / 1000) - lastUpdatedSec > limitSec;
}

// Everything that should trigger a NOTIFICATION right now for one plant.
// Respects the plant's notification switches. Used by scripts/check-plants.js.
export function collectAlerts(plant, reading, nowMs = Date.now()) {
  const alerts = [];
  if (!plant || !plant.notify || plant.notify.enabled === false) return alerts;
  // A switch counts as ON unless it is explicitly false
  const metrics = plant.notify.metrics || {};
  const on = (key) => metrics[key] !== false;
  const name = plant.name || "Your plant";

  if (reading) {
    if (isOffline(reading.lastUpdated, nowMs, OFFLINE_ALERT_SEC)) {
      if (on("offline")) {
        alerts.push({
          key: "offline",
          metric: "offline",
          message: `${name}: no sensor data for over 30 minutes. Check that the pot is powered and on Wi-Fi.`,
        });
      }
    } else {
      for (const issue of evaluateReading(plant, reading)) {
        if (on(issue.metric)) alerts.push(issue);
      }
    }
  }

  const fert = fertilizerStatus(plant, nowMs);
  if (fert.due && on("fertilizer")) {
    const product = plant.fertilizer && plant.fertilizer.product ? ` (${plant.fertilizer.product})` : "";
    alerts.push({
      key: "fertilizer",
      metric: "fertilizer",
      message: `${name} is due for fertilizer${product}. Last fertilized ${fert.daysSince} days ago.`,
    });
  }
  return alerts;
}

export function cooldownFor(alert) {
  return alert.key === "fertilizer" ? FERTILIZER_COOLDOWN_MS : COOLDOWN_MS;
}

// Mood of the digital pet, based on soil moisture and the plant's moisture range
export function getMood(moisture, care = DEFAULT_CARE) {
  if (typeof moisture !== "number" || !Number.isFinite(moisture)) {
    return { emoji: "🌱", text: "Waiting for sensor data...", cls: "happy" };
  }
  const range = (care && care.moisture) || DEFAULT_CARE.moisture;
  if (moisture < range.min) {
    return { emoji: "🥀", text: "I'm thirsty, please water me 💧", cls: "thirsty" };
  }
  if (moisture > range.max) {
    return { emoji: "😵", text: "Too much water! Let me dry out.", cls: "wet" };
  }
  return { emoji: "🌵", text: "I'm happy and healthy!", cls: "happy" };
}
