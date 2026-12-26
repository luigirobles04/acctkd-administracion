import bcrypt from 'bcryptjs'

const USER_KEY = 'acctkd_user'
const SESSION_KEY = 'acctkd_session'

export async function login(identificador, password) {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identificador, password }),
  })
  const json = await res.json()
  if (!res.ok) throw new Error(json.error || 'Credenciales incorrectas')

  localStorage.setItem(USER_KEY, JSON.stringify(json.user))
  localStorage.setItem(SESSION_KEY, json.sessionToken)
  return json.user
}

export async function registerAcademia(formData) {
  const res = await fetch('/api/auth/registro-academia', {
    method: 'POST',
    body: formData,
  })
  const json = await res.json()
  if (!res.ok) throw new Error(json.error || 'Error en registro')

  localStorage.setItem(USER_KEY, JSON.stringify(json.user))
  localStorage.setItem(SESSION_KEY, json.sessionToken)
  return json
}

export function getCurrentUser() {
  if (typeof window === 'undefined') return null
  try {
    const data = localStorage.getItem(USER_KEY)
    return data ? JSON.parse(data) : null
  } catch {
    return null
  }
}

export function getSessionToken() {
  if (typeof window === 'undefined') return null
  return localStorage.getItem(SESSION_KEY)
}

export function logout() {
  localStorage.removeItem(USER_KEY)
  localStorage.removeItem(SESSION_KEY)
}

export function rolNombreFromUser(user) {
  return rolNombre(user)
}

function rolNombre(user) {
  if (!user) return null
  if (typeof user.rol === 'string') return user.rol
  return user.rol?.nombre || null
}

export function isAdmin(user) {
  return rolNombre(user) === 'admin' || user?.id_rol === 1
}

export function isMaestro(user) {
  return rolNombre(user) === 'maestro' || user?.id_rol === 2
}

export function isRepresentante(user) {
  return rolNombre(user) === 'representante'
}

export function isOrganizador(user) {
  return rolNombre(user) === 'organizador'
}

/** Administrador de campeonato: mismos permisos de edición que admin, acotado al panel de campeonatos. */
export function isAdminCampeonato(user) {
  return rolNombre(user) === 'admin_campeonato'
}

/** Árbitro / operario de mesa: registra resultados en vivo (kyorugi y poomsae). */
export function isArbitroMesa(user) {
  return rolNombre(user) === 'arbitro_mesa'
}

export function isCaja(user) {
  return rolNombre(user) === 'caja'
}

export function isMaestroAcademia(user) {
  const r = rolNombre(user)
  return r === 'maestro_academia' || r === 'maestro'
}

/** Cualquier rol con acceso al panel admin academia o FestCup. */
export function isAdminPanel(user) {
  return (
    isAdmin(user)
    || isAdminCampeonato(user)
    || isOrganizador(user)
    || isCaja(user)
    || isMaestroAcademia(user)
  )
}

export function landingPorRol(user) {
  if (user?.id_campeonato) return '/admin/festcup'
  const u = `${user?.username || ''}`.toUpperCase()
  if (u === 'FESTCUP26' || u === 'ADMIN.FESTCUP') return '/admin/festcup'
  if (isAdmin(user)) return '/admin/dashboard'
  if (isCaja(user)) return '/admin/pagos'
  if (isMaestroAcademia(user)) return '/admin/asistencia'
  if (isAdminCampeonato(user)) return '/admin/campeonatos'
  if (isArbitroMesa(user)) return '/arbitro'
  if (isRepresentante(user)) return '/portal'
  if (isMaestro(user)) return '/admin/asistencia'
  return '/alumno/dashboard'
}
