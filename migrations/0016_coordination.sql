CREATE TABLE ranking_changes (
  id TEXT PRIMARY KEY, description TEXT NOT NULL, announced_at INTEGER NOT NULL, effective_at INTEGER NOT NULL,
  created_by TEXT REFERENCES accounts(id), CHECK(effective_at>=announced_at+259200)
);
ALTER TABLE suppliers ADD COLUMN weekly_capacity INTEGER CHECK(weekly_capacity>0);
