import { afterEach, describe, expect, it } from 'vitest'
import { aplicarColor, baseDe, COLORES_CUENTA, colorDe, esColorCuenta } from './colores'

// `css: false` en vitest deja vacío el CSS importado (también con ?raw): se lee del disco (vitest corre desde la raíz
// del proyecto).
// @ts-expect-error la app no incluye los tipos de node; solo este test lee un fichero
import { readFileSync } from 'node:fs'

const css: string = readFileSync('src/shared/styles/colores-cuenta.css', 'utf-8')

afterEach(() => {
  delete document.documentElement.dataset.tema
})

describe('colores de la cuenta', () => {
  it('son los 6 de la spec, en su orden y con su base', () => {
    expect(COLORES_CUENTA.map((c) => [c.id, c.nombre, c.base])).toEqual([
      ['azul', 'Azul marino', '#001232'],
      ['verde', 'Verde bosque', '#1E3B2F'],
      ['petroleo', 'Petróleo', '#0E3A40'],
      ['granate', 'Granate', '#4A1E2A'],
      ['berenjena', 'Berenjena', '#33213F'],
      ['grafito', 'Grafito', '#2A2E35'],
    ])
    expect(baseDe('granate')).toBe('#4A1E2A')
  })

  it('un color desconocido, vacío o null se pinta azul', () => {
    expect(esColorCuenta('verde')).toBe(true)
    expect(esColorCuenta('rojo')).toBe(false)
    expect(colorDe('petroleo')).toBe('petroleo')
    expect(colorDe('rojo')).toBe('azul')
    expect(colorDe(null)).toBe('azul')
    expect(colorDe(undefined)).toBe('azul')
  })

  it('aplicarColor pone data-tema en <html>, y el azul lo quita', () => {
    aplicarColor('verde')
    expect(document.documentElement.dataset.tema).toBe('verde')
    aplicarColor('azul')
    expect(document.documentElement.dataset.tema).toBeUndefined()
    aplicarColor('grafito')
    aplicarColor('no-existe')
    expect(document.documentElement.dataset.tema).toBeUndefined()
  })

  it('cada color menos el azul tiene su bloque en colores-cuenta.css con su base', () => {
    for (const c of COLORES_CUENTA) {
      const bloque = new RegExp(`:root\\[data-tema='${c.id}'\\]\\s*\\{[^}]*--color-azul-noche:\\s*${c.base}`, 'i')
      if (c.id === 'azul') expect(css).not.toContain(`data-tema='azul'`)
      else expect(css).toMatch(bloque)
    }
  })

  it('1.13.1: cada color menos el azul trae su fondo de pantalla (fondo-vista); el azul se queda en el de siempre', () => {
    const FONDOS: Record<string, string> = {
      verde: '#D9EBE4',
      petroleo: '#D9E9EB',
      granate: '#EBD9DE',
      berenjena: '#E4D9EB',
      grafito: '#DCDFE4',
    }
    for (const [id, fondo] of Object.entries(FONDOS)) {
      expect(fondo).not.toBe('#DDE1E7')
      expect(css).toMatch(new RegExp(`:root\\[data-tema='${id}'\\]\\s*\\{[^}]*--color-fondo-vista:\\s*${fondo}`, 'i'))
    }
    expect(Object.keys(FONDOS)).toEqual(COLORES_CUENTA.map((c) => c.id).filter((id) => id !== 'azul'))
  })
})
