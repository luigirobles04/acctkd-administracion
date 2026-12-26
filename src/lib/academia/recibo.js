/** Numeración y textos de recibo de academia. */

export function formatearNumeroRecibo(anio, correlativo) {
  const y = String(anio)
  const n = Number(correlativo) || 1
  return `${y}-${String(n).padStart(6, '0')}`
}

export function siguienteNumeroDesdeLista(numeros, anio = new Date().getFullYear()) {
  const prefix = `${anio}-`
  let max = 0
  for (const raw of numeros || []) {
    const s = String(raw || '')
    if (!s.startsWith(prefix)) continue
    const n = parseInt(s.slice(prefix.length), 10)
    if (Number.isFinite(n) && n > max) max = n
  }
  return formatearNumeroRecibo(anio, max + 1)
}

export function montoNetoPago(pago) {
  const n = parseFloat(pago?.monto_final ?? pago?.monto ?? 0)
  return Number.isFinite(n) ? n : 0
}

export function nombreAlumnoRecibo(pago) {
  const alumno = pago?.alumno
  if (!alumno) return 'Alumno'
  return `${alumno.nombres || ''} ${alumno.apellidos || ''}`.trim() || 'Alumno'
}

export function periodoRecibo(pago) {
  const raw = pago?.mes_correspondiente
  if (!raw) return null
  const iso = typeof raw === 'string' ? raw.slice(0, 10) : null
  if (!iso) return null
  const [y, m] = iso.split('-').map(Number)
  if (!y || !m) return null
  const label = new Date(y, m - 1, 1).toLocaleDateString('es-PE', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function camposRecibo(pago) {
  const alumno = pago?.alumno || {}
  const descuento = Number(pago?.descuento || 0)
  const filas = [
    ['Alumno', nombreAlumnoRecibo(pago)],
    ['Código', alumno.codigo_alumno || '—'],
    ['DNI', alumno.dni || '—'],
    ['Concepto', ''],
    ['Periodo', periodoRecibo(pago)],
    ['Fecha', ''],
    ['Método', ''],
    ['Sede', pago?.sede?.nombre || null],
    ['Descuento', descuento > 0 ? descuento : null],
    ['Estado', pago?.estado || 'pagado'],
  ]
  return {
    nombre: nombreAlumnoRecibo(pago),
    numero: pago?.numero_recibo || 'S/N',
    monto: montoNetoPago(pago),
    filas: filas.filter(([, value]) => value !== null),
    descuento,
  }
}
