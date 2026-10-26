import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const app = express();

// Reads one row from the Neon database
app.get("/api/message", async (_req, res) => {
  try {
    const { rows } = await pool.query("SELECT text FROM messages LIMIT 1");
    res.json({ text: rows[0].text });
  } catch (err) {
    console.error(err);
    res.status(500).json({ text: "Could not reach the database" });
  }
});

// Serves the built React page
app.use(express.static(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../client/dist")));

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => console.log(`Server on port ${PORT}`));