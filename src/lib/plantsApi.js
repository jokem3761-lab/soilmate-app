import { ref, set, push, remove, update } from "firebase/database";
import { db } from "../firebase";
import { cloneJson, todayMY } from "./careRules";

// Saves a new plant (no id) or updates an existing one (has id). Returns the id.
export async function savePlant(uid, plant) {
  const { id, ...rest } = plant;
  const data = cloneJson({ ...rest, updatedAt: Date.now() }); // removes undefined values
  if (id) {
    await set(ref(db, `users/${uid}/plants/${id}`), data);
    return id;
  }
  const newRef = push(ref(db, `users/${uid}/plants`));
  data.createdAt = Date.now();
  await set(newRef, data);
  return newRef.key;
}

export async function deletePlant(uid, id) {
  await remove(ref(db, `users/${uid}/plants/${id}`));
  await remove(ref(db, `users/${uid}/alertState/${id}`));
}

export async function markFertilizedToday(uid, id) {
  await update(ref(db, `users/${uid}/plants/${id}/fertilizer`), { lastDate: todayMY() });
  await remove(ref(db, `users/${uid}/alertState/${id}/fertilizer`));
}
