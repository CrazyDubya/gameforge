-- Accounts and faction wars
-- Both tables are queried by the API but were never created by a migration.

-- Login accounts (src/api/auth, src/middleware/admin.ts).
-- characters.player_id holds users.id.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT,
  role TEXT NOT NULL DEFAULT 'USER',
  is_active INTEGER NOT NULL DEFAULT 1, -- BOOLEAN
  last_login TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Wars between factions (src/api/faction)
CREATE TABLE IF NOT EXISTS faction_wars (
  id TEXT PRIMARY KEY,
  attacker_faction_id TEXT NOT NULL REFERENCES factions(id),
  defender_faction_id TEXT NOT NULL REFERENCES factions(id),
  status TEXT NOT NULL DEFAULT 'PENDING',
  attacker_score INTEGER NOT NULL DEFAULT 0,
  defender_score INTEGER NOT NULL DEFAULT 0,
  winner_faction_id TEXT REFERENCES factions(id),
  durable_object_id TEXT,
  started_at TEXT DEFAULT (datetime('now')),
  ends_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_faction_wars_status ON faction_wars(status);
