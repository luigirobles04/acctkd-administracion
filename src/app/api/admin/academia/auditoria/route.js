import { NextResponse } from 'next/server'
import { guardAdminSession } from '@/lib/admin-auth'
import { getSupabaseAdmin } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

export async function GET(request) {
  const denied = guardAdminSession(request, 'full')
  if (denied) return denied

  try {
    const sb = getSupabaseAdmin()
    const { data, error } = await sb
      .from('academia_auditoria')
      .select('id_auditoria, accion, entidad, id_entidad, detalle, creado_en, usuario:id_usuario(username, nombre_completo)')
      .order('creado_en', { ascending: false })
      .limit(150)
    if (error) throw error
    return NextResponse.json({ rows: data || [] })
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}