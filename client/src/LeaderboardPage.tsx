import { useEffect, useState } from "react";
import { Navigate } from "react-router";
import { api, useAuth } from "./auth";

type LeaderboardEntry = {
  id: number;
  username: string;
  trophies: number;
  wins: number;
  losses: number;
  net_tokens: number;
};

export function LeaderboardPage() {
  const { user } = useAuth();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    api<LeaderboardEntry[]>("/api/predictions/leaderboard")
      .then(setEntries)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Unable to load leaderboard.")
      )
      .finally(() => setLoading(false));
  }, [user?.id]);

  if (user === undefined) return <p className="card">Loading...</p>;
  if (user === null) return <Navigate to="/login" replace />;

  return (
    <section className="card leaderboard-page">
      <h1>Pulse Leaderboard</h1>
      <p className="muted">
        Ranked by trophies, then wins, then net token change.
      </p>

      {loading && <p>Loading leaderboard...</p>}
      {error && <p className="error">{error}</p>}

      {!loading && !error && (
        <div className="leaderboard-table-wrap">
          <table className="leaderboard-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Player</th>
                <th>Trophies</th>
                <th>Wins</th>
                <th>Losses</th>
                <th>Net Tokens</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, index) => (
                <tr
                  className={entry.id === user.id ? "leaderboard-current-user" : ""}
                  key={entry.id}
                >
                  <td>{index + 1}</td>
                  <td>
                    {entry.username}
                    {entry.id === user.id ? " (You)" : ""}
                  </td>
                  <td>{entry.trophies}</td>
                  <td>{entry.wins}</td>
                  <td>{entry.losses}</td>
                  <td className={entry.net_tokens >= 0 ? "prediction-win" : "prediction-loss"}>
                    {entry.net_tokens > 0 ? "+" : ""}
                    {entry.net_tokens}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}