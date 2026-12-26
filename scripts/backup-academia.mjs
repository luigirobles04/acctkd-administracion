#!/usr/bin/env node
/**
 * Backup módulo academia (sin tablas FestCup masivas).
 * Incluye metadatos de fotos y opcionalmente descarga blobs a carpeta.
 *
 * node scripts/backup-academia.mjs [salida.json] [--fotos ./backups/fotos]
 */
import { createClient } from '@supabase/supabase-js'
import { writeFileSync, existsSync, readFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
const defaultOut = join(root, 'backups', `academia-backup-${stamp}.json`)

for (const f of ['.env.local', '.env']) {
  const p = join(root, f)
  if (!existsSync(p)) continue
  for (const line of readFileSync(p, 'utf8').split('\n')) {
    const m = line.match(/^([^#=]+)=(.*)$/)
    if (!m) continue
    const key = m[1].trim()
    const val = m[2].trim().replace(/^["']|["']$/g, '')
    if (val && !process.env[key]) process.env[key] = val
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Faltan variables Supabase')
  process.exit(1)
}

const args = process.argv.slice(2)
const fotosDir = args.includes('--fotos') ? args[args.indexOf('--fotos') + 1] : null
const outPath = args.find((a) => !a.startsWith('--') && a !== fotosDir) || defaultOut

mkdirSync(dirname(outPath), { recursive: true })
if (fotosDir) mkdirSync(fotosDir, { recursive: true })

const sb = createClient(url, key)

async function fetchAll(table, order) {
  const all = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from(table).select('*').order(order).range(from, from + 999)
    if (error) throw new Error(`${table}: ${error.message}`)
    if (!data?.length) break
    all.push(...data)
    if (data.length < 1000) break
  }
  return all
}

const tables = [
  'sede',
  'turno',
  'plan_mensualidad',
  'grado_marcial',
  'apoderado',
  'alumno',
  'historial_grados',
  'clase',
  'asistencia_alumno',
  'concepto_pago',
  'metodo_pago',
  'pago',
  'maestro',
  'academia_auditoria',
]

const payload = { exported_at: new Date().toISOString(), tables: {} }
const orderCol = {
  sede: 'id_sede',
  turno: 'id_turno',
  plan_mensualidad: 'id_plan',
  grado_marcial: 'nivel',
  apoderado: 'id_apoderado',
  alumno: 'id_alumno',
  historial_grados: 'id',
  clase: 'id_clase',
  asistencia_alumno: 'id',
  concepto_pago: 'id_concepto',
  metodo_pago: 'id_metodo',
  pago: 'id_pago',
  maestro: 'id_maestro',
  academia_auditoria: 'id_auditoria',
}

for (const t of tables) {
  const order = orderCol[t] || 'id'
  try {
    payload.tables[t] = await fetchAll(t, order)
    console.log('✓', t, payload.tables[t].length)
  } catch (e) {
    if (t === 'academia_auditoria') {
      console.warn('· academia_auditoria omitida (aplica migración)')
      payload.tables[t] = []
    } else throw e
  }
}

if (fotosDir) {
  const paths = []
  for (const a of payload.tables.alumno || []) {
    if (!a.foto_url) continue
    const m = String(a.foto_url).match(/alumnos-fotos\/(.+)$/)
    if (m) paths.push(m[1])
  }
  let n = 0
  for (const path of [...new Set(paths)]) {
    const { data, error } = await sb.storage.from('alumnos-fotos').download(path)
    if (error || !data) continue
    const buf = Buffer.from(await data.arrayBuffer())
    const dest = join(fotosDir, path.replace(/\//g, '_'))
    writeFileSync(dest, buf)
    n++
  }
  payload.fotos_descargadas = n
  console.log('✓ fotos', n)
}

writeFileSync(outPath, JSON.stringify(payload, null, 2))
console.log('Guardado:', outPath)