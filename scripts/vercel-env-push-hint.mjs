#!/usr/bin/env node
/** Imprime comandos vercel env add (el usuario los ejecuta y pega valores). */
import { readFileSync, existsSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const envPath = join(root, '.env.local')
if (!existsSync(envPath)) {
  console.error('No hay .env.local')
  process.exit(1)
}
const keys = [
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SESSION_SECRET',
  'CRON_SECRET',
  'ACCTKD_OPS_KEY',
]
const map = {}
for (const line of readFileSync(envPath, 'utf8').split('\n')) {
  const i = line.indexOf('=')
  if (i < 0) continue
  map[line.slice(0, i).trim()] = line.slice(i + 1).trim()
}
console.log('# Ejecuta en la raíz del repo (producción):\n')
for (const k of keys) {
  if (!map[k]) continue
  console.log(`printf '%s' '${map[k].replace(/'/g, "'\\''")}' | vercel env add ${k} production`)
}
console.log('\n# Luego: vercel --prod')