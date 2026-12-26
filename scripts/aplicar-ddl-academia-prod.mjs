/**
 * Verifica / aplica DDL del módulo academia.
 *
 * 1) Si tienes `psql` y SUPABASE_DB_URL:
 *    SUPABASE_DB_URL="postgresql://..." node scripts/aplicar-ddl-academia-prod.mjs
 *
 * 2) Si no: imprime el SQL para pegarlo en Supabase → SQL Editor.
 */
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { createClient } from '@supabase/supabase-js'

const SQL = `ALTER TABLE alumno ADD COLUMN IF NOT EXISTS monto_mensualidad NUMERIC;
COMMENT ON COLUMN alumno.monto_mensualidad IS 'Pensión personalizada del alumno. NULL usa el monto del plan.';`

function loadEnvFile(name) {
  const p = resolve(process.cwd(), name)
  if (!existsSync(p)) return
  for (const line of readFileSync(p, 'utf8').split('\n')) {
    if (!line || line.startsWith('#')) continue
    const i = line.indexOf('=')
    if (i < 0) continue
    const k = line.slice(0, i).trim()
    let v = line.slice(i + 1).trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
    if (process.env[k] == null || process.env[k] === '') process.env[k] = v
  }
}

loadEnvFile('.env.local')

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Faltan NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en .env.local')
  process.exit(1)
}

const sb = createClient(url, key, { auth: { persistSession: false } })

async function columnaExiste() {
  const { error } = await sb.from('alumno').select('monto_mensualidad').limit(1)
  if (!error) return true
  if (String(error.message || '').includes('monto_mensualidad')) return false
  throw error
}

async function main() {
  if (await columnaExiste()) {
    console.log('OK: columna alumno.monto_mensualidad ya existe.')
    return
  }

  const dbUrl = process.env.SUPABASE_DB_URL || process.env.DATABASE_URL
  if (dbUrl && spawnSync('which', ['psql']).status === 0) {
    const r = spawnSync('psql', [dbUrl, '-v', 'ON_ERROR_STOP=1', '-c', SQL], { encoding: 'utf8' })
    if (r.status === 0 && (await columnaExiste())) {
      console.log('OK: columna creada vía psql.')
      return
    }
    console.error(r.stderr || r.stdout || 'psql falló')
  }

  console.error('Pendiente: ejecuta en Supabase → SQL Editor:\n')
  console.log(SQL)
  process.exit(1)
}

await main()