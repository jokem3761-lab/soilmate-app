import { useState, useEffect } from "react";
import { ref, onValue } from "firebase/database";
import { db } from "../firebase";

const NONE = [];

// Live list of the signed-in user's plant profiles
export function usePlants(uid) {
  const [state, setState] = useState({ uid: null, plants: NONE, error: null });

  useEffect(() => {
    if (!uid) return undefined;
    const unsubscribe = onValue(
      ref(db, `users/${uid}/plants`),
      (snapshot) => {
        const value = snapshot.val() || {};
        const plants = Object.entries(value)
          .filter(([, p]) => p && typeof p === "object")
          .map(([id, p]) => ({ id, ...p }))
          .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
        setState({ uid, plants, error: null });
      },
      (error) => setState({ uid, plants: NONE, error: error.message })
    );
    return () => unsubscribe();
  }, [uid]);

  if (!uid || state.uid !== uid) return { plants: NONE, loading: !!uid, error: null };
  return { plants: state.plants, loading: false, error: state.error };
}
