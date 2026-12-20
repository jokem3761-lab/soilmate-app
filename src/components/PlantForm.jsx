import { useState } from "react";
import {
  METRIC_KEYS,
  METRICS,
  NOTIFY_KEYS,
  POT_IDS,
  PRESETS,
  cloneJson,
  newPlant,
  todayMY,
  validatePlant,
} from "../lib/careRules";

const NOTIFY_LABELS = {
  moisture: "💧 Soil moisture (watering)",
  temperature: "🌡️ Temperature",
  humidity: "☁️ Humidity",
  light: "☀️ Light (can trigger every night)",
  fertilizer: "🧴 Fertilizer reminder",
  offline: "📡 Sensor offline",
};

// Plant -> form values (numbers become text so the user can type freely)
function toForm(plant) {
  const care = {};
  for (const key of METRIC_KEYS) {
    const r = (plant.care && plant.care[key]) || {};
    care[key] = { min: r.min === undefined ? "" : String(r.min), max: r.max === undefined ? "" : String(r.max) };
  }
  const f = plant.fertilizer || {};
  const metrics = (plant.notify && plant.notify.metrics) || {};
  const notifyMetrics = {};
  for (const key of NOTIFY_KEYS) notifyMetrics[key] = metrics[key] !== false;
  return {
    id: plant.id,
    createdAt: plant.createdAt,
    name: plant.name || "",
    type: plant.type || "custom",
    potId: plant.potId || "pot1",
    care,
    fertilizer: {
      enabled: !!f.enabled,
      everyDays: f.everyDays === undefined ? "30" : String(f.everyDays),
      product: f.product || "",
      lastDate: f.lastDate || todayMY(),
    },
    notify: { enabled: !plant.notify || plant.notify.enabled !== false, metrics: notifyMetrics },
  };
}

function toNumber(text) {
  if (typeof text !== "string" || text.trim() === "") return NaN;
  return Number(text);
}

// Form values -> plant (text becomes numbers)
function fromForm(form) {
  const care = {};
  for (const key of METRIC_KEYS) {
    care[key] = { min: toNumber(form.care[key].min), max: toNumber(form.care[key].max) };
  }
  const plant = {
    name: form.name.trim(),
    type: form.type,
    potId: form.potId,
    care,
    fertilizer: {
      enabled: form.fertilizer.enabled,
      everyDays: toNumber(form.fertilizer.everyDays),
      product: form.fertilizer.product.trim(),
      lastDate: form.fertilizer.lastDate,
    },
    notify: { enabled: form.notify.enabled, metrics: { ...form.notify.metrics } },
  };
  if (form.id) plant.id = form.id;
  if (form.createdAt) plant.createdAt = form.createdAt;
  return plant;
}

