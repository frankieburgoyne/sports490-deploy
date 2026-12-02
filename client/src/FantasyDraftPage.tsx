import { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { api, useAuth, type User } from "./auth";

type DraftCard = {
  player_id: string;
  season: number;
  name: string;
  position_group: "QB" | "RB" | "WR" | "TE";
  team: string;
  headshot_url: string | null;
  fantasy_points: number;
};

type DraftPick = {
  pick_number: number;
  team_key: string;
  slot: string;
  player_id: string;
  season: number;
  player_name: string;
  position_group: string;
  fantasy_points: number;
};

type Result = {
  team_key: string;
  team_name: string;
  total_points: number;
  finish_position: number;
  prize_tokens: number;
  trophy_change: number;
};

type DraftState = {
  contest: { id: number; season: number; entry_fee: number; status: "drafting" | "final"; current_pick: number } | null;
  picks: DraftPick[];
  results: Result[];
  cards: DraftCard[];
  user?: User;
  completion?: { user: User; userPlace: number; userPrize: number; userScore: number };
};

const teamNames = ["You", "Rookie Bot", "Standard Bot", "Elite Bot", "Steady Bot"];
const snakeOrder = Array.from({ length: 5 }, (_, round) =>
  round % 2 === 0 ? [0, 1, 2, 3, 4] : [4, 3, 2, 1, 0]
).flat();
type FantasyTab = "draft" | "roster";
type PositionFilter = "ALL" | "QB" | "RB" | "WR" | "TE";

export function FantasyDraftPage() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState<DraftState | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [picking, setPicking] = useState(false);
  const [activeTab, setActiveTab] = useState<FantasyTab>("draft");
  const [positionFilter, setPositionFilter] = useState<PositionFilter>("ALL");

  async function loadDraft() {
    const data = await api<DraftState>("/api/fantasy/draft");
    setState(data);
  }

  useEffect(() => {
    if (!user) return;
    loadDraft().catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, [user?.id]);

  const userPicks = useMemo(
    () => state?.picks.filter((pick) => pick.team_key === "USER") ?? [],
    [state]
  );
  const isYourTurn = state?.contest?.status === "drafting" && snakeOrder[state.contest.current_pick] === 0;
  const shownCards = useMemo(
    () => (state?.cards ?? []).filter((card) => positionFilter === "ALL" || card.position_group === positionFilter),
    [state?.cards, positionFilter]
  );

  async function joinDraft() {
    setJoining(true);
    setError("");
    try {
      const data = await api<DraftState>("/api/fantasy/join", {});
      setState(data);
      if (data.user) setUser(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to join the draft.");
    } finally {
      setJoining(false);
    }
  }

  async function draft(card: DraftCard) {
    if (!isYourTurn || picking) return;
    setPicking(true);
    setError("");
    try {
      const data = await api<DraftState>("/api/fantasy/pick", { playerId: card.player_id, season: card.season });
      setState(data);
      if (data.completion) setUser(data.completion.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to make that pick.");
    } finally {
      setPicking(false);
    }
  }

  if (user === undefined) return <p className="card">Loading...</p>;
  if (user === null) return <Navigate to="/login" replace />;
  if (loading) return <p className="card">Loading fantasy draft...</p>;

  if (!state?.contest) {
    return <section className="card fantasy-join">
      <p className="eyebrow">WEEKLY FANTASY CONTEST</p>
      <h1>Five-team snake draft</h1>
      <p>Enter for <strong>200 tokens</strong>. You draft against four bots with no salary cap.</p>
      <p className="muted">Roster: QB · RB · WR · TE · FLEX (RB, WR, or TE)</p>
      <p className="muted">1,000-token pool: 500 for first, 300 for second, and 200 for third.</p>
      {error && <p className="error">{error}</p>}
      <button onClick={joinDraft} disabled={joining || user.tokens < 200}>
        {joining ? "Joining..." : "Join Draft — 200 Tokens"}
      </button>
      {user.tokens < 200 && <p className="error">You need 200 tokens to enter.</p>}
    </section>;
  }

  if (state.contest.status === "final") {
    const yourResult = state.results.find((result) => result.team_key === "USER");
    return <section className="fantasy-page">
      <div className="fantasy-hero">
        <p className="eyebrow">CONTEST COMPLETE</p>
        <h1>{yourResult?.finish_position === 1 ? "You won the fantasy trophy!" : `You finished #${yourResult?.finish_position}`}</h1>
        <p>Your five-card team scored {yourResult?.total_points.toFixed(1)} fantasy points.</p>
      </div>
      <ResultsTable results={state.results} />
      {error && <p className="error">{error}</p>}
      <div className="contest-actions">
        <button className="secondary-action" onClick={() => navigate("/")}>Main Menu</button>
        <button onClick={joinDraft} disabled={joining || user.tokens < 200}>{joining ? "Starting..." : "Play a New Contest — 200 Tokens"}</button>
      </div>
    </section>;
  }

  return <section className="fantasy-page">
    <div className="fantasy-hero">
      <p className="eyebrow">WEEK {state.contest.season} FANTASY DRAFT</p>
      <h1>Snake draft room</h1>
      <p>Pick {state.contest.current_pick + 1} of 25 · {isYourTurn ? "Your turn to draft." : `${teamNames[snakeOrder[state.contest.current_pick]]} is drafting.`}</p>
      <div className="slot-row">{["QB", "RB", "WR", "TE", "FLEX"].map((slot) => <span key={slot} className={userPicks.some((pick) => pick.slot === slot) ? "slot filled" : "slot"}>{slot}</span>)}</div>
      <p className="muted">Draft any position in any order. You must finish with QB, RB, WR, TE, and FLEX.</p>
    </div>

    <div className="fantasy-tabs" role="tablist" aria-label="Fantasy draft sections">
      <button className={activeTab === "draft" ? "fantasy-tab active" : "fantasy-tab"} onClick={() => setActiveTab("draft")} role="tab" aria-selected={activeTab === "draft"}>Draft Board</button>
      <button className={activeTab === "roster" ? "fantasy-tab active" : "fantasy-tab"} onClick={() => setActiveTab("roster")} role="tab" aria-selected={activeTab === "roster"}>My Roster ({userPicks.length}/5)</button>
    </div>

    {error && <p className="error">{error}</p>}
    {activeTab === "draft" ? <div className="draft-layout">
      <div>
        <div className="draft-list-heading"><h2>Available Neon player cards</h2><label className="position-filter">Position<select value={positionFilter} onChange={(event) => setPositionFilter(event.target.value as PositionFilter)}><option value="ALL">All positions</option><option value="QB">QB</option><option value="RB">RB</option><option value="WR">WR</option><option value="TE">TE</option></select></label></div>
        <div className="card-grid draft-card-grid">
          {shownCards.map((card) => {
            const usedSlots = new Set(userPicks.map((pick) => pick.slot));
            const eligible = card.position_group === "QB"
              ? !usedSlots.has("QB")
              : !usedSlots.has(card.position_group) || !usedSlots.has("FLEX");
            return <article className="pcard draft-card" key={`${card.player_id}-${card.season}`}>
              {card.headshot_url ? <img className="pcard-photo" src={card.headshot_url} alt={card.name} /> : <div className="pcard-photo pcard-initials">{card.name.split(" ").map((word) => word[0]).join("")}</div>}
              <strong className="pcard-name">{card.name}</strong>
              <span className="pcard-sub">{card.position_group} · {card.team}</span>
              <button disabled={!isYourTurn || !eligible || picking} onClick={() => draft(card)}>{picking ? "Drafting..." : eligible ? `Draft ${card.name}` : "Position filled"}</button>
            </article>;
          })}
        </div>
      </div>
      <aside className="draft-board">
        <h2>Draft board</h2>
        {state.picks.map((pick) => <div className="draft-pick" key={pick.pick_number}><span>#{pick.pick_number + 1}</span><strong>{teamNames[["USER", "BOT_1", "BOT_2", "BOT_3", "BOT_4"].indexOf(pick.team_key)]}</strong><span>{pick.slot}</span><span>{pick.player_name}</span></div>)}
      </aside>
    </div> : <RosterPanel picks={userPicks} />}
  </section>;
}

function RosterPanel({ picks }: { picks: DraftPick[] }) {
  return <section className="roster-panel">
    <div><p className="eyebrow">YOUR TEAM SO FAR</p><h2>Current roster</h2><p className="muted">Your roster locks after all five snake-draft picks are complete.</p></div>
    <div className="roster-slots">{["QB", "RB", "WR", "TE", "FLEX"].map((slot) => {
      const pick = picks.find((item) => item.slot === slot);
      return <article className={pick ? "roster-slot filled" : "roster-slot"} key={slot}><strong>{slot}</strong>{pick ? <div><b>{pick.player_name}</b><span>{pick.position_group} · {pick.season}</span></div> : <span>Open slot</span>}</article>;
    })}</div>
  </section>;
}

function ResultsTable({ results }: { results: Result[] }) {
  return <div className="results-table-wrap"><table className="leaderboard-table"><thead><tr><th>Place</th><th>Team</th><th>Points</th><th>Prize</th><th>Trophies</th></tr></thead><tbody>{results.map((result) => <tr className={result.team_key === "USER" ? "leaderboard-current-user" : ""} key={result.team_key}><td>#{result.finish_position}</td><td>{result.team_name}</td><td>{result.total_points.toFixed(1)}</td><td>{result.prize_tokens ? `${result.prize_tokens} tokens` : "—"}</td><td className={result.trophy_change > 0 ? "prediction-win" : "prediction-loss"}>{result.trophy_change > 0 ? "+" : ""}{result.trophy_change}</td></tr>)}</tbody></table></div>;
}
