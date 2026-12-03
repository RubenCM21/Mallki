INSERT INTO proposals(id,title,trigger_text,status) VALUES
 ('P1','Desdoblar panaderías','Más de 30 % del volumen de U1 durante 8 semanas.','registrada'),
 ('P2','Incorporar perecibles','Al menos 90 % de precios vigentes durante 12 semanas y sin cadena de frío propia.','registrada'),
 ('P3','Pasar al motor predictivo','Activación de al menos 40 % y experimento X3 con al menos 60 % de acierto.','registrada'),
 ('P4','Integrar un gran distribuidor','Ningún proveedor con 30 % o más de una categoría y el mismo ranking para todos.','registrada'),
 ('P5','Evaluar el papel de Analítica','Cierre del piloto en el mes 6.','registrada'),
 ('P6','Desdoblar una categoría de proveedores','Más de 50 proveedores activos en una categoría durante 8 semanas y M2 en rojo (S).','registrada'),
 ('P7','Evaluar un segundo clúster','17 de 24 referencias en 3 revisiones mensuales, activación de al menos 40 % y recompra de al menos 30 % durante 2 meses, indicador 12 de 1 o menos (S).','registrada'),
 ('P8','Logística propia o trato preferente','Respuesta negativa por defecto según las políticas de identidad.','descartada');
CREATE TABLE adoption_reviews (
  month TEXT PRIMARY KEY, activation REAL, repeat_pct REAL, interventions INTEGER NOT NULL
);
