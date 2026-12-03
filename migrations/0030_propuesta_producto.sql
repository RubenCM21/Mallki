-- Ruta para productos que no están en el catálogo: el proveedor propone los datos
-- y el equipo crea la ficha estándar (o la une a una existente).
ALTER TABLE homologations ADD COLUMN proposal TEXT;
