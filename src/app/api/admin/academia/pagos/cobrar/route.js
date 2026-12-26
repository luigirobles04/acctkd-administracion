import { NextResponse } from 'next/server'
import { guardAdminSession } from '@/lib/admin-auth'
import { getSessionFromRequest } from '@/lib/auth-session'
import { getSupabaseAdmin } from '@/lib/supabase-server'
import { registrarAuditoriaAcademia } from '@/lib/academia/auditoria'
import { registrarAbonoCuota } from '@/lib/academia/pago-admin-server'

export const dynamic = 'force-dynamic'

export async function POST(request) {
  const denied = guardAdminSession(request, 'panel')
  if (denied) return denied

  try {
    const body = await request.json()
    const idPago = Number(body.id_pago)
    if (!idPago) return NextResponse.json({ error: 'Pago inválido' }, { status: 400 })

    const sb = getSupabaseAdmin()
    const session = getSessionFromRequest(request)
    const { abono, pago } = await registrarAbonoCuota(sb, {
      idPago,
      monto: body.monto_final ?? body.monto ?? null,
      fechaPago: body.fecha_pago,
      idMetodo: body.id_metodo ?? null,
      metodoPago: body.metodo_pago,
      idUsuario: session?.id_usuario,
    })

    await registrarAuditoriaAcademia({
      accion: 'cobrar',
      entidad: 'pago',
      idEntidad: idPago,
      idUsuario: session?.id_usuario,
      detalle: { id_abono: abono.id_abono, monto: abono.monto, estado: pago.estado },
    })

    return NextResponse.json({ ok: true, pago, abono })
  } catch (e) {
    return NextResponse.json({ error: e.message || 'No se pudo registrar el cobro' }, { status: 500 })
  }
}