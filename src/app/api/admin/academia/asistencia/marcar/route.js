import { NextResponse } from 'next/server'
import { guardAdminSession } from '@/lib/admin-auth'
import { getSessionFromRequest } from '@/lib/auth-session'
import { getSupabaseAdmin } from '@/lib/supabase-server'
import { registrarAuditoriaAcademia } from '@/lib/academia/auditoria'

export const dynamic = 'force-dynamic'

function estadoToRow(estado) {
  if (estado === 'presente') return { presente: true, justificado: false }
  if (estado === 'ausente') return { presente: false, justificado: false }
  if (estado === 'justificado') return { presente: false, justificado: true }
  if (estado === 'recuperacion') return { presente: true, justificado: false, observacion: 'recuperación' }
  return { presente: false, justificado: false }
}

export async function POST(request) {
  const denied = guardAdminSession(request, 'panel')
  if (denied) return denied

  try {
    const body = await request.json()
    const idClase = Number(body.id_clase)
    const idAlumno = Number(body.id_alumno)
    const estado = body.estado
    if (!idClase || !idAlumno) {
      return NextResponse.json({ error: 'Clase o alumno inválidos' }, { status: 400 })
    }

    const sb = getSupabaseAdmin()
    const payload = { id_clase: idClase, id_alumno: idAlumno, ...estadoToRow(estado) }
    const { data, error } = await sb
      .from('asistencia_alumno')
      .upsert(payload, { onConflict: 'id_clase,id_alumno' })
      .select('id, presente, justificado, observacion')
      .single()
    if (error) throw error

    const session = getSessionFromRequest(request)
    await registrarAuditoriaAcademia({
      accion: body.quitar ? 'quitar' : 'marcar',
      entidad: 'asistencia_alumno',
      idEntidad: data?.id,
      idUsuario: session?.id_usuario,
      detalle: { id_clase: idClase, id_alumno: idAlumno, estado },
    })

    return NextResponse.json({ ok: true, asistencia: data })
  } catch (e) {
    return NextResponse.json({ error: e.message || 'Error al marcar' }, { status: 500 })
  }
}

export async function DELETE(request) {
  const denied = guardAdminSession(request, 'panel')
  if (denied) return denied

  try {
    const { searchParams } = new URL(request.url)
    const idClase = Number(searchParams.get('id_clase'))
    const idAlumno = Number(searchParams.get('id_alumno'))
    if (!idClase || !idAlumno) {
      return NextResponse.json({ error: 'Parámetros inválidos' }, { status: 400 })
    }
    const sb = getSupabaseAdmin()
    const { error } = await sb.from('asistencia_alumno').delete().eq('id_clase', idClase).eq('id_alumno', idAlumno)
    if (error) throw error
    const session = getSessionFromRequest(request)
    await registrarAuditoriaAcademia({
      accion: 'quitar',
      entidad: 'asistencia_alumno',
      idUsuario: session?.id_usuario,
      detalle: { id_clase: idClase, id_alumno: idAlumno },
    })
    return NextResponse.json({ ok: true })
  } catch (e) {
    return NextResponse.json({ error: e.message || 'Error' }, { status: 500 })
  }
}