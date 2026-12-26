import { adminFetch } from '@/lib/admin-client'

const cache = new Map()

function cacheKey(idMaestro, fotoUrl) {
  return `m:${idMaestro}:${fotoUrl || ''}`
}

export function invalidarFotoMaestro(idMaestro) {
  const prefix = `m:${idMaestro}:`
  for (const [key, url] of cache.entries()) {
    if (key.startsWith(prefix)) {
      URL.revokeObjectURL(url)
      cache.delete(key)
    }
  }
}

export async function cargarFotoMaestroUrl(idMaestro, fotoUrl) {
  if (!idMaestro || !fotoUrl) return null
  const key = cacheKey(idMaestro, fotoUrl)
  if (cache.has(key)) return cache.get(key)
  const res = await adminFetch(`/api/admin/maestros/${idMaestro}/foto?v=${encodeURIComponent(fotoUrl)}`)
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

export async function subirFotoMaestro(idMaestro, file) {
  const fd = new FormData()
  fd.append('file', file)
  const res = await adminFetch(`/api/admin/maestros/${idMaestro}/foto`, { method: 'POST', body: fd })
  if (!res.ok) throw new Error(await leerError(res, 'No se pudo guardar la foto'))
  const data = await res.json()
  invalidarFotoMaestro(idMaestro)
  return data
}

export async function borrarFotoMaestro(idMaestro) {
  const res = await adminFetch(`/api/admin/maestros/${idMaestro}/foto`, { method: 'DELETE' })
  if (!res.ok) throw new Error(await leerError(res, 'No se pudo borrar la foto'))
  const data = await res.json()
  invalidarFotoMaestro(idMaestro)
  return data
}