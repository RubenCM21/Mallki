CREATE TABLE campaigns (
  id TEXT PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id),
  name TEXT NOT NULL, partner TEXT, starts_at INTEGER NOT NULL, target_buyers INTEGER NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('abierta','postergada','cerrada')),
  reason TEXT, created_by TEXT REFERENCES accounts(id), created_at INTEGER NOT NULL,
  red_since INTEGER
);
