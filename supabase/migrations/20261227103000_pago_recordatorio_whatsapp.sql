-- Trazabilidad de recordatorios WhatsApp (3 días antes / día de vence)

CREATE TABLE IF NOT EXISTS pago_recordatorio (
  id_recordatorio SERIAL PRIMARY KEY,
  id_pago INTEGER NOT NULL REFERENCES pago (id_pago) ON DELETE CASCADE,
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('antes_3d', 'dia_vence')),
  fecha_vencimiento_ref DATE NOT NULL,
  telefono VARCHAR(30),
  estado VARCHAR(30) NOT NULL DEFAULT 'enviado'
    CHECK (estado IN ('enviado', 'fallido', 'omitido', 'listo_manual', 'simulado')),
  provider VARCHAR(40),
  provider_id TEXT,
  mensaje TEXT,
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (id_pago, tipo, fecha_vencimiento_ref)
);

CREATE INDEX IF NOT EXISTS pago_recordatorio_fecha_idx ON pago_recordatorio (created_at DESC);

ALTER TABLE pago_recordatorio ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy WHERE polname = 'acceso_total_anon' AND polrelid = 'pago_recordatorio'::regclass
  ) THEN
    CREATE POLICY acceso_total_anon ON pago_recordatorio FOR ALL TO anon USING (true) WITH CHECK (true);
  END IF;
END $$;