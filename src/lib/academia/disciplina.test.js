import { describe, expect, it } from 'vitest'
import {
  alumnoAsociadoADisciplina,
  alumnoEnDisciplina,
  alumnosActivosDeDisciplina,
  cambiarRutaDisciplina,
  hrefDisciplina,
  inicioDisciplina,
  montoDisciplina,
  pagoEsDeDisciplina,
} from './disciplina'

const alumno = {
  matriculas: [
    { activo: true, monto_mensualidad: 130, programa: { codigo: 'taekwondo' } },
    { activo: true, monto_mensualidad: 90, programa: { codigo: 'mma' } },
    { activo: false, monto_mensualidad: 70, programa: { codigo: 'ballet' } },
  ],
}

describe('disciplina helpers', () => {
  it('separa alumnos por disciplina activa', () => {
    expect(alumnoEnDisciplina(alumno, 'taekwondo')).toBe(true)
    expect(alumnoEnDisciplina(alumno, 'mma')).toBe(true)
    expect(alumnoEnDisciplina(alumno, 'ballet')).toBe(false)
  })

  it('usa la pensión de esa disciplina', () => {
    expect(montoDisciplina(alumno, 'mma')).toBe(90)
    expect(montoDisciplina(alumno, 'ballet')).toBe(0)
  })

  it('arma rutas de MMA y ballet sin mezclar taekwondo', () => {
    expect(hrefDisciplina('/admin/alumnos', 'mma')).toBe('/admin/alumnos?d=mma')
    expect(hrefDisciplina('/admin/alumnos?buscar=1', 'ballet')).toBe('/admin/alumnos?buscar=1&d=ballet')
    expect(hrefDisciplina('/admin/alumnos?d=mma', 'taekwondo')).toBe('/admin/alumnos')
    expect(inicioDisciplina('mma')).toBe('/admin/dashboard?d=mma')
    expect(inicioDisciplina('taekwondo')).toBe('/admin/dashboard')
    expect(cambiarRutaDisciplina('/admin/alumnos', '', 'ballet')).toBe('/admin/alumnos?d=ballet')
    expect(cambiarRutaDisciplina('/admin/alumnos', '?d=mma', 'taekwondo')).toBe('/admin/alumnos')
  })

  it('no lista en taekwondo a quien solo tiene matrícula MMA inactiva', () => {
    const soloMma = {
      id_alumno: 9,
      id_plan: 4,
      matriculas: [{ activo: false, programa: { codigo: 'mma' } }],
    }
    const planes = [
      { id_plan: 4, programa: { codigo: 'mma' } },
    ]
    expect(alumnoAsociadoADisciplina(soloMma, 'mma', planes)).toBe(true)
    expect(alumnosActivosDeDisciplina([soloMma], 'taekwondo', planes)).toHaveLength(0)
    expect(alumnosActivosDeDisciplina([soloMma], 'mma', planes)).toHaveLength(1)
  })

  it('deja los cobros de taekwondo fuera de MMA', () => {
    const planes = [
      { id_plan: 1, id_programa: 1, programa: { codigo: 'taekwondo' } },
      { id_plan: 4, id_programa: 2, programa: { codigo: 'mma' } },
    ]
    expect(pagoEsDeDisciplina({ id_plan: 1 }, 'mma', planes)).toBe(false)
    expect(pagoEsDeDisciplina({ id_plan: 4 }, 'mma', planes)).toBe(true)
    expect(pagoEsDeDisciplina({ id_plan: null }, 'taekwondo', planes)).toBe(true)
  })
})
