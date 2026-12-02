-- Up Migration
-- Change fantasy wins trophy rating system.

ALTER TABLE users
  RENAME COLUMN fantasy_wins TO fantasy_trophies;

ALTER TABLE fantasy_results
  ADD COLUMN trophy_change INT NOT NULL DEFAULT 0;

-- Down Migration
ALTER TABLE fantasy_results DROP COLUMN trophy_change;
ALTER TABLE users RENAME COLUMN fantasy_trophies TO fantasy_wins;