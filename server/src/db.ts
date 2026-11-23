import pg from "pg";

// One shared connection to the Neon database, used by every file that needs it
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });