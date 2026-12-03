CREATE TABLE interventions (
  id TEXT PRIMARY KEY, channel TEXT NOT NULL CHECK(channel IN ('C3','C4')),
  unit TEXT NOT NULL, cause TEXT NOT NULL, decision TEXT, deadline INTEGER,
  created_at INTEGER NOT NULL, closed_at INTEGER, source TEXT
);
CREATE INDEX interventions_unit_date ON interventions(unit,created_at);
CREATE TABLE resource_allocations (
  id INTEGER PRIMARY KEY, resource TEXT NOT NULL CHECK(resource IN ('RA1','RA2','RA3','RA4')),
  u1_pct INTEGER NOT NULL, u2_pct INTEGER NOT NULL, u3_pct INTEGER NOT NULL DEFAULT 0,
  commitment TEXT NOT NULL, rule TEXT NOT NULL, valid_from INTEGER NOT NULL,
  fulfilled INTEGER CHECK(fulfilled IN (0,1)),
  CHECK(u1_pct>=0 AND u2_pct>=0 AND u3_pct>=0 AND u1_pct+u2_pct+u3_pct=100)
);
CREATE TABLE coverage_reviews (
  month TEXT PRIMARY KEY, covered INTEGER NOT NULL, reviewed_at INTEGER NOT NULL
);
CREATE TRIGGER record_claim_intervention AFTER UPDATE OF escalated_at ON claims
WHEN OLD.escalated_at IS NULL AND NEW.escalated_at IS NOT NULL BEGIN
  INSERT OR IGNORE INTO interventions(id,channel,unit,cause,created_at,source)
  VALUES('claim:' || NEW.id,'C3','U1',
    CASE WHEN NEW.amount>55000 THEN 'Decisión 15. Reclamo sobre 0.1 UIT' ELSE 'Reclamo sin cerrar en 48 h' END,
    NEW.escalated_at,'M8');
END;
