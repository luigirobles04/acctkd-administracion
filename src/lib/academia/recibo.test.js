import { describe, expect, it } from 'vitest'
import { camposRecibo, formatearNumeroRecibo, montoNetoPago, periodoRecibo, siguienteNumeroDesdeLista } from './recibo'

describe('recibo academia', () => {
  it('formatea correlativo anual', () => {
    expect(formatearNumeroRecibo(2026, 12)).toBe('2026-000012')
  })

  it('calcula el siguiente número a partir de recibos existentes', () => {
    expect(siguienteNumeroDesdeLista(['2026-000003', '2025-000099', '2026-000010'], 2026)).toBe('2026-000011')
    expect(siguienteNumeroDesdeLista([], 2026)).toBe('2026-000001')
  })

  it('usa monto_final cuando existe', () => {
    expect(montoNetoPago({ monto: 80, monto_final: 70 })).toBe(70)
    expect(montoNetoPago({ monto: 80 })).toBe(80)
  })

  it('arma periodo y datos del alumno para el recibo', () => {
    expect(periodoRecibo({ mes_correspondiente: '2026-12-01' })).toMatch(/diciembre/i)
    const campos = camposRecibo({
      numero_recibo: '2026-000001',
      monto: 130,
      estado: 'pagado',
      mes_correspondiente: '2026-12-01',
      alumno: { nombres: 'Iker', apellidos: 'Medina Salas', dni: '123', codigo_alumno: 'CCTKD-0059' },
    })
    expect(campos.nombre).toBe('Iker Medina Salas')
    expect(campos.filas.some(([k, v]) => k === 'Código' && v === 'CCTKD-0059')).toBe(true)
    expect(campos.filas.some(([k]) => k === 'Periodo')).toBe(true)
  })
})
