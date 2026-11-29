-- Up Migration

-- Stores player prediction matchups for each user
CREATE TABLE predictions (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,

    position_group TEXT NOT NULL CHECK (
        position_group IN ('QB', 'RB', 'WR', 'TE', 'K', 'DL', 'LB', 'DB')
    ),

    -- Stores both players and their seasons
    player_one_id TEXT NOT NULL,
    player_one_season INT NOT NULL,
    player_two_id TEXT NOT NULL,
    player_two_season INT NOT NULL,

    -- Stores the selected player and wager amount
    selected_player INT CHECK (selected_player IN (1, 2)),
    wager INT CHECK (wager > 0),

    -- Stores the simulated scores and token outcome
    player_one_score DOUBLE PRECISION,
    player_two_score DOUBLE PRECISION,
    token_change INT,

    -- Tracks whether the matchup is completed
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'completed')),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    resolved_at TIMESTAMPTZ,

    -- Connects the first player to the cards table
    FOREIGN KEY (player_one_id, player_one_season)
        REFERENCES cards(player_id, season),

    -- Connects the second player to the cards table
    FOREIGN KEY (player_two_id, player_two_season)
        REFERENCES cards(player_id, season),

    -- Prevents the same player card from appearing twice
    CHECK (
        player_one_id <> player_two_id
        OR player_one_season <> player_two_season
    )
);

-- Makes it easier to retrieve a user's predictions
CREATE INDEX predictions_user_idx
    ON predictions(user_id);

-- Allows one pending matchup per position for each user
CREATE UNIQUE INDEX predictions_pending_idx
    ON predictions(user_id, position_group)
    WHERE status = 'pending';

-- Down Migration

DROP TABLE predictions;