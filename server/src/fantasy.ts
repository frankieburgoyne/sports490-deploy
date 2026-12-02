import { Router } from "express";
import type { PoolClient } from "pg";
import { pool } from "./db.js";

export const fantasyRouter = Router();

const TEAM_KEYS = ["USER", "BOT_1", "BOT_2", "BOT_3", "BOT_4"] as const;
const TEAM_NAMES: Record<(typeof TEAM_KEYS)[number], string> = {
  USER: "You",
  BOT_1: "Rookie Bot",
  BOT_2: "Standard Bot",
  BOT_3: "Elite Bot",
  BOT_4: "Steady Bot",
};
const PRIZES = [500, 300, 200, 0, 0];
const TROPHY_CHANGES = [100, 50, 25, -25, -25];
const snakeOrder = Array.from({ length: 5 }, (_, round) =>
  round % 2 === 0 ? [...TEAM_KEYS] : [...TEAM_KEYS].reverse()
).flat();

type TeamKey = (typeof TEAM_KEYS)[number];
type DraftCard = {
  player_id: string;
  season: number;
  name: string;
  position_group: "QB" | "RB" | "WR" | "TE";
  team: string;
  headshot_url: string | null;
  fantasy_points: number;
};

function nextSlot(picks: Array<{ slot: string }>): "QB" | "RB" | "WR" | "TE" | "FLEX" {
  for (const slot of ["QB", "RB", "WR", "TE"] as const) {
    if (!picks.some((pick) => pick.slot === slot)) return slot;
  }
  return "FLEX";
}

function userSlot(picks: Array<{ slot: string }>, position: string): "QB" | "RB" | "WR" | "TE" | "FLEX" | null {
  if (position === "QB") return picks.some((pick) => pick.slot === "QB") ? null : "QB";
  if (!(["RB", "WR", "TE"] as string[]).includes(position)) return null;
  if (!picks.some((pick) => pick.slot === position)) return position as "RB" | "WR" | "TE";
  return picks.some((pick) => pick.slot === "FLEX") ? null : "FLEX";
}

async function availableCards(client: PoolClient, contestId: number, season: number, slot: string) {
  const positions = slot === "ALL" ? ["QB", "RB", "WR", "TE"] : slot === "FLEX" ? ["RB", "WR", "TE"] : [slot];
  const { rows } = await client.query<DraftCard>(
    `SELECT c.player_id, c.season, c.name, c.position_group, c.team, c.headshot_url, c.fantasy_points
     FROM cards c
     WHERE c.season = $1
       AND c.position_group = ANY($2::text[])
       AND c.games > 0
       AND NOT EXISTS (
         SELECT 1 FROM fantasy_draft_picks p
         WHERE p.contest_id = $3
           AND p.player_id = c.player_id
           AND p.season = c.season
       )
     ORDER BY c.fantasy_points DESC, c.name ASC`,
    [season, positions, contestId]
  );
  return rows;
}

