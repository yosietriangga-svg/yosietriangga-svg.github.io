CREATE TABLE IF NOT EXISTS links (
  id TEXT PRIMARY KEY,
  title TEXT,
  channel TEXT NOT NULL,
  dest TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  link_id TEXT NOT NULL,
  started_at INTEGER NOT NULL
);
