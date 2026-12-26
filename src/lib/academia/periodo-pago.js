/** Etiquetas y defaults para periodo de mensualidad (desde / hasta). */

function isoSolo(fecha) {
  if (!fecha) return ''
  const s = typeof fecha === 'string' ? fecha.slice(0, 10) : ''
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''
}

export function ultimoDiaMesAnio(anio, mes) {
  return new Date(anio, mes, 0).getDate()
}

export function periodoMesCalendario(ym) {
  const [y, m] = String(ym || '').slice(0, 7).split('-').map(Number)
  if (!y || !m) return { periodo_desde: null, periodo_hasta: null }
  const ultimo = ultimoDiaMesAnio(y, m)
  return {
    periodo_desde: `${y}-${String(m).padStart(2, '0')}-01`,
    periodo_hasta: `${y}-${String(m).padStart(2, '0')}-${String(ultimo).padStart(2, '0')}`,
  }
}

export function periodoDesdeMesCorrespondiente(mesCorrespondiente) {
  const iso = isoSolo(mesCorrespondiente)
  if (!iso) return periodoMesCalendario(new Date().toISOString().slice(0, 7))
  return periodoMesCalendario(iso.slice(0, 7))
}

export function labelPeriodoPago(pago) {
  const desde = isoSolo(pago?.periodo_desde)
  const hasta = isoSolo(pago?.periodo_hasta)
  if (desde && hasta) {
    if (desde === hasta) {
      return new Date(`${desde}T12:00:00`).toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' })
    }
    const fmt = (iso) =>
      new Date(`${iso}T12:00:00`).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' })
    return `${fmt(desde)} – ${fmt(hasta)}`
  }
  const raw = pago?.mes_correspondiente
  if (!raw) return ''
  const iso = isoSolo(raw)
  if (!iso) return ''
  const [y, m] = iso.split('-').map(Number)
  if (!y || !m) return ''
  const t = new Date(y, m - 1, 1).toLocaleDateString('es-PE', { month: 'long', year: 'numeric' })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export function mesReferenciaPeriodo(pago) {
  const desde = isoSolo(pago?.periodo_desde)
  if (desde) return desde.slice(0, 7)
  const mc = isoSolo(pago?.mes_correspondiente)
  return mc ? mc.slice(0, 7) : ''
}