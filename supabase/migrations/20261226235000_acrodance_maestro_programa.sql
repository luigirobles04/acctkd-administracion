-- Acrodance + instructores por disciplina

INSERT INTO programa (codigo, nombre, usa_grados, color, orden)
SELECT 'acrodance', 'Acrodance', false, '#7c3aed', 4
WHERE NOT EXISTS (SELECT 1 FROM programa WHERE codigo = 'acrodance');

INSERT INTO plan_mensualidad (codigo, nombre, dias_semana, monto, activo, orden, id_programa)
SELECT 'PLAN_ACRODANCE', 'Acrodance mensual', 0, 0, true, 12, p.id_programa
FROM programa p
WHERE p.codigo = 'acrodance'
  AND NOT EXISTS (SELECT 1 FROM plan_mensualidad WHERE codigo = 'PLAN_ACRODANCE');

ALTER TABLE maestro ADD COLUMN IF NOT EXISTS id_programa INTEGER REFERENCES programa (id_programa);

UPDATE maestro
SET id_programa = (SELECT id_programa FROM programa WHERE codigo = 'taekwondo' LIMIT 1)
WHERE id_programa IS NULL;