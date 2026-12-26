import { formatMoney } from '@/lib/utils/format'

export function telefonoWhatsAppAlumno(alumno) {
  const raw = alumno?.apoderado?.telefono?.trim() || alumno?.telefono?.trim() || ''
  const n = String(raw).replace(/\D/g, '')
  if (n.length < 9) return null
  return n.startsWith('51') ? n : `51${n}`
}

export function mensajeCobroPendiente({ alumno, monto, concepto, mesLabel, academiaNombre }) {
  const nombre = alumno ? `${alumno.nombres} ${alumno.apellidos}`.trim() : 'su hijo/a o familiar'
  const partes = [
    `Hola 👋 Somos *${academiaNombre}*.`,
    `Le escribimos por la *mensualidad pendiente* a nombre de *${nombre}* por *${formatMoney(monto)}*.`,
  ]
  if (mesLabel) partes.push(`📅 Período: *${mesLabel}*.`)
  else if (concepto) partes.push(`📌 Concepto: ${concepto}.`)
  partes.push('¿Podría confirmarnos el pago o coordinar cuando lo realiza? ¡Muchas gracias!')
  return partes.join('\n')
}

/** tipo: 'antes_3d' | 'dia_vence' */
export function mensajeRecordatorioMensualidad({
  alumno,
  monto,
  mesLabel,
  fechaVenceLabel,
  academiaNombre,
  tipo,
}) {
  const nombre = alumno ? `${alumno.nombres} ${alumno.apellidos}`.trim() : 'su hijo/a o familiar'
  if (tipo === 'antes_3d') {
    const partes = [
      `Hola 👋 Somos *${academiaNombre}*.`,
      `Le recordamos que la *mensualidad* a nombre de *${nombre}* vence en *3 días*`,
    ]
    if (fechaVenceLabel) partes.push(`(${fechaVenceLabel}).`)
    else partes.push('.')
    partes.push(`Monto pendiente: *${formatMoney(monto)}*.`)
    if (mesLabel) partes.push(`📅 Período: *${mesLabel}*.`)
    partes.push('¿Le ayudamos a coordinar el pago? ¡Gracias!')
    return partes.join('\n')
  }

  const partes = [
    `Hola 👋 Somos *${academiaNombre}*.`,
    `*Hoy* vence la mensualidad de *${nombre}* por *${formatMoney(monto)}*.`,
  ]
  if (mesLabel) partes.push(`📅 Período: *${mesLabel}*.`)
  partes.push('Gracias por mantener al día su pensión en la academia. Cualquier consulta, estamos atentos.')
  return partes.join('\n')
}