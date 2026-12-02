import { Link, NavLink, Route, Routes } from "react-router";
import { useAuth } from "./auth";
import { CardsPage } from "./CardsPage";
import { LeaderboardPage } from "./LeaderboardPage";
import { PredictionsPage } from "./PredictionsPage";
import { ForgotPage, HomePage, LoginPage, SignupPage } from "./pages";
import { FantasyDraftPage } from "./FantasyDraftPage";

const NAV_LINKS = [
  { to: "/cards", label: "Cards" },
  { to: "/predictions", label: "Predictions" },
  { to: "/fantasy", label: "Fantasy Draft" },
  { to: "/leaderboard", label: "Leaderboard" },
];

function navClass({ isActive }: { isActive: boolean }) {
  return isActive ? "nav-link active" : "nav-link";
}

function TopBar() {
  const { user, logout } = useAuth();

  return (
    <header className="topbar">
      <Link to="/" className="brand">
        Gridiron Pulse
      </Link>

      {user ? (
        <>
          <nav className="topbar-links">
            {NAV_LINKS.map((link) => (
              <NavLink key={link.to} to={link.to} className={navClass}>
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="topbar-user">
            <span className="user-name">{user.username}</span>
            <span className="user-chip">🪙 {user.tokens}</span>
            <span className="user-chip">🏆 {user.fantasy_trophies ?? 0}</span>
            <button className="logout-btn" onClick={logout}>
              Log out
            </button>
          </div>
        </>
      ) : (
        <nav className="topbar-links">
          <NavLink to="/login" className={navClass}>
            Log in
          </NavLink>
          <NavLink to="/signup" className={navClass}>
            Sign up
          </NavLink>
        </nav>
      )}
    </header>
  );
}

export default function App() {
  return (
    <>
      <TopBar />

      <main>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/forgot" element={<ForgotPage />} />
          <Route path="/cards" element={<CardsPage />} />
          <Route path="/predictions" element={<PredictionsPage />} />
          <Route path="/fantasy" element={<FantasyDraftPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
        </Routes>
      </main>
    </>
  );
}