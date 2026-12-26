/** Montos y saldos de una fila `pago` (cuota). */

export function montoCuota(pago) {
  if (!pago) return 0
  const bruto = Number(pago.monto || 0) - Number(pago.descuento || 0)
  const fin = pago.monto_final != null ? Number(pago.monto_final) : bruto
  return Number.isFinite(fin) ? fin : bruto
}

export function montoAbonado(pago) {
  return Math.max(0, Number(pago?.monto_abonado || 0))
}

export function saldoCuota(pago) {
  return Math.max(0, montoCuota(pago) - montoAbonado(pago))
}

export function cuotaLiquidable(pago) {
  if (!pago || pago.estado === 'anulado') return false
  return saldoCuota(pago) > 0.009
}

export function etiquetaEstadoPago(pago) {
  const map = {
    pagado: 'Pagado',
    pendiente: 'Pendiente',
    vencido: 'Vencido',
    anulado: 'Anulado',
    parcial: 'Pago parcial',
  }
  return map[pago?.estado] || pago?.estado || '—'
}