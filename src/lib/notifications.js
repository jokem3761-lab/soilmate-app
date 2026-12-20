import { getApp } from "firebase/app";
import { getMessaging, getToken, deleteToken, onMessage, isSupported } from "firebase/messaging";
import { ref, set, remove } from "firebase/database";
import { db } from "../firebase";
import { VAPID_KEY, vapidConfigured } from "../config";
import { tokenKey } from "./careRules";

const STORAGE_KEY = "soilmate.fcmToken";

function readStored() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}
function writeStored(token) {
  try {
    if (token) localStorage.setItem(STORAGE_KEY, token);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage can be blocked; ignore */
  }
}

export async function notificationsSupported() {
  if (typeof window === "undefined") return false;
  if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return false;
  try {
    return await isSupported();
  } catch {
    return false;
  }
}

export function isIosNotInstalled() {
  if (typeof navigator === "undefined") return false;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone =
    (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  return ios && !standalone;
}

export function enabledOnThisDevice() {
  return !!readStored() && typeof Notification !== "undefined" && Notification.permission === "granted";
}

// The service worker needs the Firebase settings. We pass them in the file address,
// so you never have to copy them into the service worker by hand.
async function registerMessagingWorker() {
  const o = getApp().options;
  const params = new URLSearchParams({
    apiKey: o.apiKey || "",
    authDomain: o.authDomain || "",
    projectId: o.projectId || "",
    storageBucket: o.storageBucket || "",
    messagingSenderId: o.messagingSenderId || "",
    appId: o.appId || "",
  });
  const registration = await navigator.serviceWorker.register(`/firebase-messaging-sw.js?${params.toString()}`);
  await navigator.serviceWorker.ready;
  return registration;
}

export async function enableNotifications(uid) {
  if (!vapidConfigured()) {
    throw new Error("The Web Push key is missing. Paste it into src/config.js (see the setup steps).");
  }
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Notifications are blocked. Allow them in your browser or phone settings for this site, then try again.");
  }
  const registration = await registerMessagingWorker();
  const messaging = getMessaging(getApp());
  const token = await getToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration });
  if (!token) throw new Error("Could not get a notification token. Please try again.");
  await set(ref(db, `users/${uid}/fcmTokens/${tokenKey(token)}`), { token, createdAt: Date.now() });
  writeStored(token);
  return token;
}

export async function disableNotifications(uid) {
  const token = readStored();
  if (token) {
    await remove(ref(db, `users/${uid}/fcmTokens/${tokenKey(token)}`));
  }
  try {
    await deleteToken(getMessaging(getApp()));
  } catch {
    /* token may already be gone; ignore */
  }
  writeStored(null);
}

// Shows a notification straight from this device (no server). Used by the "Send test" button.
export async function showLocalNotification(title, body) {
  const registration = await registerMessagingWorker();
  await registration.showNotification(title, {
    body,
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: "soilmate-test",
    data: { url: "/" },
  });
}

// While the app is open, show incoming pushes as notifications too. Returns an "unsubscribe" function.
export function listenForeground() {
  let unsubscribe = () => {};
  try {
    unsubscribe = onMessage(getMessaging(getApp()), async (payload) => {
      const d = (payload && payload.data) || {};
      try {
        const registration = await navigator.serviceWorker.ready;
        await registration.showNotification(d.title || "Soilmate", {
          body: d.body || "",
          icon: "/icon-192.png",
          badge: "/icon-192.png",
          tag: d.plantId || "soilmate",
          data: { url: d.url || "/" },
        });
      } catch (error) {
        console.error("Could not show notification:", error);
      }
    });
  } catch (error) {
    console.error("Could not listen for messages:", error);
  }
  return unsubscribe;
}
