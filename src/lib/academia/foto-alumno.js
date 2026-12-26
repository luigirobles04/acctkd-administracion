export const BUCKET_ALUMNOS_FOTOS = 'alumnos-fotos'
export const FOTO_ALUMNO_MAX_BYTES = 5 * 1024 * 1024

const PATH_OK = /^\d+\/[A-Za-z0-9._-]+$/

/** Extrae la ruta interna del bucket desde path relativo o URL guardada en BD. */
export function extractFotoAlumnoPath(fotoUrl) {
  if (!fotoUrl?.trim()) return null
  const v = fotoUrl.trim()
  if (v.startsWith('http://') || v.startsWith('https://')) {
    const m = v.match(/alumnos-fotos\/([^?]+)/)
    return m ? decodeURIComponent(m[1]) : null
  }
  if (v.includes('..')) return null
  const path = v.replace(/^\/+/, '')
  return PATH_OK.test(path) ? path : null
}

export function detectarTipoImagen(buffer) {
  if (!buffer || buffer.length < 12) return null
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' }
  }
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return { mime: 'image/png', ext: 'png' }
  }
  if (
    buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
    buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50
  ) {
    return { mime: 'image/webp', ext: 'webp' }
  }
  return null
}

export function validarBufferFotoAlumno(buffer) {
  if (!buffer?.length) return { ok: false, error: 'Archivo vacío' }
  if (buffer.length > FOTO_ALUMNO_MAX_BYTES) {
    return { ok: false, error: 'La foto no puede pesar más de 5 MB' }
  }
  const tipo = detectarTipoImagen(buffer)
  if (!tipo) return { ok: false, error: 'Usa una imagen JPG, PNG o WEBP' }
  return { ok: true, ...tipo }
}
