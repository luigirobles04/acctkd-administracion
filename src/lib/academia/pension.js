/** Pensión efectiva: monto propio del alumno o, si no hay, el del plan. */

export function montoPensionAlumno(alumno) {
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
