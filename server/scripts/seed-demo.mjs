// Creates (or resets) the demo and grader accounts.
// Safe to run more than once: it never makes duplicates. BUT each run puts these
// accounts back to the numbers below, so a grader's changes are erased.
//
// Run from the server folder:
//   node --env-file=.env scripts/seed-demo.mjs
//
// It uses whatever DATABASE_URL is in your server/.env, so it fills in
// YOUR Neon branch (or production, if that is what .env points at).

import pg from "pg";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

const DEMO_PASSWORD = "DemoPass123";

// Different numbers so the leaderboard (ranked by fantasy trophies) has something to show.
// The grader accounts start at the normal starting values.
const DEMO_USERS = [
  { username: "grader1", tokens: 1000, trophies: 0, fantasy_trophies: 0 },
  { username: "grader2", tokens: 1000, trophies: 0, fantasy_trophies: 0 },
  { username: "demo_rookie", tokens: 1000, trophies: 40, fantasy_trophies: 5 },
  { username: "demo_veteran", tokens: 1000, trophies: 120, fantasy_trophies: 15 },
  { username: "demo_champ", tokens: 1000, trophies: 260, fantasy_trophies: 30 },
];

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Run this from the server folder with --env-file=.env");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

try {
  // Show which database we are about to change (host only, never the password).
  const host = new URL(process.env.DATABASE_URL).host;
  console.log("Seeding database host:", host);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  for (const u of DEMO_USERS) {
    // Demo accounts get a random recovery code that nobody knows.
    // (Their password is always DemoPass123, so they never need it.)
    const recoveryHash = await bcrypt.hash(randomBytes(16).toString("hex"), 10);

    await pool.query(
      `INSERT INTO users (username, password_hash, recovery_code_hash, tokens, trophies, fantasy_trophies, is_demo)
       VALUES ($1, $2, $3, $4, $5, $6, true)
       ON CONFLICT (username) DO UPDATE
         SET password_hash = EXCLUDED.password_hash,
             tokens = EXCLUDED.tokens,
             trophies = EXCLUDED.trophies,
             fantasy_trophies = EXCLUDED.fantasy_trophies,
             is_demo = true`,
      [u.username, passwordHash, recoveryHash, u.tokens, u.trophies, u.fantasy_trophies],
    );
    console.log(`  ready: ${u.username}  (${u.tokens} tokens, ${u.trophies} trophies, ${u.fantasy_trophies} fantasy trophies)`);
  }

  console.log(`\nDone. Log in with any of those usernames and the password: ${DEMO_PASSWORD}`);
} catch (err) {
  console.error("Seed failed:", err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}