export default function PlantForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState(() => toForm(initial || newPlant()));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const update = (changes) => setForm((f) => ({ ...f, ...changes }));

  function applyPreset(type) {
    if (type === "custom") {
      update({ type }); // keep the numbers the user already typed
      return;
    }
    const preset = PRESETS[type];
    const next = toForm({ ...fromForm(form), type, care: cloneJson(preset.care) });
    next.fertilizer.everyDays = String(preset.fertilizerEveryDays);
    setForm({ ...next, id: form.id, createdAt: form.createdAt });
  }

  function setRange(key, side, value) {
    setForm((f) => ({ ...f, care: { ...f.care, [key]: { ...f.care[key], [side]: value } } }));
  }

  async function submit(e) {
    e.preventDefault();
    const plant = fromForm(form);
    const found = validatePlant(plant);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    setSaveError("");
    try {
      await onSave(plant);
    } catch (error) {
      setSaveError(`Could not save: ${error.message}`);
      setSaving(false);
    }
  }

  return (
    <form className="panel" onSubmit={submit} noValidate>
      <h2>{form.id ? "Edit plant" : "Add a plant"}</h2>

      <label className="field">
        <span>Plant name</span>
        <input
          type="text"
          value={form.name}
          maxLength={40}
          placeholder="e.g. My cactus"
          onChange={(e) => update({ name: e.target.value })}
        />
        {errors.name && <em className="field-error">{errors.name}</em>}
      </label>

      <label className="field">
        <span>Plant type (fills in the numbers below)</span>
        <select value={form.type} onChange={(e) => applyPreset(e.target.value)}>
          {Object.entries(PRESETS).map(([key, p]) => (
            <option key={key} value={key}>
              {p.label}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>Which pot is it in?</span>
        <select value={form.potId} onChange={(e) => update({ potId: e.target.value })}>
          {POT_IDS.map((id) => (
            <option key={id} value={id}>
              {id.replace("pot", "Pot ")}
            </option>
          ))}
        </select>
        {errors.potId && <em className="field-error">{errors.potId}</em>}
      </label>

      <h3>Healthy ranges</h3>
      <p className="hint">The pet and the alerts use these numbers. Change them to match your plant.</p>
      {METRIC_KEYS.map((key) => (
        <div className="field" key={key}>
          <span>
            {METRICS[key].icon} {METRICS[key].label} ({METRICS[key].unit})
          </span>
          <div className="range-row">
            <input
              type="text"
              inputMode="decimal"
              aria-label={`${METRICS[key].label} minimum`}
              value={form.care[key].min}
              onChange={(e) => setRange(key, "min", e.target.value)}
            />
            <b>to</b>
            <input
              type="text"
              inputMode="decimal"
              aria-label={`${METRICS[key].label} maximum`}
              value={form.care[key].max}
              onChange={(e) => setRange(key, "max", e.target.value)}
            />
          </div>
          {errors[key] && <em className="field-error">{errors[key]}</em>}
        </div>
      ))}

      <h3>🧴 Nutrition (fertilizer)</h3>
      <p className="hint">The pot cannot measure nutrients, so this is a reminder schedule.</p>
      <label className="check">
        <input
          type="checkbox"
          checked={form.fertilizer.enabled}
          onChange={(e) => update({ fertilizer: { ...form.fertilizer, enabled: e.target.checked } })}
        />
        Remind me to fertilize
      </label>
      {form.fertilizer.enabled && (
        <>
          <label className="field">
            <span>Fertilizer name (optional)</span>
            <input
              type="text"
              value={form.fertilizer.product}
              maxLength={60}
              placeholder="e.g. NPK 10-10-10, half strength"
              onChange={(e) => update({ fertilizer: { ...form.fertilizer, product: e.target.value } })}
            />
            {errors.product && <em className="field-error">{errors.product}</em>}
          </label>
          <label className="field">
            <span>Fertilize every (days)</span>
            <input
              type="text"
              inputMode="numeric"
              value={form.fertilizer.everyDays}
              onChange={(e) => update({ fertilizer: { ...form.fertilizer, everyDays: e.target.value } })}
            />
            {errors.everyDays && <em className="field-error">{errors.everyDays}</em>}
          </label>
          <label className="field">
            <span>Last fertilized on</span>
            <input
              type="date"
              value={form.fertilizer.lastDate}
              onChange={(e) => update({ fertilizer: { ...form.fertilizer, lastDate: e.target.value } })}
            />
            {errors.lastDate && <em className="field-error">{errors.lastDate}</em>}
          </label>
        </>
      )}

      <h3>🔔 Notifications for this plant</h3>
      <label className="check">
        <input
          type="checkbox"
          checked={form.notify.enabled}
          onChange={(e) => update({ notify: { ...form.notify, enabled: e.target.checked } })}
        />
        Send me notifications
      </label>
      {form.notify.enabled &&
        NOTIFY_KEYS.map((key) => (
          <label className="check sub" key={key}>
            <input
              type="checkbox"
              checked={form.notify.metrics[key]}
              onChange={(e) =>
                update({ notify: { ...form.notify, metrics: { ...form.notify.metrics, [key]: e.target.checked } } })
              }
            />
            {NOTIFY_LABELS[key]}
          </label>
        ))}

      {saveError && <p className="error-msg">{saveError}</p>}

      <div className="button-row">
        <button type="submit" className="btn primary" disabled={saving}>
          {saving ? "Saving..." : "Save plant"}
        </button>
        <button type="button" className="btn" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  );
}
