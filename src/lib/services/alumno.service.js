import { getSupabase } from '@/lib/supabase'
import { esMensualidadPago } from '@/lib/services/pagoAlerts.service'
import { montoPensionAlumno } from '@/lib/academia/pension'
import { montoDisciplina } from '@/lib/academia/disciplina'

/** Cliente válido para esta capa */
const sb = () => getSupabase()

export function normalizarDni(dni) {
  const s = String(dni || '').replace(/\D/g, '')
  return s.length >= 6 ? s : null
}

async function assertDniAlumnoUnico(dni, idAlumnoIgnorar = null) {
  const norm = normalizarDni(dni)
  if (!norm) return null
  let q = sb().from('alumno').select('id_alumno, nombres, apellidos, estado').eq('dni', norm).neq('estado', 'retirado')
  if (idAlumnoIgnorar) q = q.neq('id_alumno', Number(idAlumnoIgnorar))
  const { data, error } = await q.maybeSingle()
  if (error) throw error
  if (data?.id_alumno) {
    throw new Error(
      `Ya hay un alumno con DNI ${norm} (${data.apellidos}, ${data.nombres}). En «Nuevo alumno» usa Buscar por DNI y agrega la disciplina.`,
    )
  }
  return norm
}

export async function alumnoPorDni(dni) {
  const norm = normalizarDni(dni)
  if (!norm) return null
  const { data, error } = await sb()
    .from('alumno')
    .select('id_alumno, nombres, apellidos, estado')
    .eq('dni', norm)
    .neq('estado', 'retirado')
    .maybeSingle()
  if (error) throw error
  return data
}

/** Ficha completa por DNI (para inscribir en otra disciplina sin duplicar). */
export async function obtenerAlumnoPorDni(dni) {
  const resumen = await alumnoPorDni(dni)
  if (!resumen?.id_alumno) return null
  return obtenerAlumno(resumen.id_alumno)
}

export async function apoderadoPorDni(dni) {
  const norm = normalizarDni(dni)
  if (!norm) return null
  const { data, error } = await sb().from('apoderado').select('*').eq('dni', norm).maybeSingle()
  if (error) throw error
  return data
}

function rellenarFormularioDesdeAlumno(alumno) {
  if (!alumno) return {}
  return {
    nombres: alumno.nombres || '',
    apellidos: alumno.apellidos || '',
    dni: alumno.dni || '',
    fecha_nacimiento: alumno.fecha_nacimiento || '',
    sexo: alumno.sexo || 'M',
    telefono: alumno.telefono || '',
    correo: alumno.correo || '',
    direccion: alumno.direccion || '',
    estado: alumno.estado || 'activo',
    fecha_ingreso: alumno.fecha_ingreso || '',
    id_grado_actual: alumno.id_grado_actual != null ? String(alumno.id_grado_actual) : '',
    apo_nombres: alumno.apoderado?.nombres || '',
    apo_apellidos: alumno.apoderado?.apellidos || '',
    apo_dni: alumno.apoderado?.dni || '',
    apo_telefono: alumno.apoderado?.telefono || '',
    apo_correo: alumno.apoderado?.correo || '',
    apo_relacion: alumno.apoderado?.relacion || 'Padre',
    tipo_sangre: alumno.tipo_sangre || '',
    alergias: alumno.alergias || '',
    condicion_medica: alumno.condicion_medica || '',
    seguro_medico: alumno.seguro_medico || '',
    contacto_emergencia_nombre: alumno.contacto_emergencia_nombre || '',
    contacto_emergencia_telefono: alumno.contacto_emergencia_telefono || '',
    observaciones: alumno.observaciones || '',
  }
}

export { rellenarFormularioDesdeAlumno }

