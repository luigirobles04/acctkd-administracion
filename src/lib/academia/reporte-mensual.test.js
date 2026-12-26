import { describe, expect, it } from 'vitest'
import { resumirAsistenciaMes, resumirPagosMes } from './reporte-mensual'

describe('reporte mensual academia', () => {
  it('suma cobrado del mes y lista morosos', () => {
    const r = resumirPagosMes(
      [
        { estado: 'pagado', fecha_pago: '2026-12-04', monto: 100, alumno: { nombres: 'Ana', apellidos: 'Torres' } },
        { estado: 'pagado', fecha_pago: '2026-11-04', monto: 50 },
        { estado: 'vencido', monto: 80, alumno: { nombres: 'Luis', apellidos: 'Lopez' }, fecha_vencimiento: '2026-12-01' },
        { estado: 'pendiente', monto_final: 90, alumno: { nombres: 'Marco', apellidos: 'Vega' } },
      ],
      '2026-12',
    )
    expect(r.cobrado).toBe(100)
    expect(r.vencidos).toBe(1)
    expect(r.pendientes).toBe(1)
    expect(r.morosos).toHaveLength(2)
  })

  it('calcula porcentaje de asistencia', () => {
    expect(resumirAsistenciaMes([{ presente: true }, { presente: false }, { presente: true }])).toEqual({
      presente: 2,
      total: 3,
      pct: 67,
    })
    expect(resumirAsistenciaMes([]).pct).toBe(null)
  })
})
