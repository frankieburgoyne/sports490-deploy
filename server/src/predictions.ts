import { Router } from "express";
import { pool } from "./db.js";

// Handles requests for player predictions.
export const predictionsRouter = Router();

// Position groups used for prediction matchups.
const positions = ["QB", "RB", "WR", "TE", "K", "DL", "LB", "DB"];

// Retrieves or creates matchups for the logged-in user.
predictionsRouter.get("/matchups", async (req, res) => {
    const userId = req.user!.id;
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Prevents multiple requests from creating duplicate matchups.
        await client.query(
            "SELECT id FROM users WHERE id = $1 FOR UPDATE",
            [userId]
        );

        const matchups = [];

        // Checks each position group separately.
        for (const position of positions) {

            // Checks if the user already has a pending matchup.
            const existing = await client.query(
                `SELECT * FROM predictions
                 WHERE user_id = $1
                 AND position_group = $2
                 AND status = 'pending'`,
                [userId, position]
            );

            let prediction = existing.rows[0];

            // Creates a new matchup if one does not exist.
            if (!prediction) {

                // Selects two random player cards.
                const { rows } = await client.query(
                    `SELECT player_id, season
                     FROM cards
                     WHERE position_group = $1
                     AND season BETWEEN 1999 AND 2026
                     AND games > 0
                     ORDER BY RANDOM()
                     LIMIT 2`,
                    [position]
                );

                // Skips the position if two players are unavailable.
                if (rows.length !== 2) {
                    continue;
                }

                // Saves the new matchup in the predictions table.
                const result = await client.query(
                    `INSERT INTO predictions (
                        user_id,
                        position_group,
                        player_one_id,
                        player_one_season,
                        player_two_id,
                        player_two_season
                    )
                    VALUES ($1, $2, $3, $4, $5, $6)
                    RETURNING *`,
                    [
                        userId,
                        position,
                        rows[0].player_id,
                        rows[0].season,
                        rows[1].player_id,
                        rows[1].season
                    ]
                );

                prediction = result.rows[0];
            }

            // Retrieves the first player's information.
            const playerOne = await client.query(
                `SELECT player_id, name, season, position,
                        position_group, team, headshot_url
                 FROM cards
                 WHERE player_id = $1
                 AND season = $2`,
                [
                    prediction.player_one_id,
                    prediction.player_one_season
                ]
            );

            // Retrieves the second player's information.
            const playerTwo = await client.query(
                `SELECT player_id, name, season, position,
                        position_group, team, headshot_url
                 FROM cards
                 WHERE player_id = $1
                 AND season = $2`,
                [
                    prediction.player_two_id,
                    prediction.player_two_season
                ]
            );

            // Adds the saved matchup to the response.
            matchups.push({
                id: prediction.id,
                position: position,
                players: [
                    playerOne.rows[0],
                    playerTwo.rows[0]
                ]
            });
        }

        // Saves all database changes.
        await client.query("COMMIT");

        // Sends the matchups back to the frontend.
        res.json(matchups);

    } catch (error) {
        // Cancels database changes if something goes wrong.
        await client.query("ROLLBACK");

        console.error("Error loading prediction matchups:", error);

        res.status(500).json({
            error: "Unable to load prediction matchups."
        });

    } finally {
        // Releases the database connection.
        client.release();
    }
});