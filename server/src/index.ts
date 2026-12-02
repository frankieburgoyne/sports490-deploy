import express from "express";
import path from "node:path";
import { fantasyRouter } from "./fantasy.js";
import { fileURLToPath } from "node:url";
import { setupAuth, authRouter, requireLogin } from "./auth.js";
import { cardsRouter } from "./cards.js";
import { predictionsRouter } from "./predictions.js";
import { demoRouter } from "./demo.js";

const app = express();

setupAuth(app);
app.use("/api/auth", authRouter);
app.use("/api/demo", requireLogin, demoRouter);
app.use("/api/cards", requireLogin, cardsRouter);
app.use("/api/predictions", requireLogin, predictionsRouter);
app.use("/api/fantasy", requireLogin, fantasyRouter);
app.use("/api", (_req, res) => res.status(404).json({ error: "Not found" }));

// Serves the built React page
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../client/dist");
app.use(express.static(clientDist));
// Any other address (like /login) gets the React page, and React decides what to show
app.get("/{*splat}", (_req, res) => res.sendFile(path.join(clientDist, "index.html")));

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => console.log(`Server on port ${PORT}`));