async function insertPick(client: PoolClient, contestId: number, pickNumber: number, teamKey: TeamKey, card: DraftCard, slot: string) {
  await client.query(
    `INSERT INTO fantasy_draft_picks
      (contest_id, pick_number, team_key, slot, player_id, season, player_name, position_group, fantasy_points)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [contestId, pickNumber, teamKey, slot, card.player_id, card.season, card.name, card.position_group, card.fantasy_points]
  );
}

async function draftBotTurns(client: PoolClient, contest: { id: number; season: number; current_pick: number }) {
  let pickNumber = contest.current_pick;

  while (pickNumber < snakeOrder.length && snakeOrder[pickNumber] !== "USER") {
    const teamKey = snakeOrder[pickNumber];
    const { rows: roster } = await client.query<{ slot: string }>(
      "SELECT slot FROM fantasy_draft_picks WHERE contest_id = $1 AND team_key = $2",
      [contest.id, teamKey]
    );
    const slot = nextSlot(roster);
    const card = (await availableCards(client, contest.id, contest.season, slot))[0];
    if (!card) throw new Error("Not enough eligible player cards to finish the draft.");
    await insertPick(client, contest.id, pickNumber, teamKey, card, slot);
    pickNumber += 1;
  }

  await client.query("UPDATE fantasy_contests SET current_pick = $1 WHERE id = $2", [pickNumber, contest.id]);
  return pickNumber;
}

async function finalizeContest(client: PoolClient, contestId: number, userId: number) {
  const { rows: totals } = await client.query<{ team_key: TeamKey; total_points: number }>(
    `SELECT team_key, SUM(fantasy_points)::float AS total_points
     FROM fantasy_draft_picks
     WHERE contest_id = $1
     GROUP BY team_key
     ORDER BY total_points DESC, team_key ASC`,
    [contestId]
  );

  for (let index = 0; index < totals.length; index += 1) {
    const entry = totals[index];
    await client.query(
      `INSERT INTO fantasy_results (contest_id, team_key, team_name, total_points, finish_position, prize_tokens, trophy_change)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [contestId, entry.team_key, TEAM_NAMES[entry.team_key], entry.total_points, index + 1, PRIZES[index], TROPHY_CHANGES[index]]
    );
  }

  const userResult = totals.find((entry) => entry.team_key === "USER")!;
  const userPlace = totals.findIndex((entry) => entry.team_key === "USER") + 1;
  const userPrize = PRIZES[userPlace - 1];
  const { rows: userRows } = await client.query(
    `UPDATE users
     SET tokens = tokens + $1,
         fantasy_trophies = GREATEST(0, fantasy_trophies + $2)
     WHERE id = $3
     RETURNING id, username, tokens, trophies, fantasy_trophies, is_demo`,
    [userPrize, TROPHY_CHANGES[userPlace - 1], userId]
  );

  await client.query(
    "UPDATE fantasy_contests SET status = 'final', current_pick = 25, completed_at = now() WHERE id = $1",
    [contestId]
  );

  return { user: userRows[0], userPlace, userPrize, userScore: userResult.total_points };
}

async function contestPayload(client: PoolClient, contestId: number) {
  const { rows: contests } = await client.query(
    "SELECT id, season, entry_fee, status, current_pick FROM fantasy_contests WHERE id = $1",
    [contestId]
  );
  const contest = contests[0];
  const { rows: picks } = await client.query(
    `SELECT pick_number, team_key, slot, player_id, season, player_name, position_group, fantasy_points
     FROM fantasy_draft_picks WHERE contest_id = $1 ORDER BY pick_number`,
    [contestId]
  );
  const { rows: results } = await client.query(
    `SELECT team_key, team_name, total_points, finish_position, prize_tokens, trophy_change
     FROM fantasy_results WHERE contest_id = $1 ORDER BY finish_position`,
    [contestId]
  );
  return { contest, picks, results };
}

fantasyRouter.post("/join", async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const userId = req.user!.id;
    const { rows: existing } = await client.query(
      "SELECT id FROM fantasy_contests WHERE user_id = $1 AND status = 'drafting' FOR UPDATE",
      [userId]
    );
    if (existing[0]) {
      const payload = await contestPayload(client, existing[0].id);
      const cards = await availableCards(client, payload.contest.id, payload.contest.season, "ALL");
      await client.query("COMMIT");
      return res.json({ ...payload, cards });
    }

    const accountResult = await client.query<{ tokens: number }>(
      "SELECT tokens FROM users WHERE id = $1 FOR UPDATE",
      [userId]
    );
    const account = accountResult.rows[0];
    if (!account || account.tokens < 200) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "You need 200 tokens to enter this fantasy contest." });
    }
    const { rows: seasons } = await client.query("SELECT MAX(season) AS season FROM cards WHERE position_group IN ('QB', 'RB', 'WR', 'TE')");
    const season = seasons[0]?.season;
    if (!season) throw new Error("No eligible player cards are available.");

    const { rows: created } = await client.query(
      `INSERT INTO fantasy_contests (user_id, season)
       VALUES ($1, $2) RETURNING id`,
      [userId, season]
    );
    const { rows: updatedUsers } = await client.query(
      `UPDATE users
       SET tokens = tokens - 200
       WHERE id = $1
       RETURNING id, username, tokens, trophies, fantasy_trophies, is_demo`,
      [userId]
    );
    const payload = await contestPayload(client, created[0].id);
    const cards = await availableCards(client, created[0].id, season, "ALL");
    await client.query("COMMIT");
    res.status(201).json({ ...payload, cards, user: updatedUsers[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Unable to join fantasy contest:", error);
    res.status(500).json({ error: "Unable to join the fantasy contest." });
  } finally {
    client.release();
  }
});