const SELECT_COMPLETO = `
  *,
  sede:id_sede(id_sede, nombre),
  apoderado:id_apoderado(id_apoderado, nombres, apellidos, telefono, correo, relacion, dni),
  plan:id_plan(id_plan, codigo, nombre, dias_semana, monto, id_programa),
  turno:id_turno(id_turno, nombre, hora_inicio, hora_fin, dias_semana, id_programa),
  grado:id_grado_actual(id_grado, nombre, color_cinturon, nivel),
  clase_prueba:id_clase_prueba(id_clase, fecha, turno:id_turno(nombre, hora_inicio)),
  matriculas:matricula(id_matricula, id_programa, id_turno, id_plan, monto_mensualidad, activo, estado, programa:id_programa(id_programa, codigo, nombre, usa_grados, color), turno:id_turno(id_turno, nombre, hora_inicio, hora_fin, dias_array), plan:id_plan(id_plan, nombre, monto))
`

export async function listarAlumnos({ busqueda = '', estado = null, idPlan = null, idTurno = null, idGrado = null } = {}) {
  let q = sb().from('alumno').select(SELECT_COMPLETO).order('apellidos', { ascending: true })
  if (estado) q = q.eq('estado', estado)
  else q = q.neq('estado', 'retirado')
  if (idPlan) q = q.eq('id_plan', idPlan)
  if (idTurno) q = q.eq('id_turno', idTurno)
  if (idGrado) q = q.eq('id_grado_actual', idGrado)
  const { data, error } = await q
  if (error) throw error
  const term = (busqueda || '').toLowerCase().trim()
  const filtrados = !term
    ? data
    : (data || []).filter(a =>
        [a.nombres, a.apellidos, a.dni, a.codigo_alumno, a.telefono, a.correo]
          .filter(Boolean).join(' ').toLowerCase().includes(term),
      )
  return filtrados || []
}

export async function obtenerAlumno(id) {
  const { data, error } = await sb()
    .from('alumno')
    .select(SELECT_COMPLETO)
    .eq('id_alumno', id)
    .single()
  if (error) throw error
  return data
}

/** Primer cinturón del catálogo (orden coherente con listarGrados): menor nivel primero */
async function idGradoInicialCatalogo() {
  const { data, error } = await sb()
    .from('grado_marcial')
    .select('id_grado')
    .order('nivel', { ascending: true })
    .order('id_grado', { ascending: true })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return data?.id_grado ?? null
}

async function siguienteCodigoAlumno() {
  const { data } = await sb()
    .from('alumno')
    .select('codigo_alumno')
    .not('codigo_alumno', 'is', null)
    .order('codigo_alumno', { ascending: false })
    .limit(1)
  const ultimo = data?.[0]?.codigo_alumno
  const n = ultimo?.match(/^CCTKD-(\d+)$/)?.[1]
  const siguiente = (n ? parseInt(n, 10) : 0) + 1
  return `CCTKD-${String(siguiente).padStart(4, '0')}`
}

function mensajeErrorApoderado(err) {
  if (err?.code === '23505') {
    return 'Ya hay un apoderado registrado con ese DNI. Si es el mismo padre o madre de otro alumno, guarda de nuevo: el sistema lo vinculará.'
  }
  return err?.message || 'No se pudo guardar el apoderado.'
}

/** Crea, reutiliza por DNI o actualiza el apoderado y lo vincula al alumno. */
export async function guardarApoderadoParaAlumno(idAlumno, apoderado, idApoderadoExistente = null) {
  if (!idAlumno || !apoderado?.nombres?.trim()) return null
  const patch = {
    nombres: apoderado.nombres.trim(),
    apellidos: apoderado.apellidos?.trim() || '',
    dni: normalizarDni(apoderado.dni),
    telefono: apoderado.telefono?.trim() || null,
    correo: apoderado.correo?.trim() || null,
    relacion: apoderado.relacion || null,
  }
  let id = idApoderadoExistente || null
  const dni = patch.dni

  if (id) {
    await actualizarApoderado(id, patch)
    return id
  }

  if (dni) {
    const { data: exist } = await sb().from('apoderado').select('id_apoderado').eq('dni', dni).maybeSingle()
    if (exist?.id_apoderado) {
      id = exist.id_apoderado
      await actualizarApoderado(id, patch)
    }
  }

  if (!id) {
    const { data: apo, error } = await sb().from('apoderado').insert(patch).select().single()
    if (error) {
      if (error.code === '23505' && dni) {
        const { data: dup } = await sb().from('apoderado').select('id_apoderado').eq('dni', dni).maybeSingle()
        if (!dup?.id_apoderado) throw new Error(mensajeErrorApoderado(error))
        id = dup.id_apoderado
        await actualizarApoderado(id, patch)
      } else {
        throw new Error(mensajeErrorApoderado(error))
      }
    } else {
      id = apo.id_apoderado
    }
  }

  await actualizarAlumno(Number(idAlumno), { id_apoderado: id })
  return id
}

