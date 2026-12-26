import { describe, expect, it } from 'vitest'
import {
  extractFotoAlumnoPath,
  validarBufferFotoAlumno,
} from './foto-alumno'

describe('foto alumno', () => {
  it('acepta rutas internas y rechaza path traversal', () => {
    expect(extractFotoAlumnoPath('181/123.jpg')).toBe('181/123.jpg')
    expect(extractFotoAlumnoPath('../secreto.jpg')).toBe(null)
    expect(extractFotoAlumnoPath('https://x.supabase.co/storage/v1/object/alumnos-fotos/9/1.webp')).toBe('9/1.webp')
  })

  it('valida jpeg y rechaza archivos que no son imagen', () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01])
    expect(validarBufferFotoAlumno(jpeg).ok).toBe(true)
    expect(validarBufferFotoAlumno(Buffer.from('hola')).ok).toBe(false)
  })
})
