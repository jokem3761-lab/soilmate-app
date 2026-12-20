import { useState, useEffect } from "react";
import { ref, onValue } from "firebase/database";
import { db } from "../firebase";

// Returns: undefined = loading, null = no data for this pot yet, object = latest reading
export function useSensorData(potId) {
  const [state, setState] = useState({ potId: null, value: undefined });

  useEffect(() => {
    const potRef = ref(db, `pots/${potId}`);
    const unsubscribe = onValue(
      potRef,
      (snapshot) => setState({ potId, value: snapshot.val() }),
      (error) => {
        console.error("Could not read pot data:", error);
        setState({ potId, value: null });
      }
    );
    return () => unsubscribe();
  }, [potId]);

  return state.potId === potId ? state.value : undefined;
}
