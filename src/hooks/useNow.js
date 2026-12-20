import { useState, useEffect } from "react";

// Current time in Unix seconds, refreshed every `everyMs` milliseconds
export function useNow(everyMs = 5000) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const timer = setInterval(() => setNow(Math.floor(Date.now() / 1000)), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);
  return now;
}
