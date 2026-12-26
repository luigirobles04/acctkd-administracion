/** Mapea filas `programa` a la forma usada en la UI. */

const RUTAS_ADMIN_COMPARTIDAS = new Set([
  'dashboard', 'alumnos', 'asistencia', 'pagos', 'sedes', 'maestros', 'grados',
  'reportes', 'campeonatos', 'usuarios', 'auditoria', 'festcup', 'landing',
  'talleres', 'disciplinas', 'mma', 'ballet', 'acrodance',
])

export function programaADisciplina(p) {
  return {
    codigo: p.codigo,
    nombre: p.nombre,
    principal: p.codigo === 'taekwondo',
    color: p.color || '#64748b',
    usaGrados: Boolean(p.usa_grados),
    id_programa: p.id_programa,
    orden: p.orden ?? 0,
  }
}

export function disciplinasDesdeProgramas(programas = []) {
  const lista = (programas || [])
    .filter((p) => p.activo !== false)
    .map(programaADisciplina)
    .sort((a, b) => (a.orden - b.orden) || a.nombre.localeCompare(b.nombre, 'es'))
  if (!lista.some((d) => d.codigo === 'taekwondo')) {
    lista.unshift({
      codigo: 'taekwondo',
      nombre: 'Taekwondo',
      principal: true,
      color: '#1a4d8c',
      usaGrados: true,
      orden: 0,
    })
  }
  return lista
}

export function codigoDesdeRutaAdmin(pathname) {
  const path = String(pathname || '').split('?')[0]
  const m = path.match(/^\/admin\/([^/]+)$/)
  if (!m) return null
  const seg = m[1]
  if (RUTAS_ADMIN_COMPARTIDAS.has(seg)) return null
  return seg
}

export function esInicioDisciplina(pathname) {
  const path = String(pathname || '').split('?')[0]
  if (path === '/admin/dashboard') return true
  return codigoDesdeRutaAdmin(path) != null
}