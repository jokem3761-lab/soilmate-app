// Creates 24 hours of FAKE history so you can test the chart before the sensors are ready.
// Usage (from the project folder):
//   node scripts/seed-history.js https://YOUR-DATABASE-URL.firebasedatabase.app
// Delete it later in the Firebase console: Realtime Database -> Data -> history -> delete.

const databaseUrl = (process.argv[2] || "").replace(/\/+$/, "");
if (!databaseUrl.startsWith("https://")) {
  console.error("Please give your database URL, for example:");
  console.error("  node scripts/seed-history.js https://soilmate-xxxx-default-rtdb.asia-southeast1.firebasedatabase.app");
  process.exit(1);
}

const nowSec = Math.floor(Date.now() / 1000);
const stepSec = 300; // one reading every 5 minutes
const count = 288; // 24 hours

for (const [potIndex, potId] of ["pot1", "pot2", "pot3"].entries()) {
  const rows = {};
  let moisture = 60 - potIndex * 8;
  for (let i = 0; i < count; i++) {
    const t = nowSec - (count - 1 - i) * stepSec;
    const hour = ((t + 8 * 3600) % 86400) / 3600; // Malaysia hour of day
    moisture -= 0.25 + Math.random() * 0.1; // soil dries slowly
    if (moisture < 22) moisture = 62; // "watered"
    const daylight = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
    rows[String(t)] = {
      moisture: Math.round(moisture * 10) / 10,
      temperature: Math.round((26 + 5 * daylight + Math.random()) * 10) / 10,
      humidity: Math.round((80 - 20 * daylight + Math.random() * 3) * 10) / 10,
      light: Math.round(50 + 6000 * daylight + Math.random() * 100),
    };
  }
  const response = await fetch(`${databaseUrl}/history/${potId}.json`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(rows),
  });
  console.log(`${potId}: ${response.ok ? "OK" : "FAILED"} (HTTP ${response.status})`);
  if (!response.ok) console.log(await response.text());
}
