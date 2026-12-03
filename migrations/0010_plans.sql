CREATE TABLE plans (
  id TEXT PRIMARY KEY CHECK(id IN ('gratis','visibilidad','analitico')),
  name TEXT NOT NULL, monthly_price INTEGER NOT NULL, features TEXT NOT NULL
);
INSERT INTO plans VALUES
 ('gratis','Gratis',0,'["Publicar ofertas","Gestionar despachos"]'),
 ('visibilidad','Visibilidad',5900,'["Perfil completo","Métricas de visitas y contactos"]'),
 ('analitico','Analítico',12900,'["Prestaciones de Visibilidad","Posición por producto","Demanda agregada","Ofertas por vencer y recompra propia"]');
CREATE TABLE subscriptions (
  supplier_id TEXT PRIMARY KEY REFERENCES suppliers(id),
  plan_id TEXT NOT NULL REFERENCES plans(id), started_at INTEGER NOT NULL
);
CREATE TABLE subscription_payments (
  supplier_id TEXT NOT NULL REFERENCES suppliers(id), month TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK(amount>0), plan_id TEXT NOT NULL REFERENCES plans(id),
  paid_at INTEGER NOT NULL, mode TEXT NOT NULL DEFAULT 'test' CHECK(mode='test'),
  PRIMARY KEY(supplier_id,month)
);
