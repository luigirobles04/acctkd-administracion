import { describe, expect, it } from 'vitest'
import { montoPensionAlumno, tienePensionEspecial } from './pension'

describe('pension helpers', () => {
  it('usa el monto del plan si el alumno no tiene pensión propia', () => {
    expect(montoPensionAlumno({ plan: { monto: 130 } })).toBe(130)
    expect(tienePensionEspecial({ plan: { monto: 130 } })).toBe(false)
  })

  it('detecta pensión propia por disciplina en matrícula', () => {
    const { tienePensionPropiaEnDisciplina } = require('./pension')
    const alumno = {
      matriculas: [{ activo: true, monto_mensualidad: 95, programa: { codigo: 'mma' } }],
    }
    expect(tienePensionPropiaEnDisciplina(alumno, 'mma')).toBe(true)
    expect(tienePensionPropiaEnDisciplina(alumno, 'ballet')).toBe(false)
  })

  it('prioriza la pensión personalizada', () => {
    const alumno = { monto_mensualidad: 80, plan: { monto: 130 } }
    expect(montoPensionAlumno(alumno)).toBe(80)
    expect(tienePensionEspecial(alumno)).toBe(true)
  })

  it('suma las pensiones de cada taller activo', () => {
    const alumno = {
      matriculas: [
        { activo: true, monto_mensualidad: 130 },
        { activo: true, monto_mensualidad: 90 },
        { activo: false, monto_mensualidad: 50 },
      ],
    }
    expect(montoPensionAlumno(alumno)).toBe(220)
  })
})
