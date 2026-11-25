import { useState } from "react";

// A card is a player with stats, token cost, and tier. This is the data returned by the server for each card.
export type Card = {
    player_id: string;
    season: number;
    name: string;
    position: string;
    position_group: string;
    team: string;
    headshot_url: string | null;
    games: number | null;
    passing_yards: number | null;
    passing_tds: number | null;
    rushing_yards: number | null;
    rushing_tds: number | null;
    receptions: number | null;
    receiving_yards: number | null;
    receiving_tds: number | null;
    def_tackles_solo: number | null;
    def_tackle_assists: number | null;
    def_tackles_for_loss: number | null;
    def_sacks: number | null;
    def_qb_hits: number | null;
    def_interceptions: number | null;
    def_pass_defended: number | null;
    fg_made: number | null;
    fg_att: number | null;
    fg_long: number | null;
    pat_made: number | null;
    fantasy_points: number;
    tokens: number;
    tier: "elite" | "gold" | "silver" | "bronze";
};

// The 3 or 4 stats that matter most for each position group
function statLines(c: Card): [string, string | number][] {
    const n = (v: number | null) => v ?? 0;
    switch (c.position_group) {
    case "QB":
    return [
        ["Pass yards", n(c.passing_yards)],
        ["Pass TDs", n(c.passing_tds)],
        ["Rush yards", n(c.rushing_yards)],
    ];
    case "RB":
    return [
        ["Rush yards", n(c.rushing_yards)],
        ["Rush TDs", n(c.rushing_tds)],
        ["Catches", n(c.receptions)],
    ];
    case "WR":
    case "TE":
    return [
        ["Catches", n(c.receptions)],
        ["Rec yards", n(c.receiving_yards)],
        ["Rec TDs", n(c.receiving_tds)],
    ];
    case "K":
    return [
        ["Field goals", `${n(c.fg_made)}/${n(c.fg_att)}`],
        ["Longest FG", n(c.fg_long)],
        ["Extra points", n(c.pat_made)],
    ];
    case "DL":
    return [
        ["Sacks", n(c.def_sacks)],
        ["Tackles for loss", n(c.def_tackles_for_loss)],
        ["QB hits", n(c.def_qb_hits)],
    ];
    case "LB":
    return [
        ["Tackles", n(c.def_tackles_solo) + n(c.def_tackle_assists)],
        ["Sacks", n(c.def_sacks)],
        ["Tackles for loss", n(c.def_tackles_for_loss)],
    ];
    default:
    return [
        ["Interceptions", n(c.def_interceptions)],
        ["Passes defended", n(c.def_pass_defended)],
        ["Tackles", n(c.def_tackles_solo) + n(c.def_tackle_assists)],
    ];
    }
}

// One player card
export function PlayerCard({ card }: { card: Card }) {
    const [photoFailed, setPhotoFailed] = useState(false);
    const showPhoto = card.headshot_url && !photoFailed;
    const initials = card.name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");

return (
    <div className={`pcard tier-${card.tier}`}>
    <div className="pcard-top">
        <span className="tier-badge">{card.tier}</span>
        <span className="pcard-cost">{card.tokens} tokens</span>
    </div>
    {showPhoto ? (
        <img className="pcard-photo" src={card.headshot_url!} alt={card.name} onError={() => setPhotoFailed(true)} />
    ) : (
        <div className="pcard-photo pcard-initials">{initials}</div>
    )}
    <div className="pcard-name">{card.name}</div>
    <div className="pcard-sub">
        {card.position} · {card.team} · {card.season}
    </div>
    <div className="pcard-points">{card.fantasy_points.toFixed(1)} fantasy pts</div>
    <dl className="pcard-stats">
        {statLines(card).map(([label, value]) => (
        <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
        </div>
        ))}
    </dl>
    </div>
);
}