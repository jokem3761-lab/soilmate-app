import { useState, useEffect } from "react";
import "./App.css";
import { useSensorData } from "./hooks/useSensorData";

// If no new data arrives for this many seconds, show a "sensor offline" warning
const OFFLINE_AFTER_SECONDS = 120;

// Decide the pet's mood from soil moisture
function getMood(moisture) {
  if (moisture < 30) {
    return { emoji: "🥀", text: "I'm thirsty, please water me 💧", cls: "thirsty" };
  }
  if (moisture > 80) {
    return { emoji: "😵", text: "Too much water! Let me dry out.", cls: "wet" };
  }
  return { emoji: "🌵", text: "I'm happy and healthy!", cls: "happy" };
}

// Turn Unix seconds into a readable Malaysia date and time
function formatDateTime(epochSeconds) {
  return new Date(epochSeconds * 1000).toLocaleString("en-GB", {
    timeZone: "Asia/Kuala_Lumpur",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

// Turn a number of seconds into "5 sec ago", "3 min ago", "2 h ago", "4 days ago"
function formatAge(seconds) {
  if (seconds < 60) return `${seconds} sec ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  const days = Math.floor(seconds / 86400);
  return days === 1 ? "1 day ago" : `${days} days ago`;
}

// One reusable card. We use it 4 times below.
function SensorCard({ icon, label, value, unit }) {
  return (
    <div className="card">
      <div className="card-icon">{icon}</div>
      <div className="card-label">{label}</div>
      <div className="card-value">
        {value}
        <span className="card-unit">{unit}</span>
      </div>
    </div>
  );
}

export default function App() {
  const [potId, setPotId] = useState("pot1");
  const data = useSensorData(potId);

  // "now" in Unix seconds. It refreshes every 5 seconds so "x min ago" stays correct.
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Math.floor(Date.now() / 1000));
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  if (!data) return <p style={{ padding: 16 }}>Loading...</p>;

  const mood = getMood(data.moisture);

  // Time information from the ESP32
  const hasTime = typeof data.lastUpdated === "number" && data.lastUpdated > 0;
  const age = hasTime ? Math.max(0, now - data.lastUpdated) : null;
  const isOffline = hasTime && age > OFFLINE_AFTER_SECONDS;

  return (
    <div className="app">
      <header className="header">
        <h1>🌱 Soilmate</h1>
        <select
          className="pot-select"
          value={potId}
          onChange={(e) => setPotId(e.target.value)}
        >
          <option value="pot1">Pot 1</option>
          <option value="pot2">Pot 2</option>
          <option value="pot3">Pot 3</option>
        </select>
      </header>

      <section className="pet">
        <div className="pet-emoji">{mood.emoji}</div>
        <div className={`banner ${mood.cls}`}>{mood.text}</div>
      </section>

      <section className="grid">
        <SensorCard icon="💧" label="Soil Moisture" value={data.moisture} unit="%" />
        <SensorCard icon="🌡️" label="Temperature" value={data.temperature} unit="°C" />
        <SensorCard icon="☁️" label="Humidity" value={data.humidity} unit="%" />
        <SensorCard icon="☀️" label="Light" value={data.light} unit="lux" />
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
          ⚠️ No new data for {formatAge(age).replace(" ago", "")}. The sensor may be
          offline, so the numbers above could be old.
        </p>
      )}
    </div>
  );
}