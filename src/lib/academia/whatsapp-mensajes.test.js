import { describe, expect, it } from 'vitest'
import { mensajeRecordatorioMensualidad, telefonoWhatsAppAlumno } from './whatsapp-mensajes'

describe('whatsapp mensajes academia', () => {
  it('prioriza teléfono del apoderado', () => {
    expect(
      telefonoWhatsAppAlumno({
        telefono: '999111222',
        apoderado: { telefono: '987654321' },
      }),
    ).toBe('51987654321')
  })

  it('arma recordatorio 3 días antes', () => {
    const msg = mensajeRecordatorioMensualidad({
      academiaNombre: 'ACCTKD',
      alumno: { nombres: 'Ana', apellidos: 'Pérez' },
      monto: 80,
      mesLabel: 'Enero 2026',
      fechaVenceLabel: '10 ene 2026',
      tipo: 'antes_3d',
    })
    expect(msg).toContain('3 días')
    expect(msg).toContain('Ana')
    expect(msg).toContain('S/ 80.00')
  })

  it('arma recordatorio día de vence', () => {
    const msg = mensajeRecordatorioMensualidad({
      academiaNombre: 'ACCTKD',
      alumno: { nombres: 'Luis', apellidos: 'R' },
      monto: 50,
      tipo: 'dia_vence',
    })
    expect(msg).toContain('Hoy')
    expect(msg).toContain('S/ 50.00')
  })
})