export async function crearAlumno({ alumno, apoderado }) {
  const dniAlumno = await assertDniAlumnoUnico(alumno.dni)
  const codigo = alumno.codigo_alumno || await siguienteCodigoAlumno()
  const estadoAlta = alumno.estado ?? 'prueba'
  let id_sede = alumno.id_sede
  if (id_sede == null) {
    const { data: primera } = await sb()
      .from('sede')
      .select('id_sede')
      .eq('activo', true)
      .order('id_sede')
      .limit(1)
      .maybeSingle()
    id_sede = primera?.id_sede ?? 1
  }
  const insert = {
    ...alumno,
    dni: dniAlumno,
    codigo_alumno: codigo,
    id_apoderado: null,
    id_sede,
    estado: estadoAlta,
    ...(estadoAlta === 'prueba' ? { id_grado_actual: null } : {}),
  }
  const { data, error } = await sb().from('alumno').insert(insert).select().single()
  if (error) {
    if (error.code === '23505' && dniAlumno) {
      throw new Error(`Ya existe un alumno con DNI ${dniAlumno}.`)
    }
    throw error
  }

  if (apoderado && (apoderado.nombres?.trim() || apoderado.telefono?.trim())) {
    await guardarApoderadoParaAlumno(data.id_alumno, apoderado, null)
  }

  if (data.id_turno || data.id_plan) {
    try {
      const { inscribirEnPrograma, listarProgramas } = await import('@/lib/services/programa.service')
      const programas = await listarProgramas()
      const turno = data.id_turno
        ? (await sb().from('turno').select('id_programa').eq('id_turno', data.id_turno).maybeSingle()).data
        : null
      const plan = data.id_plan
        ? (await sb().from('plan_mensualidad').select('id_programa').eq('id_plan', data.id_plan).maybeSingle()).data
        : null
      const idPrograma = turno?.id_programa || plan?.id_programa || programas.find((p) => p.codigo === 'taekwondo')?.id_programa
      if (idPrograma) {
        await inscribirEnPrograma({
          idAlumno: data.id_alumno,
          idPrograma,
          idTurno: data.id_turno,
          idPlan: data.id_plan,
          monto: data.monto_mensualidad,
          estado: data.estado,
        })
      }
    } catch (errMat) {
      console.warn('No se pudo crear la matrícula del taller:', errMat?.message || errMat)
    }
  }

  if (data.estado === 'prueba') return data

  const idGradoHistorial =
    alumno.id_grado_actual != null && alumno.id_grado_actual !== ''
      ? Number(alumno.id_grado_actual)
      : await idGradoInicialCatalogo()

  if (idGradoHistorial != null) {
    const fe = (data.fecha_ingreso || new Date().toISOString().slice(0, 10)).slice(0, 10)
    const { error: errHg } = await sb().from('historial_grados').insert({
      id_alumno: data.id_alumno,
      id_grado: idGradoHistorial,
      fecha_examen: fe,
      aprobado: true,
      observaciones: 'Ingreso a la academia (registro inicial de grado).',
      codigo_examen: `ACCTKD-INI-${data.id_alumno}`,
    })
    if (errHg) console.warn('historial_grados al crear alumno:', errHg.message)

    if (alumno.id_grado_actual == null && data.id_grado_actual == null) {
      const { data: patched, error: errPa } = await sb()
        .from('alumno')
        .update({ id_grado_actual: idGradoHistorial })
        .eq('id_alumno', data.id_alumno)
        .select()
        .single()
      if (!errPa && patched) return patched
    }
  }

  return data
}

