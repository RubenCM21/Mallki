CREATE TABLE supplier_visits (
  supplier_id TEXT NOT NULL REFERENCES suppliers(id), buyer_id TEXT NOT NULL REFERENCES accounts(id),
  day INTEGER NOT NULL, PRIMARY KEY(supplier_id,buyer_id,day)
);
CREATE TABLE supplier_contacts (
  id TEXT PRIMARY KEY, supplier_id TEXT NOT NULL REFERENCES suppliers(id), buyer_id TEXT NOT NULL REFERENCES accounts(id),
  message TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX supplier_contacts_date ON supplier_contacts(supplier_id,created_at);
