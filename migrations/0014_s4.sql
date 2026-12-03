CREATE TABLE s4_signals (
  id TEXT PRIMARY KEY, dimension TEXT NOT NULL CHECK(dimension IN ('D1','D2','D3','D4','D5','D6')),
  event TEXT NOT NULL, source TEXT NOT NULL, impact TEXT, created_at INTEGER NOT NULL,
  created_by TEXT REFERENCES accounts(id)
);
CREATE TABLE proposals (
  id TEXT PRIMARY KEY CHECK(id GLOB 'P[1-8]'), title TEXT NOT NULL, trigger_text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'registrada'
    CHECK(status IN ('registrada','disparador_cumplido','en_S3','experimento','votacion','aprobada','descartada')),
  updated_at INTEGER, evidence TEXT
);
CREATE TABLE strategy_reviews (
  week TEXT PRIMARY KEY, bakery_pct REAL, active_groceries INTEGER NOT NULL,
  active_packages INTEGER NOT NULL, curation_red INTEGER NOT NULL
);
