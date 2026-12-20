import { POT_IDS } from "../lib/careRules";

// Dropdown to choose which plant (or raw pot) to look at
export default function ViewSelect({ view, setView, plants }) {
  return (
    <select
      className="pot-select"
      value={view}
      onChange={(e) => setView(e.target.value)}
      aria-label="Choose plant or pot"
    >
      {plants.length > 0 && (
        <optgroup label="My plants">
          {plants.map((p) => (
            <option key={p.id} value={`plant:${p.id}`}>
              {p.name || "Unnamed plant"} ({p.potId.replace("pot", "Pot ")})
            </option>
          ))}
        </optgroup>
      )}
      <optgroup label="Pots (default settings)">
        {POT_IDS.map((id) => (
          <option key={id} value={`pot:${id}`}>
            {id.replace("pot", "Pot ")}
          </option>
        ))}
      </optgroup>
    </select>
  );
}
