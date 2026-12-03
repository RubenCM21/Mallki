CREATE TABLE audits (
  id TEXT PRIMARY KEY, probe INTEGER NOT NULL CHECK(probe BETWEEN 1 AND 4),
  founder_no INTEGER NOT NULL CHECK(founder_no BETWEEN 1 AND 5), target TEXT NOT NULL,
  result TEXT NOT NULL CHECK(result IN ('ok','hallazgo')), finding TEXT,
  created_at INTEGER NOT NULL, corrected_at INTEGER
);
