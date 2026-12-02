import { useState } from "react";
import { api, useAuth, type User } from "./auth";

type Field = "tokens" | "trophies" | "fantasy_trophies";

// Which buttons to show for each number
const ROWS: { field: Field; label: string; steps: number[] }[] = [
  { field: "tokens", label: "Tokens", steps: [-500, -100, 100, 500] },
  { field: "fantasy_trophies", label: "Fantasy trophies", steps: [-10, -1, 1, 10] },
];

// Only demo accounts (like the grader accounts) see this. Everyone else gets nothing.
export function DemoControls() {
  const { user, setUser } = useAuth();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!user || !user.is_demo) return null;

  async function run(path: string, body: unknown) {
    setError("");
    setBusy(true);
    try {
      const data = await api<{ user: User }>(path, body);
      setUser(data.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ marginTop: "1.5rem", paddingTop: "1rem", borderTop: "1px solid #8884" }}>
      <h2>Demo controls</h2>
      <p>This is a demo account. Change your own numbers to try every feature.</p>
      {ROWS.map((row) => (
        <div key={row.field} style={{ marginBottom: "0.75rem" }}>
          <strong>
            {row.label}: {user[row.field] ?? 0}
          </strong>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginTop: "0.25rem" }}>
            {row.steps.map((step) => (
              <button
                key={step}
                type="button"
                disabled={busy}
                onClick={() => run("/api/demo/adjust", { field: row.field, amount: step })}
              >
                {step > 0 ? `+${step}` : step}
              </button>
            ))}
          </div>
        </div>
      ))}
      <button type="button" disabled={busy} onClick={() => run("/api/demo/reset", {})}>
        Reset to starting values
      </button>
      {error && <p className="error">{error}</p>}
    </div>
  );
}