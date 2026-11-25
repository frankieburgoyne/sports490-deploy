import { useEffect, useState } from "react";
import { Navigate } from "react-router";
import { api, useAuth } from "./auth";
import { PlayerCard, type Card } from "./PlayerCard";

const GROUPS = ["QB", "RB", "WR", "TE", "K", "DL", "LB", "DB"];

// Browse every player card: pick a season, then a team (and optionally a position).
export function CardsPage() {
    const { user } = useAuth();
    const [seasons, setSeasons] = useState<number[]>([]);
    const [season, setSeason] = useState<number | null>(null);
    const [teams, setTeams] = useState<string[]>([]);
    const [team, setTeam] = useState("");
    const [group, setGroup] = useState("");
    const [cards, setCards] = useState<Card[]>([]);
    const [error, setError] = useState("");
    const loggedIn = !!user;

  // 1. On load, get the list of seasons and pick the newest
useEffect(() => {
    if (!loggedIn) return;
    api<number[]>("/api/cards/seasons")
    .then((list) => {
        setSeasons(list);
        setSeason(list[0] ?? null);
    })
    .catch((e) => setError(e.message));
}, [loggedIn]);

  // 2. When the season changes, get that season's teams and pick the first
useEffect(() => {
    if (season === null) return;
    api<string[]>(`/api/cards/teams?season=${season}`)
    .then((list) => {
        setTeams(list);
        setTeam(list[0] ?? "");
    })
    .catch((e) => setError(e.message));
}, [season]);

  // 3. When the season or team changes, get the cards
useEffect(() => {
    if (season === null || !team) return;
    setError("");
    api<Card[]>(`/api/cards?season=${season}&team=${encodeURIComponent(team)}`)
    .then(setCards)
    .catch((e) => setError(e.message));
}, [season, team]);

if (user === undefined) return <p>Loading...</p>;
if (user === null) return <Navigate to="/login" replace />;

const shown = group ? cards.filter((c) => c.position_group === group) : cards;

return (
    <div className="cards-page">
    <h1>Player cards</h1>
    <p className="muted">
        A card's token cost comes from how that player ranked against others at the same position in the same season.
    </p>
    <div className="filters">
        <label>
        Season
        <select value={season ?? ""} onChange={(e) => setSeason(Number(e.target.value))}>
            {seasons.map((s) => (
            <option key={s} value={s}>
                {s}
            </option>
            ))}
        </select>
        </label>
        <label>
        Team
        <select value={team} onChange={(e) => setTeam(e.target.value)}>
            {teams.map((t) => (
            <option key={t} value={t}>
                {t}
            </option>
            ))}
        </select>
        </label>
        <label>
        Position
        <select value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">All</option>
            {GROUPS.map((g) => (
            <option key={g} value={g}>
                {g}
            </option>
            ))}
        </select>
        </label>
    </div>
    {error && <p className="error">{error}</p>}
    <p className="muted">{shown.length} cards</p>
    <div className="card-grid">
        {shown.map((c) => (
        <PlayerCard key={`${c.player_id}-${c.season}`} card={c} />
        ))}
    </div>
    </div>
);
}