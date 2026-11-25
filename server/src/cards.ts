import { Router } from "express";
import { getCards, getSeasons, getTeams } from "./cardValue.js";

export const cardsRouter = Router();

// gets all seasons in the database, most recent first
cardsRouter.get("/seasons", async (_req, res) => {
    res.json(await getSeasons());
});

// gets all teams in a season, alphabetically
cardsRouter.get("/teams", async (req, res) => {
    const season = Number(req.query.season);
    if (!Number.isInteger(season)) return res.status(400).json({ error: "season is required" });
    res.json(await getTeams(season));
});

// gets all cards for a season, team, and optionally position group
cardsRouter.get("/", async (req, res) => {
    const season = Number(req.query.season);
    const team = String(req.query.team ?? "");
    if (!Number.isInteger(season) || !team) {
    return res.status(400).json({ error: "season and team are required" });
}
    const group = req.query.group ? String(req.query.group) : undefined;
    res.json(await getCards({ season, team, positionGroup: group }));
});