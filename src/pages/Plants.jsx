import { useState } from "react";
import PlantForm from "../components/PlantForm";
import { METRIC_KEYS, METRICS, PRESETS, fertilizerStatus } from "../lib/careRules";
import { deletePlant, markFertilizedToday, savePlant } from "../lib/plantsApi";

export default function Plants({ user, plants, loading, error, openPlant, goAccount }) {
  const [editing, setEditing] = useState(null); // null = list, {} = new plant, plant = edit
  const [message, setMessage] = useState("");

  if (user === undefined) return <p className="status-msg">Loading...</p>;
  if (!user) {
    return (
      <div className="panel">
        <h2>My plants</h2>
        <p>Sign in to create plant profiles with your own care settings and notifications.</p>
        <button className="btn primary" onClick={goAccount}>
          Go to Account
        </button>
      </div>
    );
  }

  if (editing) {
    return (
      <PlantForm
        initial={editing.id || editing.name ? editing : null}
        onCancel={() => setEditing(null)}
        onSave={async (plant) => {
          const id = await savePlant(user.uid, plant);
          setEditing(null);
          setMessage(plant.id ? "Plant updated." : "Plant added.");
          if (!plant.id) openPlant(id);
        }}
      />
    );
  }

  async function remove(plant) {
    if (!window.confirm(`Delete "${plant.name}"? This cannot be undone.`)) return;
    try {
      await deletePlant(user.uid, plant.id);
      setMessage("Plant deleted.");
    } catch (e) {
      setMessage(`Could not delete: ${e.message}`);
    }
  }

  async function fertilized(plant) {
    try {
      await markFertilizedToday(user.uid, plant.id);
      setMessage(`Saved: ${plant.name} was fertilized today.`);
    } catch (e) {
      setMessage(`Could not save: ${e.message}`);
    }
  }

  return (
    <>
      <div className="row-between">
        <h2>My plants</h2>
        <button className="btn primary" onClick={() => setEditing({})}>
          + Add plant
        </button>
      </div>

      {message && <p className="success-msg">{message}</p>}
      {error && (
        <p className="error-msg">
          Could not load your plants: {error}. If it says "permission denied", the new database rules have not been
          published yet.
        </p>
      )}
      {loading && <p className="status-msg">Loading...</p>}
      {!loading && !error && plants.length === 0 && (
        <p className="status-msg">No plants yet. Tap "+ Add plant" to create your first profile.</p>
      )}

      {plants.map((plant) => {
        const fert = fertilizerStatus(plant);
        return (
          <div className="panel plant-card" key={plant.id}>
            <h3>{plant.name}</h3>
            <p className="hint">
              {(PRESETS[plant.type] || PRESETS.custom).label} · {plant.potId.replace("pot", "Pot ")} ·{" "}
              {plant.notify && plant.notify.enabled === false ? "Notifications off" : "Notifications on"}
            </p>
            <ul className="ranges">
              {METRIC_KEYS.map((key) => (
                <li key={key}>
                  {METRICS[key].icon} {plant.care && plant.care[key] ? `${plant.care[key].min} to ${plant.care[key].max}` : "-"}{" "}
                  {METRICS[key].unit}
                </li>
              ))}
              {fert.enabled && (
                <li>
                  🧴 Every {plant.fertilizer.everyDays} days
                  {fert.due ? " (due now)" : typeof fert.daysLeft === "number" ? ` (in ${fert.daysLeft} days)` : ""}
                </li>
              )}
            </ul>
            <div className="button-row">
              <button className="btn primary" onClick={() => openPlant(plant.id)}>
                View
              </button>
              <button className="btn" onClick={() => setEditing(plant)}>
                Edit
              </button>
              {fert.enabled && (
                <button className="btn" onClick={() => fertilized(plant)}>
                  Fertilized today
                </button>
              )}
              <button className="btn danger" onClick={() => remove(plant)}>
                Delete
              </button>
            </div>
          </div>
        );
      })}
    </>
  );
}
