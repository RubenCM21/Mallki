-- Modelo del Sistema Viable visible: protocolos del S5, oscilaciones y reunión del S2, curaduría y sondeos nuevos.
CREATE TABLE protocols (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  required INTEGER NOT NULL,
  touches_core INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'inactivo' CHECK(status IN ('inactivo','activo','rechazado')),
  activated_at INTEGER,
  updated_at INTEGER
);
INSERT INTO protocols(id,title,description,required,touches_core) VALUES
 ('nino','Protocolo El Niño','Mientras dure la alerta, los precios se confirman cada 3 días (en lugar de 7) y el comparador muestra alternativas para los productos con alza.',4,0),
 ('predictivo_compradores','Cobrar el Plan Predictivo a compradores','Cambia la política PI4 (el comprador no paga). Por ser núcleo, necesita el voto de los cinco fundadores.',5,1);
CREATE TABLE protocol_votes (
  protocol_id TEXT NOT NULL REFERENCES protocols(id),
  founder_no INTEGER NOT NULL CHECK(founder_no BETWEEN 1 AND 5),
  vote INTEGER NOT NULL CHECK(vote IN (0,1)),
  at INTEGER NOT NULL,
  PRIMARY KEY(protocol_id,founder_no)
);
CREATE TABLE oscillations (
  id TEXT PRIMARY KEY,
  mechanism TEXT NOT NULL,
  units TEXT NOT NULL,
  description TEXT NOT NULL,
  detected_at INTEGER NOT NULL,
  resolved_at INTEGER,
  level TEXT CHECK(level IN ('S2','S3')),
  resolution TEXT,
  created_by TEXT,
  fingerprint TEXT
);
CREATE UNIQUE INDEX oscillations_fingerprint ON oscillations(fingerprint) WHERE fingerprint IS NOT NULL;
CREATE TABLE s2_meetings (
  week TEXT PRIMARY KEY,
  held_at INTEGER NOT NULL,
  attendees TEXT NOT NULL,
  agenda TEXT NOT NULL,
  agreements TEXT NOT NULL,
  minutes INTEGER NOT NULL DEFAULT 15,
  created_by TEXT
);
CREATE TABLE supplier_checks (
  supplier_id TEXT NOT NULL REFERENCES suppliers(id),
  item TEXT NOT NULL CHECK(item IN ('ruc','sanitario','referencias','entrega','catalogo')),
  ok INTEGER NOT NULL CHECK(ok IN (0,1)),
  note TEXT,
  at INTEGER NOT NULL,
  actor TEXT,
  PRIMARY KEY(supplier_id,item)
);
CREATE TABLE campaign_tasks (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id),
  title TEXT NOT NULL,
  founder_no INTEGER NOT NULL CHECK(founder_no BETWEEN 1 AND 5),
  done_at INTEGER
);
ALTER TABLE campaigns ADD COLUMN unit TEXT NOT NULL DEFAULT 'U1';
ALTER TABLE campaigns ADD COLUMN owner_founder INTEGER;
ALTER TABLE campaigns ADD COLUMN budget INTEGER NOT NULL DEFAULT 0;

CREATE TABLE audits_new (
  id TEXT PRIMARY KEY, probe INTEGER NOT NULL CHECK(probe BETWEEN 1 AND 7),
  founder_no INTEGER NOT NULL CHECK(founder_no BETWEEN 1 AND 5), target TEXT NOT NULL,
  result TEXT NOT NULL CHECK(result IN ('ok','hallazgo')), finding TEXT,
  created_at INTEGER NOT NULL, corrected_at INTEGER
);
INSERT INTO audits_new SELECT id,probe,founder_no,target,result,finding,created_at,corrected_at FROM audits;
DROP TABLE audits;
ALTER TABLE audits_new RENAME TO audits;

-- Precisión de alertas, cierres fuera y absorción del S2 se calculan con registros de la plataforma.
UPDATE indicators SET source='real' WHERE n IN (7,11,13);
