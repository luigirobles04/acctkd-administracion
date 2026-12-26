import { getSupabase } from '@/lib/supabase'
import { siguienteNumeroDesdeLista } from './recibo'

export async function obtenerNumeroRecibo() {
  const sb = getSupabase()
  const { data, error } = await sb.rpc('generar_numero_recibo')
  if (!error && data) return String(data)

  const anio = new Date().getFullYear()
  const { data: rows } = await sb
    .from('pago')
    .select('numero_recibo')
    .like('numero_recibo', `${anio}-%`)
    .limit(4000)
  return siguienteNumeroDesdeLista((rows || []).map((r) => r.numero_recibo), anio)
}

export async function asegurarNumeroRecibo(pago) {
  if (pago?.numero_recibo) return pago.numero_recibo
  if (!pago?.id_pago) throw new Error('Pago sin identificador')
  const sb = getSupabase()
  const numero = await obtenerNumeroRecibo()
  const { error } = await sb.from('pago').update({ numero_recibo: numero }).eq('id_pago', pago.id_pago)
  if (error) throw error
  return numero
}
