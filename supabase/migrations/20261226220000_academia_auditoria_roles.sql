-- Roles academia + auditoría (asistencia / pagos)
INSERT INTO rol (nombre, descripcion)
SELECT 'caja', 'Cobranza y recibos en panel academia'
WHERE NOT EXISTS (SELECT 1 FROM rol WHERE nombre = 'caja');

INSERT INTO rol (nombre, descripcion)
SELECT 'maestro_academia', 'Asistencia y consulta alumnos en panel academia'
WHERE NOT EXISTS (SELECT 1 FROM rol WHERE nombre = 'maestro_academia');

CREATE TABLE IF NOT EXISTS academia_auditoria (
  id_auditoria BIGSERIAL PRIMARY KEY,
  accion VARCHAR(40) NOT NULL,
  entidad VARCHAR(40) NOT NULL,
  id_entidad BIGINT,
  id_usuario INTEGER REFERENCES usuario (id_usuario) ON DELETE SET NULL,
  detalle JSONB DEFAULT '{}'::jsonb,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS academia_auditoria_creado_idx ON academia_auditoria (creado_en DESC);
CREATE INDEX IF NOT EXISTS academia_auditoria_entidad_idx ON academia_auditoria (entidad, id_entidad);

COMMENT ON TABLE academia_auditoria IS 'Trazabilidad: quién marcó asistencia o registró/cobró pagos en academia.';