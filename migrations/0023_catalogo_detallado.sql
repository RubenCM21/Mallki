-- Ficha completa de cada referencia (SKU), de cada oferta y condiciones de entrega del proveedor.
ALTER TABLE products ADD COLUMN sku TEXT;
ALTER TABLE products ADD COLUMN subcategory TEXT;
ALTER TABLE products ADD COLUMN content REAL;
ALTER TABLE products ADD COLUMN unit TEXT;
ALTER TABLE products ADD COLUMN package TEXT;
ALTER TABLE products ADD COLUMN weight_kg REAL;
ALTER TABLE products ADD COLUMN storage TEXT;
ALTER TABLE products ADD COLUMN quality TEXT;
ALTER TABLE products ADD COLUMN uses TEXT;
ALTER TABLE products ADD COLUMN min_shelf_days INTEGER NOT NULL DEFAULT 0 CHECK(min_shelf_days>=0);
CREATE UNIQUE INDEX products_sku ON products(sku) WHERE sku IS NOT NULL;

ALTER TABLE offers ADD COLUMN brand TEXT;
ALTER TABLE offers ADD COLUMN origin TEXT;
ALTER TABLE offers ADD COLUMN description TEXT;
ALTER TABLE offers ADD COLUMN stock INTEGER CHECK(stock>=0);
ALTER TABLE offers ADD COLUMN min_qty INTEGER NOT NULL DEFAULT 1 CHECK(min_qty BETWEEN 1 AND 99);
ALTER TABLE offers ADD COLUMN lot_code TEXT;
ALTER TABLE offers ADD COLUMN lot_expiry INTEGER;
ALTER TABLE offers ADD COLUMN raw_name TEXT;

CREATE TABLE offer_photos (
  offer_id TEXT NOT NULL PRIMARY KEY REFERENCES offers(id) ON DELETE CASCADE,
  jpeg BLOB NOT NULL CHECK(length(jpeg) BETWEEN 5 AND 262144),
  at INTEGER NOT NULL
) STRICT;

CREATE TABLE supplier_terms (
  supplier_id TEXT PRIMARY KEY REFERENCES suppliers(id),
  delivery_days TEXT NOT NULL DEFAULT '123456',
  window_text TEXT NOT NULL DEFAULT '8:00 a 18:00',
  cutoff_hour INTEGER NOT NULL DEFAULT 17 CHECK(cutoff_hour BETWEEN 1 AND 23),
  freight INTEGER NOT NULL DEFAULT 0 CHECK(freight BETWEEN 0 AND 100000),
  free_from INTEGER CHECK(free_from>=0),
  min_order INTEGER NOT NULL DEFAULT 0 CHECK(min_order>=0),
  delivery_mode TEXT NOT NULL DEFAULT 'reparto_propio' CHECK(delivery_mode IN ('reparto_propio','courier','recojo')),
  zones TEXT NOT NULL DEFAULT 'Lima Centro',
  district TEXT,
  address TEXT,
  payment_methods TEXT NOT NULL DEFAULT 'Yape,Plin,Transferencia,Efectivo al recibir',
  returns_policy TEXT,
  sanitary_registry TEXT,
  packing_note TEXT,
  references_text TEXT,
  response_hours INTEGER NOT NULL DEFAULT 4,
  description TEXT,
  updated_at INTEGER
);

CREATE TABLE homologations (
  id TEXT PRIMARY KEY,
  supplier_id TEXT NOT NULL REFERENCES suppliers(id),
  raw TEXT NOT NULL,
  product_id INTEGER,
  confidence REAL NOT NULL,
  result TEXT NOT NULL CHECK(result IN ('automatico','revision','no_reconocido','aprobado','rechazado')),
  detail TEXT NOT NULL,
  offer TEXT,
  created_at INTEGER NOT NULL,
  reviewed_at INTEGER,
  reviewed_by TEXT REFERENCES accounts(id)
);
CREATE INDEX homologations_state ON homologations(result,created_at);
