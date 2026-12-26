/** Helpers de cinturón para UI academia (color desde grado_marcial). */

const COLOR_POR_NOMBRE = {
  blanco: '#e8eaed',
  white: '#e8eaed',
  amarillo: '#f5c518',
  amarilla: '#f5c518',
  yellow: '#f5c518',
  naranja: '#f97316',
  orange: '#f97316',
  verde: '#22a34a',
  green: '#22a34a',
  azul: '#2563eb',
  blue: '#2563eb',
  rojo: '#dc2626',
  roja: '#dc2626',
  red: '#dc2626',
  negro: '#1a1a1a',
  negra: '#1a1a1a',
  black: '#1a1a1a',
  marron: '#7c4a2d',
  marrón: '#7c4a2d',
  brown: '#7c4a2d',
}

export function esGradoDan(nombre = '') {
  return /\bdan\b/i.test(String(nombre || ''))
}

export function esCinturonNegro(grado) {
  const nombre = String(grado?.nombre || grado || '')
  const color = String(grado?.color_cinturon || '').toLowerCase()
  if (esGradoDan(nombre)) return true
  if (/negro|black|1[ºo°]?\s*kup/i.test(nombre) && /kup/i.test(nombre) && /1/.test(nombre)) return true
  if (color === '#000' || color === '#000000' || color === '#111' || color === '#111111' || color === '#1a1a1a') {
    return true
  }
  if (COLOR_POR_NOMBRE[color] === '#1a1a1a') return true
  return false
}

export function varianteCinturon(grado) {
  const nombre = grado?.nombre || ''
  if (esGradoDan(nombre)) return 'black-dan'
  if (esCinturonNegro(grado)) return 'black'
  return 'color'
}

function hexDesdeValor(valor) {
  const raw = String(valor || '').trim()
  if (!raw) return null
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw)) return raw
  return COLOR_POR_NOMBRE[raw.toLowerCase()] || null
}

export function colorCinturonVisible(grado) {
  if (!grado) return '#e2e8f0'
  if (varianteCinturon(grado) !== 'color') return '#1a1a1a'
  const primera = String(grado.nombre || '').trim().split(/\s+/)[0]
  return hexDesdeValor(grado.color_cinturon) || hexDesdeValor(primera) || hexDesdeValor(grado.nombre) || '#e2e8f0'
}

export function colorPuntaCinturon(grado) {
  const nombre = String(grado?.nombre || '')
  const m = nombre.match(/punta\s+([a-záéíóúñ]+)/i)
  if (!m) return null
  return COLOR_POR_NOMBRE[m[1].toLowerCase()] || null
}

export function esCinturonClaro(color) {
  const hex = hexDesdeValor(color) || String(color || '')
  const m = hex.replace('#', '')
  if (m.length !== 3 && m.length !== 6) return true
  const full = m.length === 3 ? m.split('').map((c) => c + c).join('') : m
  const r = parseInt(full.slice(0, 2), 16)
  const g = parseInt(full.slice(2, 4), 16)
  const b = parseInt(full.slice(4, 6), 16)
  return (r * 299 + g * 587 + b * 114) / 1000 > 180
}

export function etiquetaCinturon(grado) {
  if (!grado?.nombre) return 'Sin grado'
  return grado.nombre
}
