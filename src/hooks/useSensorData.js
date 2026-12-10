import { useState, useEffect } from "react";
import { ref, onValue } from "firebase/database";
import { db } from "../firebase";

export function useSensorData(potId) {
  const [data, setData] = useState(null);

  useEffect(() => {
    const potRef = ref(db, `pots/${potId}`);
    const unsubscribe = onValue(potRef, (snapshot) => {
      setData(snapshot.val());
    });
    return () => unsubscribe();
  }, [potId]);

  return data;
}