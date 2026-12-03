-- Plan Predictivo: señales del mercado, series y precios históricos. Dos planes: Gratis y Predictivo.
CREATE TABLE market_series (
  series TEXT NOT NULL,
  day TEXT NOT NULL,
  value REAL NOT NULL,
  source TEXT NOT NULL,
  live INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(series,day)
);
CREATE TABLE market_signals (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT 'nacional' CHECK(scope IN ('nacional','mundial')),
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  source TEXT NOT NULL,
  url TEXT,
  published_on TEXT NOT NULL,
  fetched_at INTEGER NOT NULL,
  probability INTEGER NOT NULL DEFAULT 3 CHECK(probability BETWEEN 1 AND 5),
  impact INTEGER NOT NULL DEFAULT 3 CHECK(impact BETWEEN 1 AND 5),
  affects TEXT NOT NULL DEFAULT '',
  action TEXT,
  live INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_by TEXT
);
CREATE TABLE market_refresh (
  source TEXT PRIMARY KEY,
  ok INTEGER NOT NULL,
  detail TEXT,
  at INTEGER NOT NULL,
  last_ok INTEGER
);
CREATE TABLE price_history (
  product_id INTEGER NOT NULL,
  week INTEGER NOT NULL,
  price INTEGER NOT NULL,
  source TEXT NOT NULL DEFAULT 'demostracion',
  PRIMARY KEY(product_id,week)
);

ALTER TABLE plans ADD COLUMN active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1));
ALTER TABLE plans ADD COLUMN tagline TEXT;
UPDATE plans SET tagline='Todo lo necesario para vender bien',
  features='["Publicar ofertas con ficha completa y fotos","Homologación automática de productos","Condiciones de entrega, flete y pedido mínimo","Gestión de pedidos con control de lote y vencimiento","Perfil completo visible para compradores","Visitas y consultas recibidas","Saldo de comisión 2.5 % y estado de cuenta","Participar en compras en mancha","Alertas de vigencia, pedidos y reclamos","Ayuda por chat o con una persona"]'
WHERE id='gratis';
UPDATE subscriptions SET plan_id='gratis' WHERE plan_id='visibilidad';
UPDATE plans SET active=0 WHERE id='visibilidad';
UPDATE plans SET name='Predictivo', tagline='Estudia tu negocio y el mercado para anticiparte',
  features='["Todo lo del plan Gratis","Mi mercado: posición por producto y demanda agregada","Pronóstico de precio y demanda a 4 y 8 semanas","Señales nacionales y mundiales con fuente y fecha","Riesgos de clima, política, economía y transporte","Salud del negocio y plan de acción de 30 días","Qué ofrecer, cuánto abastecer y cuándo","Tendencias del consumidor y tecnología útil","Acierto medido del pronóstico"]'
WHERE id='analitico';
