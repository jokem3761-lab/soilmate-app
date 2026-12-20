import { POT_IDS } from "./careRules";

// The "view" is what the user is looking at: "plant:<id>" or "pot:pot1".
export function resolveView(view, plants) {
  if (typeof view === "string" && view.startsWith("plant:")) {
    const plant = plants.find((p) => p.id === view.slice(6));
    if (plant && POT_IDS.includes(plant.potId)) return { potId: plant.potId, plant };
  }
  if (typeof view === "string" && view.startsWith("pot:")) {
    const potId = view.slice(4);
    if (POT_IDS.includes(potId)) return { potId, plant: null };
  }
  return { potId: "pot1", plant: null };
}
