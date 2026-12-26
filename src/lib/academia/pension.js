/** Pensión efectiva: suma de talleres activos, o el plan/monto clásico de taekwondo. */

function montoNumero(valor) {
  const n = Number(valor)
  return Number.isFinite(n) && n > 0 ? n : 0
}

export function montoPensionAlumno(alumno) {
  const mats = (alumno?.matriculas || alumno?.matricula || []).filter((m) => m && m.activo !== false)
  if (mats.length) {
    return mats.reduce((suma, m) => {
      const propio = montoNumero(m.monto_mensualidad)
      if (propio) return suma + propio
      return suma + montoNumero(m.plan?.monto)
    }, 0)
  }
  const custom = alumno?.monto_mensualidad
  if (custom != null && custom !== '' && Number.isFinite(Number(custom)) && Number(custom) > 0) {
    return Number(custom)
  }
  const plan = Number(alumno?.plan?.monto)
  return Number.isFinite(plan) ? plan : 0
}

export function tienePensionEspecial(alumno) {
  const custom = alumno?.monto_mensualidad
  return custom != null && custom !== '' && Number.isFinite(Number(custom)) && Number(custom) > 0
}

/** Monto acordado en la matrícula (horario / días), no el precio referencia del plan. */
export function tienePensionPropiaEnMatricula(matricula) {
  const custom = matricula?.monto_mensualidad
  return custom != null && custom !== '' && Number.isFinite(Number(custom)) && Number(custom) > 0
}

export function tienePensionPropiaEnDisciplina(alumno, codigoDisciplina) {
  const mats = talleresActivos(alumno)
  const m = mats.find((x) => x.programa?.codigo === codigoDisciplina)
  if (m) return tienePensionPropiaEnMatricula(m)
  if (codigoDisciplina === 'taekwondo') return tienePensionEspecial(alumno)
  return false
}

export function talleresActivos(alumno) {
  return (alumno?.matriculas || alumno?.matricula || []).filter((m) => m && m.activo !== false)
}
