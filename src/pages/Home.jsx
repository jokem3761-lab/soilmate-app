import { useSensorData } from "../hooks/useSensorData";
import { useNow } from "../hooks/useNow";
import {
  DEFAULT_CARE,
  OFFLINE_UI_SEC,
  evaluateReading,
  fertilizerStatus,
  getMood,
} from "../lib/careRules";
import { formatAge, formatDateTime } from "../lib/format";

function SensorCard({ icon, label, value, unit, warn }) {
  return (
    <div className={`card${warn ? " card-warn" : ""}`}>
      <div className="card-icon">{icon}</div>
      <div className="card-label">{label}</div>
      <div className="card-value">
        {value}
        <span className="card-unit">{unit}</span>
      </div>
    </div>
  );
}

export default function Home({ potId, plant }) {
  const data = useSensorData(potId);
  const now = useNow(5000);

  if (data === undefined) return <p className="status-msg">Loading...</p>;
  if (data === null) {
    return (
      <p className="status-msg">
        No data from {potId.replace("pot", "Pot ")} yet. Once the sensor uploads a reading, it will appear here.
      </p>
    );
  }

  const care = plant ? plant.care : DEFAULT_CARE;
  const mood = getMood(data.moisture, care);
  const issues = plant ? evaluateReading(plant, data) : [];
  const flagged = new Set(issues.map((i) => i.metric));
  const fert = plant ? fertilizerStatus(plant) : { enabled: false, due: false };

  const hasTime = typeof data.lastUpdated === "number" && data.lastUpdated > 0;
  const age = hasTime ? Math.max(0, now - data.lastUpdated) : null;
  const isOffline = hasTime && age > OFFLINE_UI_SEC;

  return (
    <>
      {plant && <h2 className="plant-title">{plant.name}</h2>}

      <section className="pet">
        <div className="pet-emoji">{mood.emoji}</div>
        <div className={`banner ${mood.cls}`}>{mood.text}</div>
      </section>

      {plant && (issues.length > 0 || fert.enabled) && (
        <section className="chips">
          {issues.map((issue) => (
            <span key={issue.key} className="chip chip-warn">
              {issue.short}
            </span>
          ))}
          {fert.enabled && fert.due && <span className="chip chip-warn">🧴 Fertilizer due</span>}
          {fert.enabled && !fert.due && typeof fert.daysLeft === "number" && (
            <span className="chip">🧴 Fertilizer in {fert.daysLeft} day{fert.daysLeft === 1 ? "" : "s"}</span>
          )}
        </section>
      )}

      <section className="grid">
        <SensorCard icon="💧" label="Soil Moisture" value={data.moisture} unit="%" warn={flagged.has("moisture")} />
        <SensorCard icon="🌡️" label="Temperature" value={data.temperature} unit="°C" warn={flagged.has("temperature")} />
        <SensorCard icon="☁️" label="Humidity" value={data.humidity} unit="%" warn={flagged.has("humidity")} />
        <SensorCard icon="☀️" label="Light" value={data.light} unit="lux" warn={flagged.has("light")} />
      </section>

      {hasTime ? (
        <p className="updated">
          Last updated: {formatDateTime(data.lastUpdated)} ({formatAge(age)})
        </p>
      ) : (
        <p className="updated">No time received from the sensor yet</p>
      )}

      {isOffline && (
        <p className="offline-note">
          ⚠️ No new data for {formatAge(age).replace(" ago", "")}. The sensor may be offline, so the numbers above could
          be old.
        </p>
      )}
    </>
  );
}
