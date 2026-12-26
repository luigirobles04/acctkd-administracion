import { talleresActivos } from '@/lib/academia/pension'

export const DISCIPLINAS = [
  { codigo: 'taekwondo', nombre: 'Taekwondo', principal: true, color: '#1a4d8c', usaGrados: true },
  { codigo: 'mma', nombre: 'MMA', principal: false, color: '#b45309', usaGrados: false },
  { codigo: 'ballet', nombre: 'Ballet', principal: false, color: '#be185d', usaGrados: false },
]

export const DISCIPLINA_KEY = 'acctkd_disciplina'

export function disciplinaPorCodigo(codigo) {
  return DISCIPLINAS.find((d) => d.codigo === codigo) || DISCIPLINAS[0]
}

export function leerDisciplinaActiva() {
  if (typeof window === 'undefined') return 'taekwondo'
  const path = window.location.pathname
  if (path.startsWith('/admin/mma')) return 'mma'
  if (path.startsWith('/admin/ballet')) return 'ballet'
  if (path.startsWith('/admin/dashboard')) return 'taekwondo'
  const q = new URLSearchParams(window.location.search).get('d')
  if (q === 'mma' || q === 'ballet' || q === 'taekwondo') return q
  const stored = localStorage.getItem(DISCIPLINA_KEY)
  if (stored === 'mma' || stored === 'ballet' || stored === 'taekwondo') return stored
  return 'taekwondo'
}

export function guardarDisciplinaActiva(codigo) {
  if (typeof window === 'undefined') return
  localStorage.setItem(DISCIPLINA_KEY, disciplinaPorCodigo(codigo).codigo)
  window.dispatchEvent(new Event('acctkd-disciplina'))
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
  const d = disciplinaPorCodigo(codigo).codigo
  if (d === 'mma') return '/admin/mma'
  if (d === 'ballet') return '/admin/ballet'
  return '/admin/dashboard'
}

export function alumnoEnDisciplina(alumno, codigo) {
  return talleresActivos(alumno).some((m) => m.programa?.codigo === codigo)
}

export function matriculaDeDisciplina(alumno, codigo) {
  return talleresActivos(alumno).find((m) => m.programa?.codigo === codigo) || null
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
