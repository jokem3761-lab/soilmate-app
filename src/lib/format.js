// Turn Unix seconds into a readable Malaysia date and time
export function formatDateTime(epochSeconds) {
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

// Short time for chart axes, e.g. "22:15" or "19 Dec 22:15"
export function formatTick(epochSeconds, withDate) {
  return new Date(epochSeconds * 1000).toLocaleString("en-GB", {
    timeZone: "Asia/Kuala_Lumpur",
    ...(withDate ? { day: "2-digit", month: "short" } : {}),
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

// Turn a number of seconds into "5 sec ago", "3 min ago", "2 h ago", "4 days ago"
export function formatAge(seconds) {
  if (seconds < 60) return `${seconds} sec ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  const days = Math.floor(seconds / 86400);
  return days === 1 ? "1 day ago" : `${days} days ago`;
}
