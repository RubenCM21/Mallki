-- Bitácora de decisiones del equipo: toda acción con poder de administrador queda registrada.
CREATE TABLE admin_log (
  id TEXT PRIMARY KEY,
  at INTEGER NOT NULL,
  actor TEXT NOT NULL,
  founder_no INTEGER,
  action TEXT NOT NULL,
  target TEXT,
  detail TEXT
);
CREATE INDEX admin_log_date ON admin_log(at DESC);
