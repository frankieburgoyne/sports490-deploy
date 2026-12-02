import { Navigate } from "react-router";
import { useEffect, useState } from "react";
import { api, useAuth } from "./auth";

const MEDALS = ["🥇", "🥈", "🥉"];

type LeaderboardEntry = {
  id: number;
  username: string;
  trophies: number;
  wins: number;
  losses: number;
  net_tokens: number;
};

function rankLabel(index: number) {
  return MEDALS[index] ?? index + 1;
}

function netTokenClass(net: number) {
  if (net > 0) return "num prediction-win";
  if (net < 0) return "num prediction-loss";
  return "num muted";
}

function formatNetTokens(net: number) {
  return `${net > 0 ? "+" : ""}${net}`;
}

export function LeaderboardPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);

  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    api<LeaderboardEntry[]>("/api/predictions/leaderboard")
      .then((data) => {
        if (!cancelled) setEntries(data);
      })
      .catch((err) => {
        if (!cancelled)
          setError(err instanceof Error ? err.message : "Unable to load leaderboard.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  if (user === null) return <Navigate to="/login" replace />;
  if (user === undefined) return <p className="card">Loading...</p>;

  const showEmpty = !loading && !error && entries.length === 0;
  const showTable = !loading && !error && entries.length > 0;

  return (
    <section className="card leaderboard-page">
      <header className="leaderboard-header">
        <p className="eyebrow">GRIDIRON PULSE</p>
        <h1>🏆 Pulse Leaderboard</h1>
        <p className="muted">
          Ranked by trophies, then wins, then net token change.
        </p>
      </header>

      {loading && <p>Loading leaderboard...</p>}
      {error && <p className="error">{error}</p>}

      {showEmpty && (
        <p className="muted">No players on the board yet. Make a prediction to get started!</p>
      )}

      {showTable && (
        <div className="leaderboard-table-wrap">
          <table className="leaderboard-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Player</th>
                <th>Trophies</th>
                <th className="num">Wins</th>
                <th className="num">Losses</th>
                <th className="num">Net Tokens</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, index) => {
                const isYou = entry.id === user.id;

                return (
                  <tr className={isYou ? "leaderboard-current-user" : ""} key={entry.id}>
                    <td className="leaderboard-rank">{rankLabel(index)}</td>
                    <td>
                      {entry.username}
                      {isYou ? " (You)" : ""}
                    </td>
                    <td className="trophy-total">🏆 {entry.trophies}</td>
                    <td className="num">{entry.wins}</td>
                    <td className="num">{entry.losses}</td>
                    <td className={netTokenClass(entry.net_tokens)}>
                      {formatNetTokens(entry.net_tokens)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}