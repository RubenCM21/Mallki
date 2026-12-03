CREATE TABLE assistance_requests (
  id TEXT PRIMARY KEY, buyer_id TEXT NOT NULL REFERENCES accounts(id), week TEXT NOT NULL,
  topic TEXT NOT NULL CHECK(topic IN ('registro','primer_pedido','reclamo','otro')),
  status TEXT NOT NULL DEFAULT 'pendiente' CHECK(status IN ('pendiente','atendida','en_espera')),
  created_at INTEGER NOT NULL, attended_at INTEGER
);
CREATE INDEX assistance_week ON assistance_requests(week,status);
