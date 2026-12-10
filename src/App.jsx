import { useState } from "react";
import "./App.css";
import { useSensorData } from "./hooks/useSensorData";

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

  if (!data) return <p style={{ padding: 16 }}>Loading...</p>;

  const mood = getMood(data.moisture);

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

      <p className="updated">Last updated: just now</p>
    </div>
  );
}