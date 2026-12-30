/** Mapeo texto libre → código en catálogo `concepto_pago`. */

export function codigoConceptoDesdeTexto(texto) {
  const s = (texto || '').toLowerCase()
  if (/mensual/.test(s)) return 'MENSUALIDAD'
  if (/matricul/.test(s)) return 'MATRICULA'
  if (/dan/.test(s)) return 'EXAMEN_DAN'
  if (/kup|\bexam/.test(s)) return 'EXAMEN_KUP'
  if (/campeonato/.test(s)) return 'CAMPEONATO'
  if (/uniform|dobok/.test(s)) return 'UNIFORME'
  if (/protecc/.test(s)) return 'PROTECCIONES'
  if (/suelt/.test(s)) return 'CLASE_SUELTA'
  if (/promo/.test(s)) return 'OTRO'
  return 'OTRO'
}

export async function idConceptoDesdeTexto(sb, texto) {
  const cod = codigoConceptoDesdeTexto(texto)
  const { data } = await sb.from('concepto_pago').select('id_concepto').eq('codigo', cod).maybeSingle()
  return data?.id_concepto ?? null
}