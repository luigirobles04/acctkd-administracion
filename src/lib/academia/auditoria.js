import { getSupabaseAdmin } from '@/lib/supabase-server'

export async function registrarAuditoriaAcademia({ accion, entidad, idEntidad, idUsuario, detalle }) {
  try {
    const sb = getSupabaseAdmin()
    await sb.from('academia_auditoria').insert({
      accion,
      entidad,
      id_entidad: idEntidad ?? null,
      id_usuario: idUsuario ?? null,
      detalle: detalle || {},
    })
  } catch {
    // No bloquear operación principal si falla el log
  }
}