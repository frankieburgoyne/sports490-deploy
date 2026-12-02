import express, { Router } from "express";
import type { Express, NextFunction, Request, Response } from "express";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import passport from "passport";
import passportLocal from "passport-local";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { pool } from "./db.js";

// define the shape of req.user, so TypeScript knows what it is
declare global {
  namespace Express {
    interface User {
      id: number;
      username: string;
      tokens: number;
      trophies: number;
      fantasy_trophies: number;
      is_demo: boolean;
    }
  }
}

const LocalStrategy = passportLocal.Strategy;
const PgStore = connectPgSimple(session);
const USER_COLUMNS = "id, username, tokens, trophies, fantasy_trophies, is_demo";

// Generate a recovery code
function newRecoveryCode(): string {
  return randomBytes(8).toString("hex").toUpperCase().match(/.{4}/g)!.join("-");
}

function normalizeCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function cleanUsername(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

// Sets up sessions and passport 
export function setupAuth(app: Express) {
  if (!process.env.SESSION_SECRET) {
    throw new Error("SESSION_SECRET is not set. Add it to server/.env (and to Render's Environment settings).");
  }

  app.set("trust proxy", 1); // Render sits in front of the server; needed for secure cookies
  app.use(express.json());
  app.use(
    session({
      store: new PgStore({ pool, tableName: "session" }),
      secret: process.env.SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: "auto", 
        maxAge: 7 * 24 * 60 * 60 * 1000,
      },
    }),
  );

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        const { rows } = await pool.query(
          `SELECT ${USER_COLUMNS}, password_hash FROM users WHERE username = $1`,
          [cleanUsername(username)],
        );
        const row = rows[0];
        if (!row || !(await bcrypt.compare(password, row.password_hash))) {
          return done(null, false);
        }
        const { password_hash, ...user } = row;
        return done(null, user);
      } catch (err) {
        return done(err);
      }
    }),
  );

  // The session ticket only stores the user's id
  passport.serializeUser((user, done) => done(null, user.id));
  passport.deserializeUser<number>(async (id, done) => {
    try {
      const { rows } = await pool.query(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [id]);
      done(null, rows[0] ?? false);
    } catch (err) {
      done(err);
    }
  });

  app.use(passport.initialize());
  app.use(passport.session());
}

export function requireLogin(req: Request, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ error: "Please log in first." });
  next();
}

export const authRouter = Router();

// Create an account. Returns the recovery code 
authRouter.post("/signup", async (req, res, next) => {
  const username = cleanUsername(req.body?.username);
  const password = String(req.body?.password ?? "");
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    return res.status(400).json({ error: "Username must be 3-20 letters, numbers or underscores." });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: "Password must be at least 8 characters." });
  }

  const recoveryCode = newRecoveryCode();
  const passwordHash = await bcrypt.hash(password, 10);
  const recoveryHash = await bcrypt.hash(normalizeCode(recoveryCode), 10);

  try {
    const { rows } = await pool.query(
      `INSERT INTO users (username, password_hash, recovery_code_hash)
       VALUES ($1, $2, $3) RETURNING ${USER_COLUMNS}`,
      [username, passwordHash, recoveryHash],
    );
    req.login(rows[0], (err) => {
      if (err) return next(err);
      res.status(201).json({ user: rows[0], recoveryCode });
    });
  } catch (err: any) {
    if (err.code === "23505") {
      return res.status(409).json({ error: "That username is already taken." });
    }
    throw err;
  }
});

authRouter.post("/login", (req, res, next) => {
  passport.authenticate("local", (err: unknown, user: Express.User | false) => {
    if (err) return next(err);
    if (!user) return res.status(401).json({ error: "Wrong username or password." });
    req.login(user, (loginErr) => {
      if (loginErr) return next(loginErr);
      res.json({ user });
    });
  })(req, res, next);
});

authRouter.post("/logout", (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    res.json({ ok: true });
  });
});

// Returns the currently logged-in user, or null if not logged in
authRouter.get("/me", (req, res) => {
  res.json({ user: req.user ?? null });
});

// Forgot password: username + recovery code + new password. Issues a new recovery code.
authRouter.post("/reset", async (req, res) => {
  const username = cleanUsername(req.body?.username);
  const recoveryCode = String(req.body?.recoveryCode ?? "");
  const newPassword = String(req.body?.newPassword ?? "");
  if (newPassword.length < 8) {
    return res.status(400).json({ error: "Password must be at least 8 characters." });
  }

  const { rows } = await pool.query("SELECT id, recovery_code_hash FROM users WHERE username = $1", [username]);
  const row = rows[0];
  const ok = row && (await bcrypt.compare(normalizeCode(recoveryCode), row.recovery_code_hash));
  if (!ok) {
    return res.status(400).json({ error: "That username and recovery code do not match." });
  }

  const newCode = newRecoveryCode();
  await pool.query("UPDATE users SET password_hash = $1, recovery_code_hash = $2 WHERE id = $3", [
    await bcrypt.hash(newPassword, 10),
    await bcrypt.hash(normalizeCode(newCode), 10),
    row.id,
  ]);
  res.json({ recoveryCode: newCode });
});