export async function actualizarAlumno(id, patch) {
  const body = { ...patch }
  if (Object.prototype.hasOwnProperty.call(body, 'dni')) {
    body.dni = await assertDniAlumnoUnico(body.dni, id)
  }
  const { data, error } = await sb()
    .from('alumno')
    .update(body)
    .eq('id_alumno', id)
    .select()
    .single()
  if (error) {
    if (error.code === '23505' && body.dni) {
      throw new Error(`Ya existe un alumno con DNI ${body.dni}.`)
    }
    throw error
  }
  return data
}

export async function actualizarApoderado(id, patch) {
  const { data, error } = await sb()
    .from('apoderado')
    .update(patch)
    .eq('id_apoderado', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function cambiarEstadoAlumno(id, nuevoEstado) {
  const patch = {
    estado: nuevoEstado,
    activo: nuevoEstado === 'activo' || nuevoEstado === 'prueba',
  }
  if (nuevoEstado !== 'prueba')
    patch.id_clase_prueba = null

  if (nuevoEstado === 'prueba')
    patch.id_grado_actual = null

  return actualizarAlumno(id, patch)
}

const OBS_CLASE_PRUEBA = 'Clase de prueba ACCTKD'

/** Sesiones existentes del turno del alumno (para mover la marca de clase de prueba). */
export async function listarSesionesParaClasePrueba(idAlumno) {
  const a = await obtenerAlumno(idAlumno)
  if (!a?.id_turno) return []
  const { data, error } = await sb()
    .from('clase')
    .select('id_clase, fecha')
    .eq('id_turno', a.id_turno)
    .gte('fecha', '2025-09-01')
    .lte('fecha', '2027-12-31')
    .order('fecha', { ascending: false })
    .limit(180)
  if (error) throw error
  return data || []
}

/**
 * Una sola clase de prueba: mueve presente/marca a `id_clase` y actualiza alumno.id_clase_prueba.
 * Solo tiene sentido cuando el alumno está en estado `prueba`.
 */
export async function actualizarClaseDePrueba(idAlumno, idClase) {
  const idNum = Number(idAlumno)
  const idC = Number(idClase)
  const a = await obtenerAlumno(idNum)
  if (a.estado !== 'prueba')
    throw new Error('La clase de prueba solo se reasigna mientras el alumno está «en prueba».')
  if (!a.id_turno)
    throw new Error('El alumno no tiene turno asignado.')
  const { data: clase, error: ec } = await sb()
    .from('clase')
    .select('id_clase, id_turno')
    .eq('id_clase', idC)
    .maybeSingle()
  if (ec) throw ec
  if (!clase || clase.id_turno !== a.id_turno)
    throw new Error('Esa clase no pertenece al turno del alumno.')

  await sb()
    .from('asistencia_alumno')
    .update({ observacion: null })
    .eq('id_alumno', idNum)
    .eq('observacion', OBS_CLASE_PRUEBA)

  const { error: eu } = await sb()
    .from('asistencia_alumno')
    .upsert(
      {
        id_clase: idC,
        id_alumno: idNum,
        presente: true,
        justificado: false,
        observacion: OBS_CLASE_PRUEBA,
      },
      { onConflict: 'id_clase,id_alumno' },
    )
  if (eu) throw eu

  await actualizarAlumno(idNum, { id_clase_prueba: idC })
  return obtenerAlumno(idNum)
}

export async function listarPlanes() {
  const { data, error } = await sb()
    .from('plan_mensualidad')
    .select('*, programa:id_programa(id_programa, codigo, nombre)')
    .eq('activo', true)
    .order('orden', { ascending: true })
  if (error) throw error
  return data || []
}

export async function listarTurnos() {
  const { data, error } = await sb()
    .from('turno')
    .select('*')
    .eq('activo', true)
    .order('hora_inicio', { ascending: true })
  if (error) throw error
  return data || []
}

export async function listarGrados() {
  const { data, error } = await sb()
    .from('grado_marcial')
    .select('*')
    .order('nivel', { ascending: true })
  if (error) throw error
  return data || []
}

async function actualizarMensualidadesPendientes(idsAlumno, monto, { idPlan = null } = {}) {
  if (!idsAlumno?.length) return 0
  const { data, error } = await sb()
    .from('pago')
    .select('id_pago, id_plan, concepto, estado, concepto_pago(codigo)')
    .in('id_alumno', idsAlumno)
    .in('estado', ['pendiente', 'vencido', 'parcial'])
  if (error) throw error
  let filas = (data || []).filter(esMensualidadPago)
  if (idPlan != null) {
    filas = filas.filter((p) => Number(p.id_plan) === Number(idPlan))
  }
  const ids = filas.map((p) => p.id_pago)
  if (!ids.length) return 0
  const { error: errUp } = await sb().from('pago').update({ monto }).in('id_pago', ids)
  if (errUp) throw errUp
  return ids.length
}

export async function guardarPensionAlumno(idAlumno, monto) {
  return guardarPensionDisciplina(idAlumno, 'taekwondo', monto)
}

/** Pensión de esta disciplina: por horario y alumno (matrícula), no el precio fijo del plan. */
export async function guardarPensionDisciplina(idAlumno, codigoDisciplina, monto) {
  const valor = monto == null || monto === '' ? null : Number(monto)
  if (valor != null && (!Number.isFinite(valor) || valor <= 0)) {
    throw new Error('Indica un monto de pensión válido.')
  }
  const alumno = await obtenerAlumno(idAlumno)
  const mat = (alumno.matriculas || []).find(
    (m) => m.activo !== false && m.programa?.codigo === codigoDisciplina,
  )
  let idPlanSync = mat?.id_plan || alumno.id_plan || null

  if (mat?.id_matricula) {
    const { error } = await sb().from('matricula').update({ monto_mensualidad: valor }).eq('id_matricula', mat.id_matricula)
    if (error) throw error
  } else if (codigoDisciplina === 'taekwondo') {
    try {
      await actualizarAlumno(idAlumno, { monto_mensualidad: valor })
    } catch (err) {
      const msg = String(err?.message || err || '')
      if (/monto_mensualidad/i.test(msg)) {
        throw new Error('Falta activar la pensión personalizada en la base de datos.')
      }
      throw err
    }
  } else {
    throw new Error('Inscribe al alumno en esta disciplina antes de fijar la pensión.')
  }

  const actualizado = await obtenerAlumno(idAlumno)
  const cobrar = montoDisciplina(actualizado, codigoDisciplina) || (codigoDisciplina === 'taekwondo' ? montoPensionAlumno(actualizado) : 0)
  if (cobrar > 0) {
    await actualizarMensualidadesPendientes([Number(idAlumno)], cobrar, { idPlan: idPlanSync })
  }
  return actualizado
}

export async function actualizarMensualidadesPendientesAlumno(idAlumno, monto) {
  return actualizarMensualidadesPendientes([Number(idAlumno)], monto)
}

export async function actualizarMontoPlan(idPlan, monto) {
  const valor = Number(monto)
  if (!Number.isFinite(valor) || valor <= 0) throw new Error('Indica un precio de plan válido.')
  const { error } = await sb().from('plan_mensualidad').update({ monto: valor }).eq('id_plan', idPlan)
  if (error) throw error
  let { data: alumnos, error: errAl } = await sb()
    .from('alumno')
    .select('id_alumno, monto_mensualidad')
    .eq('id_plan', idPlan)
  if (errAl) {
    const retry = await sb().from('alumno').select('id_alumno').eq('id_plan', idPlan)
    if (retry.error) throw errAl
    alumnos = retry.data
  }
  const ids = (alumnos || [])
    .filter((a) => a.monto_mensualidad == null || a.monto_mensualidad === '')
    .map((a) => a.id_alumno)
  await actualizarMensualidadesPendientes(ids, valor)
  return valor
}

export async function listarSedes() {
  const { data, error } = await sb()
    .from('sede')
    .select('*')
    .eq('activo', true)
    .order('id_sede', { ascending: true })
  if (error) throw error
  return data || []
}

export function contarAlumnosPorEstado(alumnos) {
  return (alumnos || []).reduce((a, x) => {
    a[x.estado] = (a[x.estado] || 0) + 1
    a.total = (a.total || 0) + 1
    return a
  }, {})
}
