import { Router } from "express";
import { pool } from "./db.js";

// Demo controls: a demo account (like the grader accounts) can change ITS OWN numbers
// so graders can try every feature. Normal accounts are refused.

const USER_COLUMNS = "id, username, tokens, trophies, fantasy_trophies, is_demo";
const MAX_VALUE = 1_000_000; // keeps every number far below the database integer limit
const MAX_STEP = 100_000; // the biggest single change allowed

// Only these three columns can be changed. The column name is put into the SQL below,
// so it must come from this list and never straight from the request.
const FIELDS = new Map([
  ["tokens", "tokens"],
  ["trophies", "trophies"],
  ["fantasy_trophies", "fantasy_trophies"],
]);

export const demoRouter = Router();

// Add or subtract from one of your own numbers. Never goes below 0.
demoRouter.post("/adjust", async (req, res) => {
  const user = req.user!;
  if (!user.is_demo) {
    return res.status(403).json({ error: "Demo controls are only for demo accounts." });
  }

  const column = FIELDS.get(String(req.body?.field));
  const amount = req.body?.amount;
  if (!column) {
    return res.status(400).json({ error: "Unknown field." });
  }
  if (typeof amount !== "number" || !Number.isInteger(amount) || Math.abs(amount) > MAX_STEP) {
    return res.status(400).json({ error: "Amount must be a whole number." });
  }

  const { rows } = await pool.query(
    `UPDATE users
     SET ${column} = LEAST($1::int, GREATEST(0, ${column} + $2::int))
     WHERE id = $3 AND is_demo = true
     RETURNING ${USER_COLUMNS}`,
    [MAX_VALUE, amount, user.id],
  );
  res.json({ user: rows[0] });
});

// Put your own numbers back to the starting values.
demoRouter.post("/reset", async (req, res) => {
  const user = req.user!;
  if (!user.is_demo) {
    return res.status(403).json({ error: "Demo controls are only for demo accounts." });
  }

  const { rows } = await pool.query(
    `UPDATE users
     SET tokens = 1000, trophies = 0, fantasy_trophies = 0
     WHERE id = $1 AND is_demo = true
     RETURNING ${USER_COLUMNS}`,
    [user.id],
  );
  res.json({ user: rows[0] });
});