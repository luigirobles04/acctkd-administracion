import { describe, expect, it } from 'vitest'
import { nombreHorario, validarHorario, etiquetaDias } from './horario'

describe('horario', () => {
  it('arma el nombre como los turnos actuales', () => {
    expect(nombreHorario({ dias: [1, 3, 5], horaInicio: '16:00', horaFin: '17:00' }))
      .toBe('L-M-V 4:00 - 5:00 PM')
    expect(nombreHorario({ dias: [2, 4], horaInicio: '19:00:00', horaFin: '20:00:00' }))
      .toBe('Ma-J 7:00 - 8:00 PM')
  })

  it('valida días y horas', () => {
    expect(validarHorario({ dias: [], horaInicio: '16:00', horaFin: '17:00' })).toMatch(/día/)
    expect(validarHorario({ dias: [1], horaInicio: '18:00', horaFin: '17:00' })).toMatch(/fin/)
    expect(validarHorario({ dias: [2, 4], horaInicio: '16:00', horaFin: '17:00' })).toBeNull()
  })

  it('etiqueta presets', () => {
    expect(etiquetaDias([1, 3, 5])).toBe('3 días · Lun · Mié · Vie')
  })
})