-- Compra en mancha (rondas con ofertas selladas), «¿Te conviene?» e invitaciones.
CREATE TABLE manchas (
  id TEXT PRIMARY KEY,
  product_id INTEGER NOT NULL,
  zone TEXT NOT NULL DEFAULT 'Lima Centro',
  stage TEXT NOT NULL DEFAULT 'demanda' CHECK(stage IN ('demanda','ofertas','confirmacion','adjudicada','sin_oferta')),
  demand_closes INTEGER NOT NULL,
  bids_close INTEGER NOT NULL,
  confirm_closes INTEGER NOT NULL,
  delivery_at INTEGER NOT NULL,
  reference_price INTEGER,
  winner_bid TEXT,
  second_bid TEXT,
  final_price INTEGER,
  final_units INTEGER,
  created_at INTEGER NOT NULL,
  created_by TEXT,
  closed_at INTEGER,
  note TEXT
);
CREATE TABLE mancha_demands (
  mancha_id TEXT NOT NULL REFERENCES manchas(id),
  buyer_id TEXT NOT NULL REFERENCES accounts(id),
  quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 99),
  ceiling INTEGER CHECK(ceiling>0),
  confirmed_at INTEGER,
  created_at INTEGER NOT NULL,
  order_id INTEGER,
  outcome TEXT,
  PRIMARY KEY(mancha_id,buyer_id)
);
CREATE TABLE mancha_bids (
  id TEXT PRIMARY KEY,
  mancha_id TEXT NOT NULL REFERENCES manchas(id),
  supplier_id TEXT NOT NULL REFERENCES suppliers(id),
  tiers TEXT NOT NULL,
  capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 10000),
  delivery_hours INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(mancha_id,supplier_id)
);
CREATE TABLE habitual_prices (
  buyer_id TEXT NOT NULL REFERENCES accounts(id),
  product_id INTEGER NOT NULL,
  supplier_name TEXT NOT NULL,
  price INTEGER NOT NULL CHECK(price>0),
  freight INTEGER NOT NULL DEFAULT 0 CHECK(freight>=0),
  delivery_hours INTEGER NOT NULL DEFAULT 48,
  monthly_qty INTEGER NOT NULL DEFAULT 1 CHECK(monthly_qty BETWEEN 1 AND 999),
  fails INTEGER NOT NULL DEFAULT 0 CHECK(fails IN (0,1)),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(buyer_id,product_id)
);
CREATE TABLE invites (
  id TEXT PRIMARY KEY,
  buyer_id TEXT NOT NULL REFERENCES accounts(id),
  kind TEXT NOT NULL CHECK(kind IN ('casero','vecino')),
  name TEXT NOT NULL,
  contact TEXT NOT NULL,
  category TEXT,
  note TEXT,
  created_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'nueva' CHECK(status IN ('nueva','contactada','registrada','descartada'))
);
