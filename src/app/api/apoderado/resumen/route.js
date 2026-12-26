import { NextResponse } from 'next/server'
import { apoderadoTokenFromRequest } from '@/lib/apoderado-session'
import { getSupabaseAdmin } from '@/lib/supabase-server'
export const dynamic = 'force-dynamic'

export async function GET(request) {
  const sess = apoderadoTokenFromRequest(request)
  if (!sess) return NextResponse.json({ error: 'Sesión expirada' }, { status: 401 })

  try {
    const id = sess.id_alumno
    const sb = getSupabaseAdmin()
    const { data: alumno, error } = await sb
      .from('alumno')
      .select(
        'id_alumno, nombres, apellidos, codigo_alumno, estado, plan:id_plan(nombre, monto), turno:id_turno(nombre)',
      )
      .eq('id_alumno', id)
      .single()
    if (error || !alumno) throw error || new Error('Alumno no encontrado')

    const { data: pagos } = await sb
      .from('pago')
      .select('id_pago, concepto, estado, monto, monto_final, fecha_pago, fecha_vencimiento, numero_recibo')
      .eq('id_alumno', id)
      .order('fecha_vencimiento', { ascending: false })
      .limit(24)

    const { data: asistRows } = await sb
      .from('asistencia_alumno')
      .select('presente, justificado, observacion')
      .eq('id_alumno', id)
      .limit(500)
    const rows = asistRows || []
  const efectivos = rows.filter((r) => r.presente || /recuper/i.test(r.observacion || ''))
    const asistencia = {
      presente: efectivos.length,
      total: rows.length,
      pct: rows.length ? Math.round((efectivos.length / rows.length) * 100) : null,
    }

    const { data: camps } = await sb
      .from('campeonato')
      .select('id_campeonato, nombre, slug, fecha_inicio, estado')
      .in('estado', ['inscripcion_abierta', 'en_curso', 'publicado'])
      .order('fecha_inicio', { ascending: false })
      .limit(6)

    return NextResponse.json({
      alumno,
      pagos: pagos || [],
      asistencia,
      eventos: (camps || []).map((c) => ({
        ...c,
        portalUrl: c.slug ? `/portal/${c.slug}` : '/portal',
      })),
    })
  } catch (e) {
    return NextResponse.json({ error: e.message || 'Error' }, { status: 500 })
  }
}