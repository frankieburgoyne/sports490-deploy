import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

// Connection to the database
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const app = express();

// Serves the built React page
app.use(express.static(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../client/dist")));

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => console.log(`Server on port ${PORT}`));