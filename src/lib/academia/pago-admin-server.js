import { siguienteNumeroDesdeLista } from '@/lib/academia/recibo'
import { montoCuota, saldoCuota } from '@/lib/academia/pago-cuota'

export async function siguienteNumeroRecibo(sb) {
  const anio = new Date().getFullYear()
  const { data: rows } = await sb
    .from('pago')
    .select('numero_recibo')
    .like('numero_recibo', `${anio}-%`)
    .limit(4000)
  const abonos = await sb.from('pago_abono').select('numero_recibo').like('numero_recibo', `${anio}-%`).limit(4000)
  const nums = [
    ...(rows || []).map((r) => r.numero_recibo),
    ...(abonos.data || []).map((r) => r.numero_recibo),
  ].filter(Boolean)
  return siguienteNumeroDesdeLista(nums, anio)
}

export async function refrescarEstadoCuota(sb, idPago) {
  const { data: pago, error } = await sb.from('pago').select('*').eq('id_pago', idPago).single()
  if (error || !pago) throw error || new Error('Pago no encontrado')
  if (pago.estado === 'anulado') return pago

  const { data: abonos, error: errA } = await sb
    .from('pago_abono')
    .select('monto, fecha_pago')
    .eq('id_pago', idPago)
  if (errA) throw errA

  const suma = (abonos || []).reduce((s, a) => s + Number(a.monto || 0), 0)
  const total = montoCuota(pago)
  const ultimaFecha = (abonos || [])
    .map((a) => a.fecha_pago)
    .filter(Boolean)
    .sort()
    .pop()

  let estado = pago.estado
  if (suma >= total - 0.009) {
    estado = 'pagado'
  } else if (suma > 0) {
    estado = 'parcial'
  } else if (pago.fecha_vencimiento && pago.fecha_vencimiento < new Date().toISOString().slice(0, 10)) {
    estado = 'vencido'
  } else {
    estado = 'pendiente'
  }

  const patch = {
    monto_abonado: Math.round(suma * 100) / 100,
    estado,
  }
  if (estado === 'pagado') {
    patch.fecha_pago = ultimaFecha || pago.fecha_pago || new Date().toISOString().slice(0, 10)
    if (!pago.numero_recibo) {
      patch.numero_recibo = await siguienteNumeroRecibo(sb)
    }
  }

  const { data: actualizado, error: errUp } = await sb
    .from('pago')
    .update(patch)
    .eq('id_pago', idPago)
    .select('*')
    .single()
  if (errUp) throw errUp
  return actualizado
}

export async function registrarAbonoCuota(sb, { idPago, monto, fechaPago, idMetodo, metodoPago, idUsuario }) {
  const { data: pago, error: errP } = await sb.from('pago').select('*').eq('id_pago', idPago).single()
  if (errP || !pago) throw errP || new Error('Pago no encontrado')
  if (pago.estado === 'anulado') throw new Error('Esta cuota está anulada.')
  if (pago.estado === 'pagado' && saldoCuota(pago) < 0.01) {
    throw new Error('Esta cuota ya está pagada por completo.')
  }

  const saldo = saldoCuota(pago)
  const montoNum = monto == null || monto === '' ? saldo : Number(monto)
  if (!Number.isFinite(montoNum) || montoNum <= 0) throw new Error('Indica un monto de abono válido.')
  if (montoNum > saldo + 0.009) {
    throw new Error(`El abono no puede superar el saldo (${saldo.toFixed(2)}).`)
  }

  const numero = await siguienteNumeroRecibo(sb)
  const { data: abono, error: errI } = await sb
    .from('pago_abono')
    .insert({
      id_pago: idPago,
      monto: montoNum,
      fecha_pago: fechaPago || new Date().toISOString().slice(0, 10),
      id_metodo: idMetodo ?? null,
      metodo_pago: metodoPago || 'efectivo',
      numero_recibo: numero,
      registrado_por: idUsuario ?? null,
    })
    .select('*')
    .single()
  if (errI) throw errI

  const pagoActualizado = await refrescarEstadoCuota(sb, idPago)
  return { abono, pago: pagoActualizado }
}