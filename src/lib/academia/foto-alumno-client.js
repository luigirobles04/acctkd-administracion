import { adminFetch } from '@/lib/admin-client'

const cache = new Map()
const listeners = new Set()

function cacheKey(idAlumno, fotoUrl) {
  return `${idAlumno}:${fotoUrl || ''}`
}

export function onFotoAlumnoChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function avisarCambio(idAlumno, fotoUrl) {
  listeners.forEach((fn) => {
    try { fn(idAlumno, fotoUrl) } catch { /* ignore */ }
  })
}

export function invalidarFotoAlumno(idAlumno) {
  const prefix = `${idAlumno}:`
  for (const [key, url] of cache.entries()) {
    if (key.startsWith(prefix)) {
      URL.revokeObjectURL(url)
      cache.delete(key)
    }
  }
}

export async function cargarFotoAlumnoUrl(idAlumno, fotoUrl) {
  if (!idAlumno || !fotoUrl) return null
  const key = cacheKey(idAlumno, fotoUrl)
  if (cache.has(key)) return cache.get(key)

  const res = await adminFetch(`/api/admin/alumnos/${idAlumno}/foto?v=${encodeURIComponent(fotoUrl)}`)
  if (!res.ok) return null
  const blob = await res.blob()
  if (!blob?.size) return null
  const url = URL.createObjectURL(blob)
  cache.set(key, url)
  return url
}

async function leerError(res, fallback) {
  try {
    const data = await res.json()
    return data?.error || fallback
  } catch {
    return fallback
  }
}

export async function subirFotoAlumno(idAlumno, file) {
  const fd = new FormData()
  fd.append('file', file)
  const res = await adminFetch(`/api/admin/alumnos/${idAlumno}/foto`, {
    method: 'POST',
    body: fd,
  })
  if (!res.ok) throw new Error(await leerError(res, 'No se pudo guardar la foto'))
  const data = await res.json()
  invalidarFotoAlumno(idAlumno)
  avisarCambio(idAlumno, data.foto_url || null)
  return data
}

export async function borrarFotoAlumno(idAlumno) {
  const res = await adminFetch(`/api/admin/alumnos/${idAlumno}/foto`, { method: 'DELETE' })
  if (!res.ok) throw new Error(await leerError(res, 'No se pudo borrar la foto'))
  const data = await res.json()
  invalidarFotoAlumno(idAlumno)
  avisarCambio(idAlumno, null)
  return data
}
