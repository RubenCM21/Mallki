ALTER TABLE suppliers ADD COLUMN status TEXT NOT NULL DEFAULT 'activo'
  CHECK(status IN ('pendiente','activo','en_revision','suspendido','rechazado'));
UPDATE suppliers SET status='suspendido' WHERE enabled=0;
ALTER TABLE suppliers ADD COLUMN ruc TEXT;
ALTER TABLE suppliers ADD COLUMN phone TEXT;
ALTER TABLE suppliers ADD COLUMN applied_at INTEGER;
ALTER TABLE suppliers ADD COLUMN reviewed_at INTEGER;
ALTER TABLE suppliers ADD COLUMN reviewed_by TEXT REFERENCES accounts(id);
ALTER TABLE suppliers ADD COLUMN review_note TEXT;
CREATE TABLE supplier_events (
  id INTEGER PRIMARY KEY, supplier_id TEXT NOT NULL REFERENCES suppliers(id),
  from_status TEXT, to_status TEXT NOT NULL, reason TEXT NOT NULL,
  actor TEXT REFERENCES accounts(id), at INTEGER NOT NULL
);
CREATE TABLE ratings (
  order_id INTEGER NOT NULL, supplier_id TEXT NOT NULL,
  score INTEGER NOT NULL CHECK(score BETWEEN 1 AND 5), comment TEXT, created_at INTEGER NOT NULL,
  PRIMARY KEY(order_id,supplier_id),
  FOREIGN KEY(order_id,supplier_id) REFERENCES order_suppliers(order_id,supplier_id)
);
CREATE INDEX ratings_supplier_date ON ratings(supplier_id,created_at);
