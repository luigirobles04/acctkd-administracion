import { NextResponse } from 'next/server'
import { guardAdminSession } from '@/lib/admin-auth'
import { getSessionFromRequest } from '@/lib/auth-session'
import { getSupabaseAdmin } from '@/lib/supabase-server'
import { registrarAuditoriaAcademia } from '@/lib/academia/auditoria'
import { montoCuota } from '@/lib/academia/pago-cuota'
import { refrescarEstadoCuota } from '@/lib/academia/pago-admin-server'
import { idConceptoDesdeTexto } from '@/lib/academia/concepto-pago'

export const dynamic = 'force-dynamic'

export async function PATCH(request) {
  const denied = guardAdminSession(request, 'panel')
  if (denied) return denied

  try {
    const body = await request.json()
    const idPago = Number(body.id_pago)
    if (!idPago) return NextResponse.json({ error: 'Pago inválido' }, { status: 400 })

    const sb = getSupabaseAdmin()
    const { data: prev, error: errPrev } = await sb.from('pago').select('*').eq('id_pago', idPago).single()
    if (errPrev || !prev) return NextResponse.json({ error: 'Pago no encontrado' }, { status: 404 })
    if (prev.estado === 'anulado') return NextResponse.json({ error: 'No se puede editar un pago anulado.' }, { status: 400 })

    const patch = {}
    if (body.monto != null) patch.monto = Number(body.monto)
    if (body.descuento != null) patch.descuento = Number(body.descuento)
    if (body.concepto != null) {
      patch.concepto = String(body.concepto).trim()
      patch.id_concepto = await idConceptoDesdeTexto(sb, patch.concepto)
    }
    if (body.observaciones != null) patch.observaciones = body.observaciones?.trim() || null
    if (body.fecha_vencimiento != null) patch.fecha_vencimiento = body.fecha_vencimiento || null
    if (body.periodo_desde != null) patch.periodo_desde = body.periodo_desde || null
    if (body.periodo_hasta != null) patch.periodo_hasta = body.periodo_hasta || null
    if (body.fecha_pago != null && prev.estado === 'pagado') patch.fecha_pago = body.fecha_pago
    if (body.metodo_pago != null) patch.metodo_pago = body.metodo_pago
    if (body.id_metodo != null) patch.id_metodo = body.id_metodo

    const simulado = { ...prev, ...patch }
    const total = montoCuota(simulado)
    const abonado = Number(prev.monto_abonado || 0)
    if (abonado > total + 0.009) {
      return NextResponse.json(
        { error: `El monto total no puede ser menor a lo ya abonado (S/ ${abonado.toFixed(2)}).` },
        { status: 400 },
      )
    }

    const { error: errUp } = await sb.from('pago').update(patch).eq('id_pago', idPago)
    if (errUp) throw errUp

    const pago = await refrescarEstadoCuota(sb, idPago)
    const session = getSessionFromRequest(request)
    await registrarAuditoriaAcademia({
      accion: 'editar_pago',
      entidad: 'pago',
      idEntidad: idPago,
      idUsuario: session?.id_usuario,
      detalle: { antes: { monto: prev.monto, estado: prev.estado }, despues: patch },
    })

    return NextResponse.json({ ok: true, pago })
  } catch (e) {
    return NextResponse.json({ error: e.message || 'No se pudo actualizar' }, { status: 500 })
  }
}

export async function POST(request) {
  const denied = guardAdminSession(request, 'panel')
  if (denied) return denied

  try {
    const body = await request.json()
    const accion = body.accion
    const session = getSessionFromRequest(request)
    const sb = getSupabaseAdmin()

    if (accion === 'anular') {
      const idPago = Number(body.id_pago)
      if (!idPago) return NextResponse.json({ error: 'Pago inválido' }, { status: 400 })
      const { data, error } = await sb
        .from('pago')
        .update({ estado: 'anulado', observaciones: body.motivo?.trim() || null })
        .eq('id_pago', idPago)
        .select('*')
        .single()
      if (error) throw error
      await registrarAuditoriaAcademia({
        accion: 'anular_pago',
        entidad: 'pago',
        idEntidad: idPago,
        idUsuario: session?.id_usuario,
        detalle: { motivo: body.motivo },
      })
      return NextResponse.json({ ok: true, pago: data })
    }

    if (accion === 'eliminar_abono') {
      const idAbono = Number(body.id_abono)
      if (!idAbono) return NextResponse.json({ error: 'Abono inválido' }, { status: 400 })
      const { data: abono, error: errA } = await sb.from('pago_abono').select('id_abono, id_pago, monto').eq('id_abono', idAbono).single()
      if (errA || !abono) return NextResponse.json({ error: 'Abono no encontrado' }, { status: 404 })
      const { error: errD } = await sb.from('pago_abono').delete().eq('id_abono', idAbono)
      if (errD) throw errD
      const pago = await refrescarEstadoCuota(sb, abono.id_pago)
      await registrarAuditoriaAcademia({
        accion: 'eliminar_abono',
        entidad: 'pago_abono',
        idEntidad: idAbono,
        idUsuario: session?.id_usuario,
        detalle: { id_pago: abono.id_pago, monto: abono.monto },
      })
      return NextResponse.json({ ok: true, pago })
    }

    if (accion === 'eliminar_pago') {
      const idPago = Number(body.id_pago)
      if (!idPago) return NextResponse.json({ error: 'Pago inválido' }, { status: 400 })
      await sb.from('pago_abono').delete().eq('id_pago', idPago)
      const { error } = await sb.from('pago').delete().eq('id_pago', idPago)
      if (error) throw error
      await registrarAuditoriaAcademia({
        accion: 'eliminar_pago',
        entidad: 'pago',
        idEntidad: idPago,
        idUsuario: session?.id_usuario,
        detalle: {},
      })
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: 'Acción no válida' }, { status: 400 })
  } catch (e) {
    return NextResponse.json({ error: e.message || 'Error en la operación' }, { status: 500 })
  }
}