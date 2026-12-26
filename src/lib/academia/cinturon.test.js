import { describe, expect, it } from 'vitest'
import {
  colorCinturonVisible,
  colorPuntaCinturon,
  esGradoDan,
  etiquetaCinturon,
  varianteCinturon,
} from './cinturon'

describe('cinturon helpers', () => {
  it('detecta dan y variante con franja dorada', () => {
    expect(esGradoDan('1º dan')).toBe(true)
    expect(varianteCinturon({ nombre: '1º dan', color_cinturon: '#111111' })).toBe('black-dan')
  })

  it('usa color de BD en kup de color', () => {
    const g = { nombre: '8º kup', color_cinturon: '#facc15' }
    expect(varianteCinturon(g)).toBe('color')
    expect(colorCinturonVisible(g)).toBe('#facc15')
    expect(etiquetaCinturon(g)).toBe('8º kup')
  })

  it('traduce nombres de color de la academia a hex', () => {
    expect(colorCinturonVisible({ nombre: 'Verde', color_cinturon: 'Verde' })).toBe('#22a34a')
    expect(colorCinturonVisible({ nombre: 'Blanco', color_cinturon: 'Blanco' })).toBe('#e8eaed')
    expect(varianteCinturon({ nombre: 'Negro 1er Dan', color_cinturon: 'Negro' })).toBe('black-dan')
  })

  it('lee el color de la punta en grados intermedios', () => {
    const g = { nombre: 'Blanco punta amarilla', color_cinturon: 'Blanco' }
    expect(colorCinturonVisible(g)).toBe('#e8eaed')
    expect(colorPuntaCinturon(g)).toBe('#f5c518')
    expect(colorPuntaCinturon({ nombre: 'Rojo punta negro', color_cinturon: 'Rojo' })).toBe('#1a1a1a')
  })

  it('cae a gris si no hay grado', () => {
    expect(etiquetaCinturon(null)).toBe('Sin grado')
    expect(colorCinturonVisible(null)).toBe('#e2e8f0')
  })
})
