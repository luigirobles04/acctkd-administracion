import { getSupabase } from '@/lib/supabase'
import { codigoDias, nombreHorario, normalizarDias, validarHorario } from '@/lib/academia/horario'

const sb = () => getSupabase()

export async function listarSedes() {
  const { data, error } = await sb().from('sede').select('*').order('nombre')
  if (error) throw error
  return data || []
}

export async function listarHorarios({ incluirInactivos = true } = {}) {
  let q = sb()
    .from('turno')
    .select('*, sede:id_sede(id_sede, nombre), programa:id_programa(id_programa, codigo, nombre, color)')
    .order('hora_inicio', { ascending: true })
    .order('id_turno', { ascending: true })
  if (!incluirInactivos) q = q.eq('activo', true)
  const { data, error } = await q
  if (error) throw error
  return data || []
}

export async function listarAlumnosHorario() {
  const [{ data: alumnos, error: errAl }, { data: mats, error: errMat }] = await Promise.all([
    sb()
      .from('alumno')
      .select('id_alumno, nombres, apellidos, codigo_alumno, estado, id_turno, foto_url')
      .neq('estado', 'retirado')
      .order('apellidos', { ascending: true }),
    sb()
      .from('matricula')
      .select('id_alumno, id_turno, id_programa, activo')
      .eq('activo', true),
  ])
  if (errAl) throw errAl
  if (errMat) throw errMat
  return (alumnos || []).map((a) => ({
    ...a,
    matriculas: (mats || []).filter((m) => m.id_alumno === a.id_alumno),
  }))
}

function payloadHorario(form) {
  const dias = normalizarDias(form.dias_array)
  const error = validarHorario({ dias, horaInicio: form.hora_inicio, horaFin: form.hora_fin })
  if (error) throw new Error(error)
  const horaInicio = String(form.hora_inicio).slice(0, 5)
  const horaFin = String(form.hora_fin).slice(0, 5)
  const nombre = (form.nombre || '').trim() || nombreHorario({ dias, horaInicio, horaFin })
  return {
    id_sede: form.id_sede || 1,
    nombre,
    hora_inicio: horaInicio,
    hora_fin: horaFin,
    dias_array: dias,
    dias_semana: codigoDias(dias),
    descripcion: form.descripcion?.trim() || null,
    activo: form.activo !== false,
    id_programa: form.id_programa || null,
  }
}

export async function crearHorario(form) {
  const { data, error } = await sb().from('turno').insert(payloadHorario(form)).select('*').single()
  if (error) throw error
  return data
}

export async function actualizarHorario(idTurno, form) {
  const { data, error } = await sb()
    .from('turno')
    .update(payloadHorario(form))
    .eq('id_turno', idTurno)
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function setHorarioActivo(idTurno, activo) {
  const { data, error } = await sb()
    .from('turno')
    .update({ activo: Boolean(activo) })
    .eq('id_turno', idTurno)
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function asignarAlumnosAHorario(idsAlumno, idTurno) {
  const ids = [...new Set((idsAlumno || []).map(Number).filter(Boolean))]
  if (!ids.length) return 0
  const { asignarAlumnoAHorarioPrograma } = await import('@/lib/services/programa.service')
  for (const id of ids) {
    if (idTurno == null || idTurno === '') {
      const { error } = await sb().from('alumno').update({ id_turno: null }).eq('id_alumno', id)
      if (error) throw error
    } else {
      await asignarAlumnoAHorarioPrograma(id, Number(idTurno))
    }
  }
  return ids.length
}