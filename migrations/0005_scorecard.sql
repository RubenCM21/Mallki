ALTER TABLE accounts ADD COLUMN created_at INTEGER;
ALTER TABLE accounts ADD COLUMN business_category TEXT;
CREATE TABLE indicators (
  n INTEGER PRIMARY KEY CHECK(n BETWEEN 1 AND 15),
  name TEXT NOT NULL, gap TEXT NOT NULL, target TEXT NOT NULL,
  goal REAL NOT NULL, alert REAL NOT NULL, action REAL NOT NULL,
  direction TEXT NOT NULL CHECK(direction IN ('up','down')),
  source TEXT NOT NULL CHECK(source IN ('real','simulado'))
);
INSERT INTO indicators VALUES
 (1,'Compradores activos','B3','200',200,150,100,'up','real'),
 (2,'Activación','B3','≥40 %',40,35,30,'up','real'),
 (3,'Recompra','B3','≥30 %',30,25,20,'up','real'),
 (4,'Proveedores activos','B1','50',50,40,30,'up','real'),
 (5,'Cobertura','B1','≥70 % (17 de 24)',70,60,50,'up','real'),
 (6,'Frescura de precios','B2','100 % vigentes',100,95,90,'up','real'),
 (7,'Precisión de alertas','B2','≥60 %',60,50,40,'up','simulado'),
 (8,'Discrepancia de precio','B2','<0.5 %',0.499999,0.5,0.5,'down','real'),
 (9,'Valor de pedidos pagados','B1','Creciente',0.000001,0,-10,'up','real'),
 (10,'Pérdida de compradores','B3','<15 %',14.999999,20,25,'down','real'),
 (11,'Pedidos cerrados fuera','B4','≤30 %',30,40,50,'down','simulado'),
 (12,'Intervenciones del Sistema 3','B1','≤2 por unidad/mes, hacia 0',2,3,4,'down','real'),
 (13,'Absorción horizontal del Sistema 2','B1','≥85 %',85,75,65,'up','simulado'),
 (14,'Acuerdos cumplidos','B1','100 %',100,90,80,'up','real'),
 (15,'Hallazgos corregidos','B2','100 %',100,90,80,'up','real');
