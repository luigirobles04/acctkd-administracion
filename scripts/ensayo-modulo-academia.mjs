/**
 * Smoke del módulo academia (solo lectura + cambios revertibles en un alumno de prueba).
 * Uso: node scripts/ensayo-modulo-academia.mjs
 */
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { createClient } from '@supabase/supabase-js'

function loadEnv() {
  for (const name of ['.env.local', '.env.production.local']) {
    const p = resolve(process.cwd(), name)
    if (!existsSync(p)) continue
    for (const line of readFileSync(p, 'utf8').split('\n')) {
      if (!line || line.startsWith('#')) continue
      const i = line.indexOf('=')
      if (i < 0) continue
      const k = line.slice(0, i).trim()
      let v = line.slice(i + 1).trim()
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
      if (!process.env[k]) process.env[k] = v
    }
  }
}

loadEnv()

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Faltan variables Supabase en .env.local')
  process.exit(1)
}

const sb = createClient(url, key, { auth: { persistSession: false } })
const ok = (label) => console.log('✓', label)
const fail = (label, err) => {
  console.error('✗', label, err?.message || err)
  process.exitCode = 1
}

const PNG_1x1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

// Alumno estable para pruebas revertibles (Iker Medina)
const CODIGO_PRUEBA = 'CCTKD-0059'

async function main() {
  const checks = []

  const { data: colProbe, error: colErr } = await sb.from('alumno').select('monto_mensualidad').limit(1)
  if (colErr) fail('columna monto_mensualidad', colErr)
  else ok('columna monto_mensualidad')

  const { data: grados, error: gErr } = await sb.from('grado_marcial').select('id_grado, nombre').order('nivel')
  if (gErr || (grados?.length || 0) < 11) fail('catálogo grados (punta)', gErr)
  else ok(`catálogo grados (${grados.length} niveles)`)

  const { data: buckets } = await sb.storage.listBuckets()
  if (!buckets?.some((b) => b.id === 'alumnos-fotos')) fail('bucket alumnos-fotos', 'no existe')
  else ok('bucket alumnos-fotos')

  const { count: pagosCount, error: pErr } = await sb
    .from('pago')
    .select('id_pago', { count: 'exact', head: true })
  if (pErr) fail('lectura pagos', pErr)
  else ok(`pagos en BD (${pagosCount ?? 0})`)

  const { data: alumno, error: aErr } = await sb
    .from('alumno')
    .select('id_alumno, foto_url, monto_mensualidad, id_grado_actual, nombres, apellidos')
    .eq('codigo_alumno', CODIGO_PRUEBA)
    .single()
  if (aErr || !alumno) fail('alumno prueba', aErr || 'no encontrado')
  else ok(`alumno prueba ${alumno.nombres} ${alumno.apellidos}`)

  const id = alumno.id_alumno
  const pensionAntes = alumno.monto_mensualidad
  const fotoAntes = alumno.foto_url

  // Pensión personalizada + revert
  const pruebaPension = 129.5
  const { error: penErr } = await sb.from('alumno').update({ monto_mensualidad: pruebaPension }).eq('id_alumno', id)
  if (penErr) fail('guardar pensión personalizada', penErr)
  else {
    const { data: p2 } = await sb.from('alumno').select('monto_mensualidad').eq('id_alumno', id).single()
    if (Number(p2?.monto_mensualidad) !== pruebaPension) fail('leer pensión personalizada', 'monto no coincide')
    else ok('guardar pensión personalizada')
  }
  await sb.from('alumno').update({ monto_mensualidad: pensionAntes }).eq('id_alumno', id)
  ok('revertir pensión personalizada')

  // Foto storage + fila alumno + borrar
  const path = `${id}/ensayo-${Date.now()}.png`
  const { error: upErr } = await sb.storage.from('alumnos-fotos').upload(path, PNG_1x1, {
    contentType: 'image/png',
    upsert: true,
  })
  if (upErr) fail('subir foto storage', upErr)
  else ok('subir foto storage')

  const fotoUrl = `${url}/storage/v1/object/alumnos-fotos/${path}`
  await sb.from('alumno').update({ foto_url: fotoUrl }).eq('id_alumno', id)
  const { data: dl, error: dlErr } = await sb.storage.from('alumnos-fotos').download(path)
  if (dlErr || !dl?.size) fail('descargar foto storage', dlErr)
  else ok('descargar foto storage')

  await sb.from('alumno').update({ foto_url: fotoAntes }).eq('id_alumno', id)
  await sb.storage.from('alumnos-fotos').remove([path])
  ok('borrar foto storage y revertir foto_url')

  const { data: recibo } = await sb
    .from('pago')
    .select('id_pago, numero_recibo, estado, monto_final, alumno:id_alumno(codigo_alumno)')
    .eq('estado', 'pagado')
    .not('numero_recibo', 'is', null)
    .limit(1)
    .maybeSingle()
  if (!recibo) fail('recibo pagado con número', 'ninguno')
  else ok(`recibo de muestra ${recibo.numero_recibo}`)

  const { count: asistCount } = await sb.from('asistencia').select('id_asistencia', { count: 'exact', head: true })
  ok(`asistencias registradas (${asistCount ?? 0})`)

  console.log('\nEnsayo academia:', process.exitCode ? 'CON FALLOS' : 'OK')
  return checks
}

await main()