fantasyRouter.get("/draft", async (req, res) => {
  try {
    const { rows: contests } = await pool.query(
      "SELECT id FROM fantasy_contests WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1",
      [req.user!.id]
    );
    if (!contests[0]) return res.json({ contest: null, picks: [], results: [], cards: [] });
    const client = await pool.connect();
    try {
      const payload = await contestPayload(client, contests[0].id);
      const cards = payload.contest.status === "drafting"
        ? await availableCards(client, payload.contest.id, payload.contest.season, "ALL")
        : [];
      res.json({ ...payload, cards });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("Unable to load fantasy draft:", error);
    res.status(500).json({ error: "Unable to load the fantasy draft." });
  }
});

fantasyRouter.post("/pick", async (req, res) => {
  const playerId = String(req.body?.playerId ?? "");
  const season = Number(req.body?.season);
  if (!playerId || !Number.isInteger(season)) return res.status(400).json({ error: "Choose a valid player card." });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: contests } = await client.query(
      `SELECT * FROM fantasy_contests
       WHERE user_id = $1 AND status = 'drafting'
       ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
      [req.user!.id]
    );
    const contest = contests[0];
    if (!contest) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Join a fantasy contest first." });
    }
    if (snakeOrder[contest.current_pick] !== "USER") {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "Wait for your turn to draft." });
    }

    const { rows: roster } = await client.query<{ slot: string }>(
      "SELECT slot FROM fantasy_draft_picks WHERE contest_id = $1 AND team_key = 'USER'",
      [contest.id]
    );
    const available = await availableCards(client, contest.id, contest.season, "ALL");
    const chosen = available.find((card) => card.player_id === playerId && card.season === season);
    const slot = chosen ? userSlot(roster, chosen.position_group) : null;
    if (!chosen) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Choose an available player card." });
    }
    if (!slot) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "That position slot is already filled. Your FLEX can be RB, WR, or TE." });
    }

    await insertPick(client, contest.id, contest.current_pick, "USER", chosen, slot);
    const nextPick = await draftBotTurns(client, { id: contest.id, season: contest.season, current_pick: contest.current_pick + 1 });
    let completion: Record<string, unknown> | undefined;
    if (nextPick === 25) completion = await finalizeContest(client, contest.id, req.user!.id);
    const payload = await contestPayload(client, contest.id);
    const cardsAfterPick = payload.contest.status === "drafting"
      ? await availableCards(client, contest.id, contest.season, "ALL")
      : [];
    await client.query("COMMIT");
    res.json({ ...payload, cards: cardsAfterPick, completion });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Unable to make fantasy pick:", error);
    res.status(500).json({ error: "Unable to make that draft pick." });
  } finally {
    client.release();
  }
});

fantasyRouter.get("/leaderboard", async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.username, u.fantasy_trophies AS trophies,
              COUNT(r.contest_id)::int AS contests,
              COUNT(r.contest_id) FILTER (WHERE r.finish_position <= 3)::int AS top_three_finishes,
              COALESCE(SUM(r.prize_tokens), 0)::int AS prize_tokens
       FROM users u
       LEFT JOIN fantasy_contests c ON c.user_id = u.id AND c.status = 'final'
       LEFT JOIN fantasy_results r ON r.contest_id = c.id AND r.team_key = 'USER'
       GROUP BY u.id, u.username, u.fantasy_trophies
       ORDER BY u.fantasy_trophies DESC, top_three_finishes DESC, prize_tokens DESC, u.username ASC
       LIMIT 50`
    );
    res.json(rows);
  } catch (error) {
    console.error("Unable to load fantasy leaderboard:", error);
    res.status(500).json({ error: "Unable to load the fantasy leaderboard." });
  }
});
