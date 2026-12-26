import { getSupabase } from '@/lib/supabase'
import { montoPensionAlumno } from '@/lib/academia/pension'
import { obtenerAlumno } from '@/lib/services/alumno.service'

const sb = () => getSupabase()

const SELECT_MATRICULA = `
  id_matricula, id_alumno, id_programa, id_turno, id_plan, monto_mensualidad, activo, estado, fecha_matricula,
  programa:id_programa(id_programa, codigo, nombre, usa_grados, color, orden),
  turno:id_turno(id_turno, nombre, hora_inicio, hora_fin, dias_array, id_programa),
  plan:id_plan(id_plan, nombre, monto, id_programa)
`

function slugPrograma(codigo) {
  return String(codigo || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 30)
}

export async function crearPrograma({ nombre, codigo, color, usaGrados = false, montoInicial = 0 }) {
  const slug = slugPrograma(codigo || nombre)
  if (!slug) throw new Error('Indica un código o nombre válido para la disciplina.')
  if (slug === 'taekwondo') throw new Error('Taekwondo ya existe como disciplina principal.')

  const { data: duplicado } = await sb().from('programa').select('id_programa').eq('codigo', slug).maybeSingle()
  if (duplicado) throw new Error('Ya existe una disciplina con ese código.')

  const { data: ultimo } = await sb()
    .from('programa')
    .select('orden')
    .order('orden', { ascending: false })
    .limit(1)
    .maybeSingle()
  const orden = (ultimo?.orden ?? 0) + 1

  const { data: programa, error } = await sb()
    .from('programa')
    .insert({
      codigo: slug,
      nombre: String(nombre).trim(),
      usa_grados: Boolean(usaGrados),
      color: color || '#64748b',
      orden,
      activo: true,
    })
    .select()
    .single()
  if (error) throw error

  const planCodigo = `PLAN_${slug.toUpperCase().replace(/-/g, '_')}`.slice(0, 40)
  const { error: errPlan } = await sb().from('plan_mensualidad').insert({
    codigo: planCodigo,
    nombre: `${programa.nombre} mensual`,
    dias_semana: 0,
    monto: Math.max(0, Number(montoInicial) || 0),
    activo: true,
    orden,
    id_programa: programa.id_programa,
  })
  if (errPlan) throw errPlan

  return programa
}

export async function listarProgramas({ soloActivos = true } = {}) {
  let q = sb().from('programa').select('*').order('orden', { ascending: true })
  if (soloActivos) q = q.eq('activo', true)
  const { data, error } = await q
  if (error) throw error
  return data || []
}

export async function listarMatriculas({ idPrograma = null, idTurno = null, idAlumno = null } = {}) {
  let q = sb().from('matricula').select(SELECT_MATRICULA).eq('activo', true)
  if (idPrograma) q = q.eq('id_programa', idPrograma)
  if (idTurno) q = q.eq('id_turno', idTurno)
  if (idAlumno) q = q.eq('id_alumno', idAlumno)
  const { data, error } = await q
  if (error) throw error
  return data || []
}

export async function idsAlumnosDeTurno(idTurno) {
  const mats = await listarMatriculas({ idTurno })
  if (mats.length) return mats.map((m) => m.id_alumno)
  const { data, error } = await sb()
    .from('alumno')
    .select('id_alumno')
    .eq('id_turno', idTurno)
    .in('estado', ['activo', 'prueba'])
  if (error) throw error
  return (data || []).map((a) => a.id_alumno)
}

async function programaDeTurno(idTurno) {
  if (!idTurno) return null
  const { data, error } = await sb()
    .from('turno')
    .select('id_turno, id_programa, programa:id_programa(id_programa, codigo, usa_grados)')
    .eq('id_turno', idTurno)
    .maybeSingle()
  if (error) throw error
  return data
}

async function refrescarPension(idAlumno) {
  const alumno = await obtenerAlumno(idAlumno)
  const { actualizarMensualidadesPendientesAlumno } = await import('@/lib/services/alumno.service')
  if (typeof actualizarMensualidadesPendientesAlumno === 'function') {
    await actualizarMensualidadesPendientesAlumno(idAlumno, montoPensionAlumno(alumno))
  }
  return alumno
}

