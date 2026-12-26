/** Agregados del reporte mensual de academia (sin I/O). */

export function ymDeFecha(iso) {
  if (!iso || typeof iso !== 'string' || iso.length < 7) return ''
  return iso.slice(0, 7)
}

export function resumirPagosMes(pagos, ym) {
  const rows = pagos || []
  let cobrado = 0
  let pendientes = 0
  let vencidos = 0
  const morosos = []

  for (const p of rows) {
    const estado = String(p.estado || '').toLowerCase()
    const monto = parseFloat(p.monto_final ?? p.monto ?? 0) || 0
    if (estado === 'pagado' && ymDeFecha(p.fecha_pago) === ym) cobrado += monto
    if (estado === 'pendiente' || estado === 'vencido') {
      if (estado === 'vencido') vencidos += 1
      else pendientes += 1
      const a = p.alumno
      morosos.push({
        id_pago: p.id_pago,
        nombre: a ? `${a.apellidos || ''}, ${a.nombres || ''}`.trim() : 'Alumno',
        monto,
        estado,
        fecha_vencimiento: p.fecha_vencimiento || null,
      })
    }
  }

  return {
    cobrado: Math.round((cobrado + Number.EPSILON) * 100) / 100,
    pendientes,
    vencidos,
    morosos,
  }
}

export function resumirAsistenciaMes(rows) {
  let presente = 0
  let total = 0
  for (const r of rows || []) {
    total += 1
    if (r.presente) presente += 1
  }
  const pct = total > 0 ? Math.round((presente / total) * 100) : null
  return { presente, total, pct }
}
