// Web Push key. Firebase console -> Project settings -> Cloud Messaging ->
// Web Push certificates -> "Generate key pair", then paste the long key here.
export const VAPID_KEY = "BHimhS83zj65HoGj5YpkLUxepDkikf7bBn39X_vKBEkRK6jsYzciOlpbgyJvlogMYo6zD7Nruxw7k7kg-0xndBo";

export function vapidConfigured() {
  return typeof VAPID_KEY === "string" && VAPID_KEY.length > 40 && !VAPID_KEY.startsWith("PASTE");
}
