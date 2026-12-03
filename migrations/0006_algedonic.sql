CREATE TABLE alerts (
  id TEXT PRIMARY KEY, signal INTEGER NOT NULL CHECK(signal BETWEEN 1 AND 6),
  kind TEXT NOT NULL CHECK(kind IN ('dolor','placer')),
  unit TEXT NOT NULL CHECK(unit IN ('U1','U2','U3','Pagos')),
  detail TEXT NOT NULL, detected_at INTEGER NOT NULL, unit_deadline INTEGER, s3_deadline INTEGER,
  level TEXT NOT NULL CHECK(level IN ('unidad','S3','S5')),
  status TEXT NOT NULL DEFAULT 'abierta' CHECK(status IN ('abierta','resuelta','descartada')),
  resolution TEXT, resolved_at INTEGER, resolved_by TEXT REFERENCES accounts(id),
  fingerprint TEXT
);
CREATE UNIQUE INDEX alerts_open ON alerts(signal,unit) WHERE status='abierta';
CREATE INDEX alerts_fingerprint ON alerts(fingerprint);
CREATE TABLE checkout_attempts (
  id INTEGER PRIMARY KEY, buyer_id TEXT NOT NULL REFERENCES accounts(id),
  at INTEGER NOT NULL, ok INTEGER NOT NULL CHECK(ok IN (0,1)), reason TEXT
);
CREATE INDEX checkout_attempts_date ON checkout_attempts(at);
