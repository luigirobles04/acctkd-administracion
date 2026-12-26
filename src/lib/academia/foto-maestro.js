export const BUCKET_MAESTROS_FOTOS = 'alumnos-fotos'
export const FOTO_MAESTRO_MAX_BYTES = 5 * 1024 * 1024

const PATH_OK = /^maestro\/\d+\/[A-Za-z0-9._-]+$/

export function extractFotoMaestroPath(fotoUrl) {
  if (!fotoUrl?.trim()) return null
  const v = fotoUrl.trim()
  if (v.startsWith('http://') || v.startsWith('https://')) {
    const m = v.match(/alumnos-fotos\/([^?]+)/)
    const path = m ? decodeURIComponent(m[1]) : null
    return path && path.startsWith('maestro/') ? path : null
  }
  if (v.includes('..')) return null
  const path = v.replace(/^\/+/, '')
  return PATH_OK.test(path) ? path : null
}

export { detectarTipoImagen, validarBufferFotoAlumno as validarBufferFotoMaestro } from '@/lib/academia/foto-alumno'