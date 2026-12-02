import { Router } from "express";
import { pool } from "./db.js";
import { rollScore } from "./cardValue.js";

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

// Handles submitting and completing a prediction.
predictionsRouter.post("/submit", async (req, res) => {
    const userId = req.user!.id;
    const { predictionId, selectedPlayer, wager } = req.body ?? {};

    // Makes sure the prediction ID is valid.
    if (!Number.isSafeInteger(predictionId) || predictionId <= 0) {
        return res.status(400).json({
            error: "Invalid prediction ID."
        });
    }

    // Makes sure one of the two players was selected.
    if (selectedPlayer !== 1 && selectedPlayer !== 2) {
        return res.status(400).json({
            error: "Select a valid player."
        });
    }

    // Makes sure the wager is a positive whole number.
    if (!Number.isSafeInteger(wager) || wager <= 0) {
        return res.status(400).json({
            error: "Enter a valid token wager."
        });
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Retrieves and locks the user's current token balance.
        const userResult = await client.query(
            `SELECT tokens FROM users
             WHERE id = $1
             FOR UPDATE`,
            [userId]
        );

        const user = userResult.rows[0];

        // Checks that the user exists.
        if (!user) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                error: "User not found."
            });
        }

        // Checks that the user has enough tokens.
        if (wager > user.tokens) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                error: "Not enough tokens."
            });
        }

        // Retrieves the prediction belonging to this user.
        const predictionResult = await client.query(
            `SELECT * FROM predictions
             WHERE id = $1
             AND user_id = $2
             FOR UPDATE`,
            [predictionId, userId]
        );

        const prediction = predictionResult.rows[0];

        // Makes sure the prediction exists.
        if (!prediction) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                error: "Prediction not found."
            });
        }

        // Prevents the same prediction from being submitted twice.
        if (prediction.status !== "pending") {
            await client.query("ROLLBACK");

            return res.status(409).json({
                error: "This prediction is already completed."
            });
        }

        // Retrieves the first player's fantasy points.
        const playerOne = await client.query(
            `SELECT fantasy_points FROM cards
             WHERE player_id = $1
             AND season = $2`,
            [
                prediction.player_one_id,
                prediction.player_one_season
            ]
        );

        // Retrieves the second player's fantasy points.
        const playerTwo = await client.query(
            `SELECT fantasy_points FROM cards
             WHERE player_id = $1
             AND season = $2`,
            [
                prediction.player_two_id,
                prediction.player_two_season
            ]
        );

        // Makes sure both player cards exist.
        if (!playerOne.rows[0] || !playerTwo.rows[0]) {
            throw new Error("Player card not found.");
        }

        // Simulates both players using the shared scoring function.
        const playerOneScore = rollScore(
            playerOne.rows[0].fantasy_points
        );

        const playerTwoScore = rollScore(
            playerTwo.rows[0].fantasy_points
        );

        // Determines which player won the matchup.
        let winner = 0;

        if (playerOneScore > playerTwoScore) {
            winner = 1;
        } else if (playerTwoScore > playerOneScore) {
            winner = 2;
        }

        // Calculates the result and token change.
        let outcome = "tie";
        let tokenChange = 0;

        if (winner !== 0) {
            if (selectedPlayer === winner) {
                outcome = "win";
                tokenChange = wager * 2;
            } else {
                outcome = "loss";
                tokenChange = -wager;
            }
        }

        // Prevents the balance from exceeding the database integer limit.
        if (user.tokens + tokenChange > 2147483647) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                error: "Token balance limit exceeded."
            });
        }

        // Winning against Pulse Bot awards one trophy.
        const trophyChange = outcome === "win" ? 1 : 0;

        const updatedUser = await client.query(
            `UPDATE users
            SET tokens = tokens + $1,
                trophies = trophies + $2,
                fantasy_wins = fantasy_wins + $3
            WHERE id = $4
            RETURNING id, username, tokens, trophies, fantasy_wins, is_demo`,
            [tokenChange, trophyChange, outcome === "win" ? 1 : 0, userId]
        );

        // Saves the completed prediction and its results.
        await client.query(
            `UPDATE predictions
             SET selected_player = $1,
                 wager = $2,
                 player_one_score = $3,
                 player_two_score = $4,
                 token_change = $5,
                 status = 'completed',
                 resolved_at = now()
             WHERE id = $6`,
            [
                selectedPlayer,
                wager,
                playerOneScore,
                playerTwoScore,
                tokenChange,
                predictionId
            ]
        );

        // Saves the prediction and token balance together.
        await client.query("COMMIT");

        // Sends the results and updated user back to the frontend.
        res.json({
            predictionId,
            selectedPlayer,
            playerOneScore,
            playerTwoScore,
            winner,
            outcome,
            wager,
            tokenChange,
            trophyChange,
            user: updatedUser.rows[0]
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("Error submitting prediction:", error);

        res.status(500).json({
            error: "Unable to submit prediction."
        });

    } finally {
        client.release();
    }
});

// Returns completed bot matchups for the signed-in user.
// This makes saved results visible after a refresh.
predictionsRouter.get("/history", async (req, res) => {
    try {
        const { rows } = await pool.query(
            `SELECT
                p.id,
                p.position_group,
                p.selected_player,
                p.player_one_score,
                p.player_two_score,
                p.token_change,
                one_card.name AS player_one_name,
                two_card.name AS player_two_name
             FROM predictions p
             JOIN cards one_card
               ON one_card.player_id = p.player_one_id
              AND one_card.season = p.player_one_season
             JOIN cards two_card
               ON two_card.player_id = p.player_two_id
              AND two_card.season = p.player_two_season
             WHERE p.user_id = $1
               AND p.status = 'completed'
             ORDER BY p.resolved_at DESC, p.id DESC
             LIMIT 20`,
            [req.user!.id]
        );

        res.json(rows);
    } catch (error) {
        console.error("Error loading prediction history:", error);
        res.status(500).json({ error: "Unable to load matchup history." });
    }
});

// Ranks users by trophies, then wins, then net token change.
predictionsRouter.get("/leaderboard", async (_req, res) => {
    try {
        const { rows } = await pool.query(
            `SELECT
                u.id,
                u.username,
                u.trophies,
                COUNT(p.id) FILTER (
                    WHERE p.status = 'completed' AND p.token_change > 0
                )::int AS wins,
                COUNT(p.id) FILTER (
                    WHERE p.status = 'completed' AND p.token_change < 0
                )::int AS losses,
                COALESCE(SUM(p.token_change) FILTER (
                    WHERE p.status = 'completed'
                ), 0)::int AS net_tokens
             FROM users u
             LEFT JOIN predictions p ON p.user_id = u.id
             GROUP BY u.id, u.username, u.trophies
             ORDER BY u.trophies DESC, wins DESC, net_tokens DESC, u.username ASC
             LIMIT 50`
        );

        res.json(rows);
    } catch (error) {
        console.error("Error loading leaderboard:", error);
        res.status(500).json({ error: "Unable to load leaderboard." });
    }
});