import { useState, useEffect } from "react";
import "./App.css";
import { useAuth } from "./hooks/useAuth";
import { usePlants } from "./hooks/usePlants";
import { resolveView } from "./lib/view";
import { enabledOnThisDevice, listenForeground } from "./lib/notifications";
import ViewSelect from "./components/ViewSelect";
import Home from "./pages/Home";
import Chart from "./pages/Chart";
import Plants from "./pages/Plants";
import Account from "./pages/Account";

const VIEW_KEY = "soilmate.view";

function readSavedView() {
  try {
    return localStorage.getItem(VIEW_KEY) || "pot:pot1";
  } catch {
    return "pot:pot1";
  }
}

const TABS = [
  { key: "home", icon: "🏠", label: "Home" },
  { key: "chart", icon: "📈", label: "Chart" },
  { key: "plants", icon: "🪴", label: "Plants" },
  { key: "account", icon: "👤", label: "Account" },
];

export default function App() {
  const user = useAuth(); // undefined = checking, null = signed out
  const { plants, loading, error } = usePlants(user ? user.uid : null);
  const [tab, setTab] = useState("home");
  const [view, setViewState] = useState(readSavedView);
  const [notifRev, setNotifRev] = useState(0);

  function setView(next) {
    setViewState(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      /* ignore */
    }
  }

  // While the app is open, also show incoming pushes as notifications
  useEffect(() => {
    if (!user || !enabledOnThisDevice()) return undefined;
    return listenForeground();
  }, [user, notifRev]);

  const { potId, plant } = resolveView(view, plants);

  return (
    <div className="app">
      <header className="header">
        <h1>🌱 Soilmate</h1>
        {(tab === "home" || tab === "chart") && <ViewSelect view={view} setView={setView} plants={plants} />}
      </header>

      <main>
        {tab === "home" && <Home potId={potId} plant={plant} />}
        {tab === "chart" && <Chart potId={potId} plant={plant} />}
        {tab === "plants" && (
          <Plants
            user={user}
            plants={plants}
            loading={loading}
            error={error}
            goAccount={() => setTab("account")}
            openPlant={(id) => {
              setView(`plant:${id}`);
              setTab("home");
            }}
          />
        )}
        {tab === "account" && (
          <Account user={user} onNotificationsChanged={() => setNotifRev((n) => n + 1)} />
        )}
      </main>

      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.key} className={t.key === tab ? "active" : ""} onClick={() => setTab(t.key)}>
            <span className="tab-icon">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
