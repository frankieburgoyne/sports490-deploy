-- This file creates the tables in the Neon (Postgres) database
-- The purpose is to show "proof of life" that the database is working and can be connected to from the app

CREATE TABLE messages (
    id SERIAL PRIMARY KEY,
    text TEXT NOT NULL
);

INSERT INTO messages (text) VALUES ('Loaded data from Neon');

CREATE TABLE cards (
    player_id TEXT NOT NULL,
    season INT NOT NULL,
    name TEXT NOT NULL,
    position TEXT NOT NULL,
    position_group TEXT,
    team TEXT NOT NULL,
    headshot_url TEXT,
    season_type TEXT,
    games INT,
    passing_yards INT,
    passing_tds INT,
    rushing_yards INT,
    rushing_tds INT,
    receptions INT,
    receiving_yards INT,
    receiving_tds INT,
    def_tackles_solo INT,
    def_tackle_assists INT,
    def_tackles_for_loss INT,
    def_sacks DOUBLE PRECISION,
    def_qb_hits INT,
    def_interceptions INT,
    def_pass_defended INT,
    def_fumbles_forced INT,
    def_tds INT,
    fg_made INT,
    fg_att INT,
    fg_long INT,
    pat_made INT,
    fantasy_points DOUBLE PRECISION NOT NULL,
    PRIMARY KEY (player_id, season)
);
CREATE INDEX cards_season_team ON cards (season, team);
CREATE INDEX cards_season_group ON cards (season, position_group);