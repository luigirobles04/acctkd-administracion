import { talleresActivos } from '@/lib/academia/pension'
import { codigoDesdeRutaAdmin, disciplinasDesdeProgramas } from '@/lib/academia/disciplinas-catalog'

export const DISCIPLINAS = disciplinasDesdeProgramas([
  { codigo: 'taekwondo', nombre: 'Taekwondo', usa_grados: true, color: '#1a4d8c', orden: 1, activo: true },
  { codigo: 'mma', nombre: 'MMA', usa_grados: false, color: '#b45309', orden: 2, activo: true },
  { codigo: 'ballet', nombre: 'Ballet', usa_grados: false, color: '#be185d', orden: 3, activo: true },
  { codigo: 'acrodance', nombre: 'Acrodance', usa_grados: false, color: '#7c3aed', orden: 4, activo: true },
])

export const DISCIPLINA_KEY = 'acctkd_disciplina'

let catalogoRuntime = null

export function setDisciplinasCatalogo(programas) {
  catalogoRuntime = disciplinasDesdeProgramas(programas)
}

export function listarDisciplinas() {
  return catalogoRuntime?.length ? catalogoRuntime : DISCIPLINAS
}

const DISCIPLINA_FALLBACK = {
  codigo: 'taekwondo',
  nombre: 'Taekwondo',
  principal: true,
  color: '#1a4d8c',
  usaGrados: true,
  orden: 0,
}

export function disciplinaPorCodigo(codigo, lista = null) {
  const src = lista?.length ? lista : listarDisciplinas()
  return (
    src.find((d) => d.codigo === codigo)
    || src.find((d) => d.principal)
    || src[0]
    || DISCIPLINA_FALLBACK
  )
}

export function leerDisciplinaActiva() {
  if (typeof window === 'undefined') return 'taekwondo'
  const path = window.location.pathname
  const q = new URLSearchParams(window.location.search).get('d')
  if (q && disciplinaPorCodigo(q).codigo === q) return q
  const deRuta = codigoDesdeRutaAdmin(path)
  if (deRuta) return deRuta
  if (path.startsWith('/admin/dashboard')) return 'taekwondo'
  const stored = localStorage.getItem(DISCIPLINA_KEY)
  if (stored && disciplinaPorCodigo(stored).codigo === stored) return stored
  return 'taekwondo'
}

export function guardarDisciplinaActiva(codigo) {
  if (typeof window === 'undefined') return
  const c = disciplinaPorCodigo(codigo).codigo
  localStorage.setItem(DISCIPLINA_KEY, c)
  window.dispatchEvent(new CustomEvent('acctkd-disciplina', { detail: { codigo: c } }))
}

export function hrefDisciplina(href, codigo) {
  const d = disciplinaPorCodigo(codigo).codigo
  const [path, qs] = String(href).split('?')
  const params = new URLSearchParams(qs || '')
  if (d === 'taekwondo') params.delete('d')
  else params.set('d', d)
  const s = params.toString()
  return s ? `${path}?${s}` : path
}

export function inicioDisciplina(codigo) {
  return hrefDisciplina('/admin/dashboard', codigo)
}

/** Al cambiar de disciplina, conserva la pantalla actual (alumnos, pagos, etc.). */
export function cambiarRutaDisciplina(pathname, search, codigoDestino) {
  const path = String(pathname || '').split('?')[0]
  const deRuta = codigoDesdeRutaAdmin(path)
  if (path === '/admin/dashboard' || deRuta) {
    return inicioDisciplina(codigoDestino)
  }
  if (path.startsWith('/admin/')) {
    const qs = String(search || '').replace(/^\?/, '')
    const params = new URLSearchParams(qs)
    params.delete('d')
    const extra = params.toString()
    const base = extra ? `${path}?${extra}` : path
    return hrefDisciplina(base, codigoDestino)
  }
  return inicioDisciplina(codigoDestino)
}

export function alumnoEnDisciplina(alumno, codigo) {
  return talleresActivos(alumno).some((m) => m.programa?.codigo === codigo)
}

function todasMatriculas(alumno) {
  return (alumno?.matriculas || alumno?.matricula || []).filter(Boolean)
}

/** Alguna matrícula (activa o no) en esa disciplina — evita que MMA “caiga” en taekwondo por legacy. */
export function alumnoAsociadoADisciplina(alumno, codigo, planes = []) {
  if (alumnoEnDisciplina(alumno, codigo)) return true
  const mats = todasMatriculas(alumno)
  if (mats.some((m) => m.programa?.codigo === codigo)) return true
  const planCodigo = planes.find((p) => Number(p.id_plan) === Number(alumno?.id_plan))?.programa?.codigo
  if (planCodigo === codigo && mats.length === 0) return true
  return false
}

/** Alumnos visibles en una disciplina. TKD legacy solo si no hay ficha en otros talleres. */
export function alumnosActivosDeDisciplina(lista, codigo, planes = []) {
  const activos = lista || []
  if (codigo === 'taekwondo') {
    return activos.filter((a) => {
      if (alumnoEnDisciplina(a, 'taekwondo')) return true
      const mats = todasMatriculas(a)
      if (mats.some((m) => m.programa?.codigo && m.programa.codigo !== 'taekwondo')) return false
      if (planes.length) {
        const pc = planes.find((p) => Number(p.id_plan) === Number(a.id_plan))?.programa?.codigo
        if (pc && pc !== 'taekwondo') return false
      }
      return mats.length === 0 || mats.some((m) => m.programa?.codigo === 'taekwondo')
    })
  }
  return activos.filter((a) => alumnoAsociadoADisciplina(a, codigo, planes))
}

export function idsAlumnosDisciplina(lista, codigo, planes = []) {
  return new Set(alumnosActivosDeDisciplina(lista, codigo, planes).map((a) => a.id_alumno))
}

export function matriculaDeDisciplina(alumno, codigo, { incluirInactiva = false } = {}) {
  const activa = talleresActivos(alumno).find((m) => m.programa?.codigo === codigo)
  if (activa) return activa
  if (!incluirInactiva) return null
  return todasMatriculas(alumno).find((m) => m.programa?.codigo === codigo) || null
}

export function pagoEsDeDisciplina(pago, codigo, planes = []) {
  const plan = planes.find((p) => Number(p.id_plan) === Number(pago?.id_plan))
  const planCodigo = plan?.programa?.codigo
  if (planCodigo) return planCodigo === codigo
  if (plan?.id_programa) {
    const propio = planes.find((p) => p.programa?.codigo === codigo)
    if (propio?.id_programa) return Number(plan.id_programa) === Number(propio.id_programa)
  }
  return codigo === 'taekwondo'
}

export function montoDisciplina(alumno, codigo) {
  const m = matriculaDeDisciplina(alumno, codigo)
  const propio = Number(m?.monto_mensualidad)
  if (Number.isFinite(propio) && propio > 0) return propio
  const plan = Number(m?.plan?.monto)
  return Number.isFinite(plan) ? plan : 0
}
