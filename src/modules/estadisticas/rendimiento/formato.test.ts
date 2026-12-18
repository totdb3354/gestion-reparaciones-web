import { describe, expect, it } from 'vitest'
import { colorCifra, flecha, fmt } from './formato'

describe('formato de Rendimiento', () => {
  it('cifras con coma; sin valor, un guion', () => {
    expect(fmt(15.44)).toBe('15,4')
    expect(fmt(0.625, 3)).toBe('0,625')
    expect(fmt(null)).toBe('—')
  })
  it('verde si llega al objetivo, ámbar si pasa su nivel sin llegar, rojo si no llega a su nivel', () => {
    expect(colorCifra(17, 15.4, 16.6)).toBe('verde')
    expect(colorCifra(16, 15.4, 16.6)).toBe('ambar')
    expect(colorCifra(15, 15.4, 16.6)).toBe('rojo')
    expect(colorCifra(15, 15.4, null)).toBe('neutro') // posventa: sin objetivo
    expect(colorCifra(null, 15.4, 16.6)).toBe('neutro')
  })
  it('flecha con la diferencia frente al periodo anterior', () => {
    expect(flecha(16.6, 15.4)).toEqual({ simbolo: '▲', texto: '1,2', sube: true })
    expect(flecha(15, 15.4)).toEqual({ simbolo: '▼', texto: '0,4', sube: false })
    expect(flecha(15, null)).toBeNull()
  })
})
