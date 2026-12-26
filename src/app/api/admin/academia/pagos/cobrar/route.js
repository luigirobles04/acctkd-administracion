import { NextResponse } from 'next/server'
import { guardAdminSession } from '@/lib/admin-auth'
import { getSessionFromRequest } from '@/lib/auth-session'
import { getSupabaseAdmin } from '@/lib/supabase-server'
import { registrarAuditoriaAcademia } from '@/lib/academia/auditoria'
import { siguienteNumeroDesdeLista } from '@/lib/academia/recibo'

export const dynamic = 'force-dynamic'

export async function POST(request) {
  const denied = guardAdminSession(request, 'panel')
  if (denied) return denied

  try {
    const body = await request.json()
    const idPago = Number(body.id_pago)
    if (!idPago) return NextResponse.json({ error: 'Pago inválido' }, { status: 400 })

    const sb = getSupabaseAdmin()
    const { data: prev, error: errPrev } = await sb.from('pago').select('*').eq('id_pago', idPago).single()
    if (errPrev || !prev) return NextResponse.json({ error: 'Pago no encontrado' }, { status: 404 })

    let numero = prev.numero_recibo
    if (!numero) {
      const anio = new Date().getFullYear()
      const { data: rows } = await sb
        .from('pago')
        .select('numero_recibo')
        .like('numero_recibo', `${anio}-%`)
        .limit(4000)
      numero = siguienteNumeroDesdeLista((rows || []).map((r) => r.numero_recibo), anio)
    }
    const patch = {
      estado: 'pagado',
      fecha_pago: body.fecha_pago || new Date().toISOString().slice(0, 10),
      monto_final: body.monto_final ?? prev.monto,
      id_metodo: body.id_metodo ?? prev.id_metodo,
      numero_recibo: numero,
    }
    const { data, error } = await sb.from('pago').update(patch).eq('id_pago', idPago).select('*').single()
    if (error) throw error

    const session = getSessionFromRequest(request)
    await registrarAuditoriaAcademia({
      accion: 'cobrar',
      entidad: 'pago',
      idEntidad: idPago,
      idUsuario: session?.id_usuario,
      detalle: { numero_recibo: data.numero_recibo, monto_final: data.monto_final },
    })

    return NextResponse.json({ ok: true, pago: data })
  } catch (e) {
    return NextResponse.json({ error: e.message || 'No se pudo registrar el cobro' }, { status: 500 })
  }
}