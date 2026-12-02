import { Link, Route, Routes } from "react-router";
import { useAuth } from "./auth";
import { CardsPage } from "./CardsPage";
import { LeaderboardPage } from "./LeaderboardPage";
import { PredictionsPage } from "./PredictionsPage";
import { ForgotPage, HomePage, LoginPage, SignupPage } from "./pages";
import { FantasyDraftPage } from "./FantasyDraftPage";

function TopBar() {
  const { user, logout } = useAuth();

  return (
    <header className="topbar">
      <Link to="/" className="brand">
        Gridiron Pulse
      </Link>

      <nav>
        {user ? (
          <>
            <Link to="/cards">Cards</Link>
            <Link to="/predictions">Predictions</Link>
            <Link to="/fantasy">Fantasy Draft</Link>
            <Link to="/leaderboard">Leaderboard</Link>


            <span>
              {user.username} · {user.tokens} tokens · {user.fantasy_trophies ?? 0} fantasy trophies
            </span>

            <button onClick={logout}>Log out</button>
          </>
        ) : (
          <>
            <Link to="/login">Log in</Link>
            <Link to="/signup">Sign up</Link>
          </>
        )}
      </nav>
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