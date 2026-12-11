-- ============================================================================
--  IPL Cricket Sports Management System - database schema
--  Active backend: SQLite (see config.DB_BACKEND).
--
--  MySQL mapping (1:1 with the statements below):
--    INTEGER PRIMARY KEY AUTOINCREMENT  ->  INT AUTO_INCREMENT PRIMARY KEY
--    TEXT                               ->  VARCHAR(...)/TEXT
--    REAL                               ->  DECIMAL(14,2)
--    CHECK (col IN ('a','b'))           ->  ENUM('a','b')
--    datetime('now')                    ->  CURRENT_TIMESTAMP
--  The application talks to the database through database.py using the "?"
--  placeholder, which is rewritten to "%s" when DB_BACKEND=mysql, so the very
--  same queries run on both engines.
-- ============================================================================

-- Admin operators (separate table keeps a clean admin/player permission split).
CREATE TABLE IF NOT EXISTS admins (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT    NOT NULL,
    email         TEXT    NOT NULL UNIQUE,
    password_hash TEXT    NOT NULL,
    created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Team managers (franchise owners / managers).
CREATE TABLE IF NOT EXISTS managers (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT    NOT NULL,
    email         TEXT    NOT NULL UNIQUE,
    password_hash TEXT    NOT NULL,
    team_name     TEXT,
    created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Registered players.  approval_status drives auction eligibility.
CREATE TABLE IF NOT EXISTS players (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name         TEXT    NOT NULL,
    email             TEXT    NOT NULL UNIQUE,
    password_hash     TEXT    NOT NULL,
    mobile            TEXT    NOT NULL,
    date_of_birth     TEXT    NOT NULL,
    country           TEXT    NOT NULL,
    photo             TEXT,
    playing_role      TEXT    NOT NULL CHECK (playing_role IN ('Batsman','Bowler','All-Rounder','Wicketkeeper')),
    batting_style     TEXT    NOT NULL,
    bowling_style     TEXT    NOT NULL,
    previous_team     TEXT,
    cricket_experience TEXT,
    approval_status   TEXT    NOT NULL DEFAULT 'Pending' CHECK (approval_status IN ('Pending','Approved','Rejected')),
    rejection_reason  TEXT,
    is_active         INTEGER NOT NULL DEFAULT 1,
    created_at        TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at        TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Leagues created by the admin.  Players register against these.
CREATE TABLE IF NOT EXISTS leagues (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    name                    TEXT    NOT NULL,
    season                  TEXT    NOT NULL,
    description             TEXT,
    registration_open_date  TEXT,
    registration_close_date TEXT,
    eligibility             TEXT,
    base_price              REAL    NOT NULL DEFAULT 0,
    status                  TEXT    NOT NULL DEFAULT 'Open' CHECK (status IN ('Open','Closed')),
    created_at              TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- A player's request to join a league, reviewed by the admin.
CREATE TABLE IF NOT EXISTS league_registrations (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    league_id       INTEGER NOT NULL,
    player_id       INTEGER NOT NULL,
    status          TEXT    NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Approved','Rejected')),
    base_price      REAL    NOT NULL DEFAULT 0,
    notes           TEXT,
    requested_at    TEXT    NOT NULL DEFAULT (datetime('now')),
    decided_at      TEXT,
    UNIQUE (league_id, player_id),
    FOREIGN KEY (league_id) REFERENCES leagues(id) ON DELETE CASCADE,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
);

-- In-app notifications surfaced on the player dashboard.
CREATE TABLE IF NOT EXISTS notifications (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id  INTEGER NOT NULL,
    title      TEXT    NOT NULL,
    message    TEXT    NOT NULL,
    is_read    INTEGER NOT NULL DEFAULT 0,
    created_at TEXT    NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_players_status      ON players(approval_status);
CREATE INDEX IF NOT EXISTS idx_lreg_player         ON league_registrations(player_id);
CREATE INDEX IF NOT EXISTS idx_lreg_league         ON league_registrations(league_id);
CREATE INDEX IF NOT EXISTS idx_notifications_player ON notifications(player_id);
