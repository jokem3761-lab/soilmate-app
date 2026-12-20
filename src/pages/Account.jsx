import { useState, useEffect } from "react";
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { auth, friendlyAuthError } from "../lib/auth";
import {
  disableNotifications,
  enableNotifications,
  enabledOnThisDevice,
  isIosNotInstalled,
  notificationsSupported,
  showLocalNotification,
} from "../lib/notifications";

function SignInForm() {
  const [mode, setMode] = useState("signin"); // "signin" | "signup"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function submit(e) {
    e.preventDefault();
    setError("");
    setInfo("");
    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signup") await createUserWithEmailAndPassword(auth, email.trim(), password);
      else await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setError(friendlyAuthError(err));
      setBusy(false);
    }
  }

  async function reset() {
    setError("");
    setInfo("");
    if (!email.trim()) {
      setError("Type your email above first, then tap 'Forgot password'.");
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfo("Password reset email sent. Check your inbox (and spam folder).");
    } catch (err) {
      setError(friendlyAuthError(err));
    }
  }

  return (
    <form className="panel" onSubmit={submit} noValidate>
      <h2>{mode === "signup" ? "Create account" : "Sign in"}</h2>
      <label className="field">
        <span>Email</span>
        <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="field">
        <span>Password (at least 6 characters)</span>
        <input
          type="password"
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {error && <p className="error-msg">{error}</p>}
      {info && <p className="success-msg">{info}</p>}
      <div className="button-row">
        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? "Please wait..." : mode === "signup" ? "Create account" : "Sign in"}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setMode(mode === "signup" ? "signin" : "signup");
            setError("");
            setInfo("");
          }}
        >
          {mode === "signup" ? "I have an account" : "New here? Sign up"}
        </button>
      </div>
      {mode === "signin" && (
        <button type="button" className="link-btn" onClick={reset}>
          Forgot password?
        </button>
      )}
    </form>
  );
}

function Notifications({ user, onChange }) {
  const [supported, setSupported] = useState(null);
  const [enabled, setEnabled] = useState(() => enabledOnThisDevice());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    let alive = true;
    notificationsSupported().then((ok) => alive && setSupported(ok));
    return () => {
      alive = false;
    };
  }, []);

  async function turnOn() {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      await enableNotifications(user.uid);
      setEnabled(true);
      setInfo("Notifications are on for this device.");
      onChange();
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  async function turnOff() {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      await disableNotifications(user.uid);
      setEnabled(false);
      setInfo("Notifications are off for this device.");
      onChange();
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  async function test() {
    setError("");
    setInfo("");
    try {
      await showLocalNotification("🌱 Soilmate test", "If you can see this, notifications work on this device.");
      setInfo("Test sent. Look for it in your notification area.");
    } catch (e) {
      setError(`Test failed: ${e.message}`);
    }
  }

  return (
    <div className="panel">
      <h2>🔔 Notifications</h2>
      {isIosNotInstalled() && (
        <p className="hint">
          On iPhone: open this page in Safari, tap Share, choose "Add to Home Screen", then open Soilmate from the home
          screen icon and come back here.
        </p>
      )}
      {supported === null && <p className="status-msg">Checking...</p>}
      {supported === false && (
        <p className="error-msg">This browser cannot receive push notifications. Try Chrome on Android or a computer.</p>
      )}
      {supported && (
        <>
          <p>
            Status: <b>{enabled ? "On for this device" : "Off for this device"}</b>
          </p>
          <div className="button-row">
            {!enabled && (
              <button className="btn primary" onClick={turnOn} disabled={busy}>
                {busy ? "Please wait..." : "Turn on notifications"}
              </button>
            )}
            {enabled && (
              <button className="btn" onClick={turnOff} disabled={busy}>
                Turn off
              </button>
            )}
            <button className="btn" onClick={test}>
              Send test
            </button>
          </div>
          <p className="hint">
            Alerts are checked about every 5 minutes, so they can arrive a few minutes late. Choose what to be alerted
            about when you edit each plant.
          </p>
        </>
      )}
      {error && <p className="error-msg">{error}</p>}
      {info && <p className="success-msg">{info}</p>}
    </div>
  );
}

export default function Account({ user, onNotificationsChanged }) {
  if (user === undefined) return <p className="status-msg">Loading...</p>;
  if (!user) return <SignInForm />;
  return (
    <>
      <div className="panel">
        <h2>Account</h2>
        <p>
          Signed in as <b>{user.email}</b>
        </p>
        <button className="btn" onClick={() => signOut(auth)}>
          Sign out
        </button>
      </div>
      <Notifications user={user} onChange={onNotificationsChanged} />
    </>
  );
}
