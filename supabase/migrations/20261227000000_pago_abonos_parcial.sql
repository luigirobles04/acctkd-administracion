-- Abonos parciales sobre una cuota + estado parcial

ALTER TABLE pago ADD COLUMN IF NOT EXISTS monto_abonado NUMERIC NOT NULL DEFAULT 0;

ALTER TABLE pago DROP CONSTRAINT IF EXISTS pago_estado_check;
ALTER TABLE pago ADD CONSTRAINT pago_estado_check
  CHECK (estado::text = ANY (ARRAY['pagado', 'pendiente', 'vencido', 'anulado', 'parcial']::text[]));

CREATE TABLE IF NOT EXISTS pago_abono (
  id_abono SERIAL PRIMARY KEY,
  id_pago INTEGER NOT NULL REFERENCES pago (id_pago) ON DELETE CASCADE,
  monto NUMERIC NOT NULL CHECK (monto > 0),
  fecha_pago DATE NOT NULL DEFAULT CURRENT_DATE,
  id_metodo INTEGER REFERENCES metodo_pago (id_metodo),
  metodo_pago VARCHAR DEFAULT 'efectivo',
  numero_recibo VARCHAR,
  observaciones TEXT,
  registrado_por INTEGER REFERENCES usuario (id_usuario),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pago_abono_pago_idx ON pago_abono (id_pago);

ALTER TABLE pago_abono ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy WHERE polname = 'acceso_total_anon' AND polrelid = 'pago_abono'::regclass
  ) THEN
    CREATE POLICY acceso_total_anon ON pago_abono FOR ALL TO anon USING (true) WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE pago_abono;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;