export async function inscribirEnPrograma({
  idAlumno,
  idPrograma,
  idTurno = null,
  idPlan = null,
  monto = null,
  estado = 'activo',
}) {
  if (!idAlumno || !idPrograma) throw new Error('Elige el alumno y el taller.')
  const montoNum = monto == null || monto === '' ? null : Number(monto)
  if (montoNum != null && (!Number.isFinite(montoNum) || montoNum < 0)) {
    throw new Error('Indica una pensión válida para el taller.')
  }

  let programaId = Number(idPrograma)
  if (idTurno) {
    const turno = await programaDeTurno(idTurno)
    if (turno?.id_programa && Number(turno.id_programa) !== programaId) {
      throw new Error('Ese horario pertenece a otro taller.')
    }
    if (turno?.id_programa) programaId = Number(turno.id_programa)
  }

  const { data: existente, error: errEx } = await sb()
    .from('matricula')
    .select('id_matricula')
    .eq('id_alumno', idAlumno)
    .eq('id_programa', programaId)
    .eq('activo', true)
    .maybeSingle()
  if (errEx) throw errEx

  const patch = {
    id_alumno: Number(idAlumno),
    id_programa: programaId,
    id_turno: idTurno ? Number(idTurno) : null,
    activo: true,
    estado,
  }
  if (idPlan) patch.id_plan = Number(idPlan)
  if (montoNum != null) patch.monto_mensualidad = montoNum

  if (existente?.id_matricula) {
    const { error } = await sb().from('matricula').update(patch).eq('id_matricula', existente.id_matricula)
    if (error) throw error
  } else {
    const { error } = await sb().from('matricula').insert({
      ...patch,
      fecha_matricula: new Date().toISOString().slice(0, 10),
    })
    if (error) throw error
  }

  const { data: programa } = await sb().from('programa').select('codigo').eq('id_programa', programaId).maybeSingle()
  const alumnoPatch = {}
  if (programa?.codigo === 'taekwondo') {
    if (idTurno) alumnoPatch.id_turno = Number(idTurno)
    if (idPlan) alumnoPatch.id_plan = Number(idPlan)
  } else {
    const alumno = await obtenerAlumno(idAlumno)
    const tieneTaekwondo = (alumno?.matriculas || []).some((m) => m.activo !== false && m.programa?.codigo === 'taekwondo')
    if (!tieneTaekwondo && !alumno?.id_turno && idTurno) alumnoPatch.id_turno = Number(idTurno)
  }
  if (Object.keys(alumnoPatch).length) {
    const { error } = await sb().from('alumno').update(alumnoPatch).eq('id_alumno', idAlumno)
    if (error) throw error
  }

  return refrescarPension(idAlumno)
}

export async function asignarAlumnoAHorarioPrograma(idAlumno, idTurno) {
  if (!idTurno) {
    const { error } = await sb().from('alumno').update({ id_turno: null }).eq('id_alumno', idAlumno)
    if (error) throw error
    return
  }
  const turno = await programaDeTurno(idTurno)
  if (!turno?.id_programa) throw new Error('Ese horario no tiene taller asignado.')
  await inscribirEnPrograma({
    idAlumno,
    idPrograma: turno.id_programa,
    idTurno,
  })
}

export async function retirarDePrograma(idAlumno, idPrograma) {
  const { error } = await sb()
    .from('matricula')
    .update({ activo: false, estado: 'retirado' })
    .eq('id_alumno', idAlumno)
    .eq('id_programa', idPrograma)
    .eq('activo', true)
  if (error) throw error
  return refrescarPension(idAlumno)
}

export async function actualizarMontoPrograma(idPrograma, monto) {
  const valor = Number(monto)
  if (!Number.isFinite(valor) || valor < 0) throw new Error('Indica un precio válido.')
  const { error } = await sb()
    .from('plan_mensualidad')
    .update({ monto: valor })
    .eq('id_programa', idPrograma)
  if (error) throw error
  return valor
}
