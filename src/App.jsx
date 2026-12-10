import "./App.css";

// Fake data for now. Later this will come from Firebase.
const mockData = {
  moisture: 40,
  temperature: 29.5,
  humidity: 68,
  light: 350,
};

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
  const data = mockData;
  const mood = getMood(data.moisture);

  return (
    <div className="app">
      <header className="header">
        <h1>🌱 Soilmate</h1>
        <select className="pot-select">
          <option>Pot 1</option>
          <option>Pot 2</option>
          <option>Pot 3</option>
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