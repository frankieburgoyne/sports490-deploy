ALTER TABLE users
  ADD COLUMN IF NOT EXISTS fantasy_wins INT NOT NULL DEFAULT 0;

CREATE TABLE fantasy_contests (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  season INT NOT NULL,
  entry_fee INT NOT NULL DEFAULT 200 CHECK (entry_fee = 200),
  status TEXT NOT NULL DEFAULT 'drafting' CHECK (status IN ('drafting', 'final')),
  current_pick INT NOT NULL DEFAULT 0 CHECK (current_pick BETWEEN 0 AND 25),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE TABLE fantasy_draft_picks (
  id SERIAL PRIMARY KEY,
  contest_id INT NOT NULL REFERENCES fantasy_contests(id) ON DELETE CASCADE,
  pick_number INT NOT NULL CHECK (pick_number BETWEEN 0 AND 24),
  team_key TEXT NOT NULL CHECK (team_key IN ('USER', 'BOT_1', 'BOT_2', 'BOT_3', 'BOT_4')),
  slot TEXT NOT NULL CHECK (slot IN ('QB', 'RB', 'WR', 'TE', 'FLEX')),
  player_id TEXT NOT NULL,
  season INT NOT NULL,
  player_name TEXT NOT NULL,
  position_group TEXT NOT NULL CHECK (position_group IN ('QB', 'RB', 'WR', 'TE')),
  fantasy_points DOUBLE PRECISION NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (contest_id, pick_number),
  UNIQUE (contest_id, team_key, slot),
  UNIQUE (contest_id, player_id, season),
  FOREIGN KEY (player_id, season) REFERENCES cards(player_id, season)
);

CREATE TABLE fantasy_results (
  contest_id INT NOT NULL REFERENCES fantasy_contests(id) ON DELETE CASCADE,
  team_key TEXT NOT NULL CHECK (team_key IN ('USER', 'BOT_1', 'BOT_2', 'BOT_3', 'BOT_4')),
  team_name TEXT NOT NULL,
  total_points DOUBLE PRECISION NOT NULL,
  finish_position INT NOT NULL CHECK (finish_position BETWEEN 1 AND 5),
  prize_tokens INT NOT NULL DEFAULT 0,
  PRIMARY KEY (contest_id, team_key),
  UNIQUE (contest_id, finish_position)
);

CREATE INDEX fantasy_contests_user_idx ON fantasy_contests(user_id, created_at DESC);
CREATE INDEX fantasy_draft_picks_contest_idx ON fantasy_draft_picks(contest_id, pick_number);

-- Down Migration
DROP TABLE IF EXISTS fantasy_results;
DROP TABLE IF EXISTS fantasy_draft_picks;
DROP TABLE IF EXISTS fantasy_contests;
ALTER TABLE users DROP COLUMN IF EXISTS fantasy_wins;