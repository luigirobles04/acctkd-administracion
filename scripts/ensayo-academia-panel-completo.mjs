/**
 * QA panel academia: asistencia, alumno CRUD ligero, apoderado, sedes, pago pendiente.
 * node scripts/ensayo-academia-panel-completo.mjs
 */
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { createClient } from '@supabase/supabase-js'

function loadEnv() {
  for (const name of ['.env.local']) {
    const p = resolve(process.cwd(), name)
    if (!existsSync(p)) continue
    for (const line of readFileSync(p, 'utf8').split('\n')) {
      const i = line.indexOf('=')
      if (i < 0) continue
      const k = line.slice(0, i).trim()
      let v = line.slice(i + 1).trim().replace(/^["']|["']$/g, '')
      if (!process.env[k]) process.env[k] = v
    }
  }
}
loadEnv()

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
const base = process.env.QA_BASE_URL || 'http://localhost:3000'
const sb = createClient(url, key)

const ok = (m) => console.log('✓', m)
const fail = (m, e) => { console.error('✗', m, e?.message || e); process.exitCode = 1 }

async function main() {
  const CODIGO = 'CCTKD-0059'
  const { data: iker } = await sb.from('alumno').select('id_alumno, dni, codigo_alumno').eq('codigo_alumno', CODIGO).single()
  if (!iker) fail('alumno Iker')

  // Apoderado login
  const loginRes = await fetch(`${base}/api/apoderado/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ codigo: CODIGO, dni: iker.dni }),
  })
  const loginJson = await loginRes.json()
  if (!loginRes.ok) fail('apoderado login', loginJson)
  else ok('portal apoderado login')

  const resumen = await fetch(`${base}/api/apoderado/resumen`, {
    headers: { Authorization: `Bearer ${loginJson.token}` },
  })
  if (!resumen.ok) fail('apoderado resumen', await resumen.text())
  else ok('portal apoderado resumen')

  // Asistencia: clase hoy turno 5
  const hoy = new Date().toISOString().slice(0, 10)
  let { data: clase } = await sb.from('clase').select('id_clase').eq('fecha', hoy).eq('id_turno', 5).maybeSingle()
  if (!clase) {
    const ins = await sb.from('clase').insert({ fecha: hoy, id_turno: 5 }).select('id_clase').single()
    if (ins.error) fail('crear clase', ins.error)
    clase = ins.data
  }
  await sb.from('asistencia_alumno').upsert({
    id_clase: clase.id_clase,
    id_alumno: iker.id_alumno,
    presente: true,
    justificado: false,
  }, { onConflict: 'id_clase,id_alumno' })
  const { data: asist } = await sb.from('asistencia_alumno').select('presente').eq('id_clase', clase.id_clase).eq('id_alumno', iker.id_alumno).single()
  if (!asist?.presente) fail('asistencia persistida')
  else ok('asistencia marcar + leer')
  await sb.from('asistencia_alumno').delete().eq('id_clase', clase.id_clase).eq('id_alumno', iker.id_alumno)
  ok('asistencia revertida')

  // Sedes / planes
  const { count: sedes } = await sb.from('sede').select('*', { count: 'exact', head: true })
  const { count: maestros } = await sb.from('maestro').select('*', { count: 'exact', head: true })
  ok(`sedes (${sedes}) maestros (${maestros})`)

  // Alumno QA temporal
  const { data: plan } = await sb.from('plan_mensualidad').select('id_plan').limit(1).single()
  const { data: sede } = await sb.from('sede').select('id_sede').limit(1).single()
  const { data: grado } = await sb.from('grado_marcial').select('id_grado').eq('nombre', 'Blanco').single()
  const tmp = await sb.from('alumno').insert({
    nombres: 'QA',
    apellidos: 'Ensayo',
    codigo_alumno: `QA-${Date.now()}`,
    estado: 'prueba',
    id_plan: plan.id_plan,
    id_sede: sede.id_sede,
    id_grado_actual: grado.id_grado,
    id_turno: 5,
    fecha_ingreso: hoy,
  }).select('id_alumno').single()
  if (tmp.error) fail('crear alumno QA', tmp.error)
  else ok('CRUD alumno alta')
  await sb.from('alumno').delete().eq('id_alumno', tmp.data.id_alumno)
  ok('CRUD alumno borrado QA')

  const { data: pend } = await sb.from('pago').select('id_pago').eq('estado', 'pendiente').limit(1).maybeSingle()
  if (pend) ok(`pago pendiente disponible (#${pend.id_pago}) para cobro manual en UI`)
  else ok('sin pendientes (cobro vía wizard igual disponible)')

  console.log('\nEnsayo panel:', process.exitCode ? 'FALLOS' : 'OK')
}

await main()