-- Academia: escala de cinturones con puntas + pensión personalizada por alumno.

ALTER TABLE alumno ADD COLUMN IF NOT EXISTS monto_mensualidad NUMERIC;
COMMENT ON COLUMN alumno.monto_mensualidad IS 'Pensión personalizada del alumno. NULL usa el monto del plan.';

-- Conserva IDs existentes para no romper alumnos ni historial.
UPDATE grado_marcial SET nombre = 'Blanco', color_cinturon = 'Blanco', nivel = 1, descripcion = '10º kup' WHERE id_grado = 1;
UPDATE grado_marcial SET nombre = 'Amarillo', color_cinturon = 'Amarillo', nivel = 3, descripcion = '8º kup' WHERE id_grado = 2;
UPDATE grado_marcial SET nombre = 'Amarillo punta verde', color_cinturon = 'Amarillo', nivel = 4, descripcion = '7º kup' WHERE id_grado = 3;
UPDATE grado_marcial SET nombre = 'Verde', color_cinturon = 'Verde', nivel = 5, descripcion = '6º kup' WHERE id_grado = 4;
UPDATE grado_marcial SET nombre = 'Azul', color_cinturon = 'Azul', nivel = 7, descripcion = '4º kup' WHERE id_grado = 5;
UPDATE grado_marcial SET nombre = 'Rojo', color_cinturon = 'Rojo', nivel = 9, descripcion = '2º kup' WHERE id_grado = 6;
UPDATE grado_marcial SET nombre = 'Negro 1er Dan', color_cinturon = 'Negro', nivel = 11, descripcion = '1º dan' WHERE id_grado = 7;
UPDATE grado_marcial SET nivel = 12, descripcion = '2º dan' WHERE id_grado = 8;
UPDATE grado_marcial SET nivel = 13, descripcion = '3º dan' WHERE id_grado = 9;
UPDATE grado_marcial SET nivel = 14, descripcion = '4º dan' WHERE id_grado = 12;
UPDATE grado_marcial SET nivel = 15, descripcion = '5º dan' WHERE id_grado = 10;
UPDATE grado_marcial SET nivel = 16, descripcion = '6º dan' WHERE id_grado = 11;
UPDATE grado_marcial SET nivel = 17, descripcion = '7º dan' WHERE id_grado = 14;
UPDATE grado_marcial SET nivel = 18, descripcion = '8º dan' WHERE id_grado = 15;
UPDATE grado_marcial SET nivel = 19, descripcion = '9º dan' WHERE id_grado = 13;

INSERT INTO grado_marcial (nombre, color_cinturon, nivel, descripcion)
SELECT 'Blanco punta amarilla', 'Blanco', 2, '9º kup'
WHERE NOT EXISTS (SELECT 1 FROM grado_marcial WHERE nombre = 'Blanco punta amarilla');

INSERT INTO grado_marcial (nombre, color_cinturon, nivel, descripcion)
SELECT 'Verde punta azul', 'Verde', 6, '5º kup'
WHERE NOT EXISTS (SELECT 1 FROM grado_marcial WHERE nombre = 'Verde punta azul');

INSERT INTO grado_marcial (nombre, color_cinturon, nivel, descripcion)
SELECT 'Azul punta roja', 'Azul', 8, '3º kup'
WHERE NOT EXISTS (SELECT 1 FROM grado_marcial WHERE nombre = 'Azul punta roja');

INSERT INTO grado_marcial (nombre, color_cinturon, nivel, descripcion)
SELECT 'Rojo punta negro', 'Rojo', 10, '1º kup'
WHERE NOT EXISTS (SELECT 1 FROM grado_marcial WHERE nombre = 'Rojo punta negro');
