/** Rutas del panel academia y roles que pueden verlas. `admin` y `organizador` = todo. */

import { codigoDesdeRutaAdmin } from '@/lib/academia/disciplinas-catalog'

const TODAS = null

const POR_ROL = {
  admin: TODAS,
  organizador: TODAS,
  caja: new Set([
    '/admin/dashboard',
    '/admin/pagos',
    '/admin/alumnos',
    '/admin/talleres',
    '/admin/mma',
    '/admin/ballet',
    '/admin/acrodance',
    '/admin/maestros',
    '/admin/sedes',
    '/admin/reportes',
  ]),
  maestro: new Set([
    '/admin/dashboard',
    '/admin/asistencia',
    '/admin/alumnos',
    '/admin/talleres',
    '/admin/mma',
    '/admin/ballet',
    '/admin/acrodance',
    '/admin/maestros',
    '/admin/sedes',
    '/admin/pagos',
    '/admin/reportes',
    '/admin/grados',
  ]),
  maestro_academia: new Set([
    '/admin/dashboard',
    '/admin/asistencia',
    '/admin/alumnos',
    '/admin/talleres',
    '/admin/mma',
    '/admin/ballet',
    '/admin/acrodance',
    '/admin/maestros',
    '/admin/sedes',
    '/admin/pagos',
    '/admin/reportes',
    '/admin/grados',
  ]),
}

export const ROLES_ACADEMIA_PANEL = new Set(['admin', 'organizador', 'caja', 'maestro', 'maestro_academia'])

export function rolPuedeAcademia(rol) {
  if (!rol) return false
  return ROLES_ACADEMIA_PANEL.has(rol) || rol === 'admin_campeonato'
}

export function academiaRutaPermitida(rol, pathname) {
  if (!rol || rol === 'admin' || rol === 'organizador') return true
  const allow = POR_ROL[rol]
  if (!allow) return false
  if (allow === TODAS) return true
  const base = String(pathname).split('?')[0].replace(/\/$/, '') || '/'
  for (const prefix of allow) {
    if (base === prefix || base.startsWith(`${prefix}/`)) return true
  }
  if (codigoDesdeRutaAdmin(base) && (allow.has('/admin/dashboard') || allow.has('/admin/mma'))) {
    return true
  }
  return false
}

export function academiaMenuFiltrado(rol, items) {
  return items.filter((item) => academiaRutaPermitida(rol, item.href))
}