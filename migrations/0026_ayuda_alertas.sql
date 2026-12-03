-- Acompañamiento (chat o persona), quejas, alertas leídas, avisos y perfil del negocio.
ALTER TABLE assistance_requests ADD COLUMN channel TEXT NOT NULL DEFAULT 'llamada' CHECK(channel IN ('chat','whatsapp','llamada'));
ALTER TABLE assistance_requests ADD COLUMN message TEXT;
ALTER TABLE assistance_requests ADD COLUMN first_reply_at INTEGER;
ALTER TABLE assistance_requests ADD COLUMN closed_at INTEGER;
CREATE TABLE support_messages (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES assistance_requests(id),
  author TEXT NOT NULL CHECK(author IN ('usuario','equipo')),
  author_name TEXT,
  body TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX support_messages_request ON support_messages(request_id,at);
CREATE TABLE complaints (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  kind TEXT NOT NULL CHECK(kind IN ('queja','sugerencia')),
  subject TEXT NOT NULL,
  detail TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'U1',
  created_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'abierta' CHECK(status IN ('abierta','respondida')),
  response TEXT,
  responded_at INTEGER,
  responded_by TEXT
);
CREATE TABLE alert_reads (
  account_id TEXT NOT NULL REFERENCES accounts(id),
  alert_key TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY(account_id,alert_key)
);
CREATE TABLE alert_feedback (
  alert_key TEXT NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  useful INTEGER NOT NULL CHECK(useful IN (0,1)),
  at INTEGER NOT NULL,
  PRIMARY KEY(alert_key,account_id)
);
CREATE TABLE offplatform_reports (
  buyer_id TEXT NOT NULL REFERENCES accounts(id),
  week TEXT NOT NULL,
  outside INTEGER NOT NULL CHECK(outside IN (0,1)),
  at INTEGER NOT NULL,
  PRIMARY KEY(buyer_id,week)
);
CREATE TABLE announcements (
  id TEXT PRIMARY KEY,
  audience TEXT NOT NULL CHECK(audience IN ('todos','buyer','supplier')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER,
  created_by TEXT
);
CREATE TABLE business_profiles (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id),
  district TEXT,
  address TEXT,
  phone TEXT,
  receiver TEXT,
  window_text TEXT,
  daily_orders INTEGER,
  delivery_share INTEGER,
  specialty TEXT,
  wants TEXT,
  goal TEXT,
  updated_at INTEGER
);
