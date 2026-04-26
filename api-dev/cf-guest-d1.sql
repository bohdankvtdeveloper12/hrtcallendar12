-- Run on your D1, e.g.: npx wrangler d1 execute DB --remote --file=api-dev/cf-guest-d1.sql
-- Adjust table/column names to match your existing `users` table. If `users` already
-- has id, email, first_name, last_name, you only need a counter + is_guest / guest_number.

-- Monotonic guest number
CREATE TABLE IF NOT EXISTS app_guest_seq (
  singleton INTEGER PRIMARY KEY DEFAULT 1 CHECK (singleton = 1),
  n INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO app_guest_seq (singleton, n) VALUES (1, 0);

-- Example refresh store (if you do not already have one; match your /auth/refresh)
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- If your `users` table is missing these columns, add them:
-- ALTER TABLE users ADD COLUMN is_guest INTEGER NOT NULL DEFAULT 0;
-- ALTER TABLE users ADD COLUMN guest_number INTEGER;
-- Ensure `first_name` / `last_name` (or change cf-guest-route.example.ts to your column names)
