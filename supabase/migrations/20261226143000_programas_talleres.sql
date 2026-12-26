-- Programas / talleres: taekwondo, MMA y ballet, sin mezclar grupos.

CREATE TABLE IF NOT EXISTS programa (
  id_programa SERIAL PRIMARY KEY,
  codigo VARCHAR(30) NOT NULL UNIQUE,
  nombre VARCHAR(80) NOT NULL,
  usa_grados BOOLEAN NOT NULL DEFAULT false,
  color VARCHAR(20),
  orden INTEGER NOT NULL DEFAULT 0,
  activo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO programa (codigo, nombre, usa_grados, color, orden)
SELECT 'taekwondo', 'Taekwondo', true, '#1a4d8c', 1
WHERE NOT EXISTS (SELECT 1 FROM programa WHERE codigo = 'taekwondo');

INSERT INTO programa (codigo, nombre, usa_grados, color, orden)
SELECT 'mma', 'MMA', false, '#b45309', 2
WHERE NOT EXISTS (SELECT 1 FROM programa WHERE codigo = 'mma');

INSERT INTO programa (codigo, nombre, usa_grados, color, orden)
SELECT 'ballet', 'Ballet', false, '#be185d', 3
WHERE NOT EXISTS (SELECT 1 FROM programa WHERE codigo = 'ballet');

ALTER TABLE turno ADD COLUMN IF NOT EXISTS id_programa INTEGER REFERENCES programa (id_programa);
ALTER TABLE plan_mensualidad ADD COLUMN IF NOT EXISTS id_programa INTEGER REFERENCES programa (id_programa);

UPDATE turno
SET id_programa = (SELECT id_programa FROM programa WHERE codigo = 'taekwondo')
WHERE id_programa IS NULL;

UPDATE plan_mensualidad
SET id_programa = (SELECT id_programa FROM programa WHERE codigo = 'taekwondo')
WHERE id_programa IS NULL;

ALTER TABLE matricula ADD COLUMN IF NOT EXISTS id_programa INTEGER REFERENCES programa (id_programa);
ALTER TABLE matricula ADD COLUMN IF NOT EXISTS id_plan INTEGER REFERENCES plan_mensualidad (id_plan);
ALTER TABLE matricula ADD COLUMN IF NOT EXISTS monto_mensualidad NUMERIC(10, 2);
ALTER TABLE matricula ADD COLUMN IF NOT EXISTS estado VARCHAR(20) DEFAULT 'activo';

UPDATE matricula m
SET id_programa = t.id_programa
FROM turno t
WHERE m.id_turno = t.id_turno
  AND m.id_programa IS NULL;

INSERT INTO plan_mensualidad (codigo, nombre, dias_semana, monto, activo, orden, id_programa)
SELECT 'PLAN_MMA', 'MMA mensual', 0, 0, true, 10, p.id_programa
FROM programa p
WHERE p.codigo = 'mma'
  AND NOT EXISTS (SELECT 1 FROM plan_mensualidad WHERE codigo = 'PLAN_MMA');

INSERT INTO plan_mensualidad (codigo, nombre, dias_semana, monto, activo, orden, id_programa)
SELECT 'PLAN_BALLET', 'Ballet mensual', 0, 0, true, 11, p.id_programa
FROM programa p
WHERE p.codigo = 'ballet'
  AND NOT EXISTS (SELECT 1 FROM plan_mensualidad WHERE codigo = 'PLAN_BALLET');

INSERT INTO matricula (id_alumno, id_turno, id_programa, id_plan, monto_mensualidad, fecha_matricula, activo, estado)
SELECT
  a.id_alumno,
  a.id_turno,
  COALESCE(t.id_programa, (SELECT id_programa FROM programa WHERE codigo = 'taekwondo')),
  a.id_plan,
  COALESCE(a.monto_mensualidad, pl.monto),
  COALESCE(a.fecha_ingreso, CURRENT_DATE),
  true,
  COALESCE(a.estado, 'activo')
FROM alumno a
LEFT JOIN turno t ON t.id_turno = a.id_turno
LEFT JOIN plan_mensualidad pl ON pl.id_plan = a.id_plan
WHERE a.id_turno IS NOT NULL
  AND COALESCE(a.estado, 'activo') <> 'retirado'
  AND NOT EXISTS (
    SELECT 1 FROM matricula m
    WHERE m.id_alumno = a.id_alumno
      AND m.id_turno = a.id_turno
  );

CREATE UNIQUE INDEX IF NOT EXISTS matricula_alumno_programa_activo_uidx
  ON matricula (id_alumno, id_programa)
  WHERE activo = true AND id_programa IS NOT NULL;

CREATE INDEX IF NOT EXISTS turno_programa_idx ON turno (id_programa);
CREATE INDEX IF NOT EXISTS matricula_programa_idx ON matricula (id_programa);
CREATE INDEX IF NOT EXISTS matricula_turno_idx ON matricula (id_turno);

ALTER TABLE programa ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy WHERE polname = 'acceso_total_anon' AND polrelid = 'programa'::regclass
  ) THEN
    CREATE POLICY acceso_total_anon ON programa FOR ALL TO anon USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy WHERE polname = 'acceso_total_authenticated' AND polrelid = 'programa'::regclass
  ) THEN
    CREATE POLICY acceso_total_authenticated ON programa FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON programa TO anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE programa_id_programa_seq TO anon, authenticated;
