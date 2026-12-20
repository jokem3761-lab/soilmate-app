// Runs every ~5 minutes in GitHub Actions (see .github/workflows/check-plants.yml).
// Looks at every user's plants, compares the latest pot readings with each plant's
// healthy ranges, and sends a push notification when something is wrong.
//
// To avoid spam, the same alert is not repeated within 6 hours (24 hours for fertilizer).
// When a problem is fixed, its timer is cleared, so a new problem alerts immediately.

import { pathToFileURL } from "node:url";
import { collectAlerts, cooldownFor } from "../src/lib/careRules.js";

const INVALID_TOKEN_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
]);

function sameState(a, b) {
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => a[k] === b[k]);
}

// db: Firebase Admin database. messaging: Firebase Admin messaging.
export async function processAll({ db, messaging, now = Date.now(), log = console.log }) {
  const pots = (await db.ref("pots").get()).val() || {};
  const users = (await db.ref("users").get()).val() || {};
  const summary = { users: 0, plants: 0, notificationsSent: 0, tokensRemoved: 0 };

  for (const [uid, user] of Object.entries(users)) {
    if (!user || typeof user !== "object") continue;
    summary.users += 1;

    const tokens = Object.entries(user.fcmTokens || {})
      .map(([key, value]) => ({ key, token: value && value.token }))
      .filter((t) => typeof t.token === "string" && t.token.length > 0);
    if (tokens.length === 0) continue; // nobody to notify

    const alertState = user.alertState || {};

    for (const [plantId, plant] of Object.entries(user.plants || {})) {
      if (!plant || typeof plant !== "object") continue;
      summary.plants += 1;

      const alerts = collectAlerts(plant, pots[plant.potId], now);
      const previous = alertState[plantId] || {};
      const nextState = {};
      const toSend = [];

      for (const alert of alerts) {
        const last = previous[alert.key];
        if (typeof last !== "number" || now - last >= cooldownFor(alert)) {
          toSend.push(alert);
          nextState[alert.key] = now;
        } else {
          nextState[alert.key] = last;
        }
      }

      if (toSend.length > 0) {
        const title = toSend.length === 1 ? `🌱 ${plant.name || "Your plant"}` : `🌱 ${plant.name || "Your plant"} needs attention`;
        const body = toSend.map((a) => a.message).join("\n");
        const response = await messaging.sendEachForMulticast({
          tokens: tokens.map((t) => t.token),
          data: { title, body, plantId: String(plantId), url: "/" },
          webpush: { headers: { Urgency: "high", TTL: "21600" } },
        });
        summary.notificationsSent += response.successCount;
        log(`Sent "${plant.name}" alert to ${response.successCount}/${tokens.length} device(s) for user ${uid}`);

        // Remove devices that no longer exist
        for (let i = 0; i < response.responses.length; i++) {
          const r = response.responses[i];
          if (!r.success && r.error && INVALID_TOKEN_CODES.has(r.error.code)) {
            await db.ref(`users/${uid}/fcmTokens/${tokens[i].key}`).remove();
            summary.tokensRemoved += 1;
          }
        }
      }

      if (!sameState(previous, nextState)) {
        const stateRef = db.ref(`users/${uid}/alertState/${plantId}`);
        if (Object.keys(nextState).length === 0) await stateRef.remove();
        else await stateRef.set(nextState);
      }
    }
  }

  log(`Checked ${summary.users} user(s), ${summary.plants} plant(s). Notifications sent: ${summary.notificationsSent}.`);
  return summary;
}

async function main() {
  const { initializeApp, cert, deleteApp } = await import("firebase-admin/app");
  const { getDatabase } = await import("firebase-admin/database");
  const { getMessaging } = await import("firebase-admin/messaging");

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  const databaseURL = process.env.FIREBASE_DATABASE_URL;
  if (!raw || !databaseURL) {
    throw new Error("Missing secrets FIREBASE_SERVICE_ACCOUNT or FIREBASE_DATABASE_URL in GitHub (Settings -> Secrets and variables -> Actions).");
  }
  let serviceAccount;
  try {
    serviceAccount = JSON.parse(raw);
  } catch {
    throw new Error("FIREBASE_SERVICE_ACCOUNT is not valid JSON. Paste the WHOLE contents of the downloaded key file.");
  }
  const app = initializeApp({ credential: cert(serviceAccount), databaseURL });
  try {
    await processAll({ db: getDatabase(app), messaging: getMessaging(app) });
  } finally {
    await deleteApp(app); // lets the script exit cleanly
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
