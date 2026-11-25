// This file contains functions for determining a card's token cost and tier, as well as reading cards from the database.
import { pool } from "./db.js";

// A card's cost depends on how it ranks against players at the SAME position group in the SAME season.
// pct is a number from 0 (worst) to 1 (best).
export type Tier = "elite" | "gold" | "silver" | "bronze";

export function tokensFromPercentile(pct: number): number {
  return Math.max(1, Math.round(pct * 100));
}

export function tierFromPercentile(pct: number): Tier {
    if (pct >= 0.95) return "elite";
    if (pct >= 0.8) return "gold";
    if (pct >= 0.5) return "silver";
    return "bronze";
}

// Score
// A card's score in one simulated game is its season fantasy_points times a random number
// between 0.8 and 1.2. Matchups and predictions both use this.
export const SCORE_RANDOM_MIN = 0.8;
export const SCORE_RANDOM_MAX = 1.2;

export function rollScore(fantasyPoints: number): number {
  const multiplier = SCORE_RANDOM_MIN + Math.random() * (SCORE_RANDOM_MAX - SCORE_RANDOM_MIN);
  return Math.round(fantasyPoints * multiplier * 10) / 10;
}

export type CardRow = {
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
    def_fumbles_forced: number | null;
    def_tds: number | null;
    fg_made: number | null;
    fg_att: number | null;
    fg_long: number | null;
    pat_made: number | null;
    fantasy_points: number;
    pct: number; // 0 to 1
    tokens: number; // cost
    tier: Tier;
};

type CardFilters = {
    season: number; 
    team?: string; 
    positionGroup?: string; 
    playerIds?: string[]; 
};

// Get cards from the database, filtered by season, team, position group, and/or player IDs.
export async function getCards(filters: CardFilters): Promise<CardRow[]> {
    const { rows } = await pool.query(
    `SELECT * FROM (
    SELECT c.*,
        PERCENT_RANK() OVER (PARTITION BY c.position_group ORDER BY c.fantasy_points) AS pct
        FROM cards c
        WHERE c.season = $1 AND c.position_group IS NOT NULL
    ) ranked
        WHERE ($2::text IS NULL OR team = $2)
        AND ($3::text IS NULL OR position_group = $3)
        AND ($4::text[] IS NULL OR player_id = ANY($4))
        ORDER BY pct DESC, fantasy_points DESC`,
    [filters.season, filters.team ?? null, filters.positionGroup ?? null, filters.playerIds ?? null],
    );
    return rows.map((r: any) => ({
    ...r,
    tokens: tokensFromPercentile(r.pct),
    tier: tierFromPercentile(r.pct),
    }));
}

export async function getSeasons(): Promise<number[]> {
    const { rows } = await pool.query("SELECT DISTINCT season FROM cards ORDER BY season DESC");
    return rows.map((r: any) => r.season);
}

export async function getTeams(season: number): Promise<string[]> {
    const { rows } = await pool.query("SELECT DISTINCT team FROM cards WHERE season = $1 ORDER BY team", [season]);
    return rows.map((r: any) => r.team);
}