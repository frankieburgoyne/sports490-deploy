import { Router } from "express";
import { pool } from "./db.js";

// Handles requests for player predictions.
export const predictionsRouter = Router();

// Position groups used for prediction matchups.
const positions = ["QB", "RB", "WR", "TE", "K", "DL", "LB", "DB"];

// Retrieves two random players from each position group.
predictionsRouter.get("/matchups", async (_req, res) => {
    try {
        const matchups = [];

        // Creates a separate matchup for each position group.
        for (const position of positions) {
            const { rows } = await pool.query(
                `SELECT player_id, name, season, position,
                        position_group, team, headshot_url
                 FROM cards
                 WHERE position_group = $1
                 AND season BETWEEN 1999 AND 2026
                 AND games > 0
                 ORDER BY RANDOM()
                 LIMIT 2`,
                [position]
            );

            // Only creates a matchup if two players are available.
            if (rows.length === 2) {
                matchups.push({
                    position: position,
                    players: rows
                });
            }
        }

        // Sends the matchups back to the frontend.
        res.json(matchups);

    } catch (error) {
        console.error("Error loading prediction matchups:", error);
        res.status(500).json({
            error: "Unable to load prediction matchups."
        });
    }
});