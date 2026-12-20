import { getAuth } from "firebase/auth";
import "../firebase"; // makes sure the Firebase app is created first

export const auth = getAuth();

const MESSAGES = {
  "auth/invalid-credential": "Wrong email or password.",
  "auth/wrong-password": "Wrong email or password.",
  "auth/user-not-found": "Wrong email or password.",
  "auth/invalid-email": "That email address is not valid.",
  "auth/email-already-in-use": "An account with this email already exists. Try signing in.",
  "auth/weak-password": "Password is too short. Use at least 6 characters.",
  "auth/missing-password": "Please enter a password.",
  "auth/too-many-requests": "Too many tries. Please wait a few minutes and try again.",
  "auth/network-request-failed": "No internet connection.",
  "auth/operation-not-allowed": "Email sign-in is not turned on in Firebase yet (Authentication -> Sign-in method).",
};

export function friendlyAuthError(error) {
  return MESSAGES[error && error.code] || `Something went wrong (${(error && (error.code || error.message)) || "unknown"}).`;
}
