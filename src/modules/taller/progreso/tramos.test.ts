import { describe, expect, it } from 'vitest'
import { CORTES_NIVEL, colorPunta, escalonDe, nivelDe } from './tramos'

const nivelCon = (pct: number) => nivelDe(escalonDe(pct))

describe('tramos del progreso (spec 2026-12-29 §6.3)', () => {
  it('escalón: nada, chispa y, desde el 100 %, uno cada 5 % con tope en el 150 %', () => {
    expect([0, 89, 90, 99].map(escalonDe)).toEqual([-2, -2, -1, -1])
    expect([100, 104, 105, 109, 110, 145, 149, 150, 230].map(escalonDe)).toEqual([0, 0, 1, 1, 2, 9, 9, 10, 10])
  })
  it('nivel: cambia de color al 100, 110, 120, 130 y 150', () => {
    expect([0, 89, 90, 99].map(nivelCon)).toEqual([0, 0, 1, 1])
    expect([100, 109, 110, 119, 120, 129, 130, 149, 150, 300].map(nivelCon)).toEqual([2, 2, 3, 3, 4, 4, 5, 5, 6, 6])
  })
  it('los cortes que enseña el detalle', () => {
    expect(CORTES_NIVEL.map((c) => c.desde)).toEqual([100, 110, 120, 130, 150])
    expect(CORTES_NIVEL.map((c) => c.nivel)).toEqual([2, 3, 4, 5, 6])
  })
  it('color de la punta: el del degradado en su sitio, y no pasa de los extremos', () => {
    expect(colorPunta(0)).toBe('rgb(62,124,201)')
    expect(colorPunta(15)).toBe('rgb(85,124,208)')
    expect(colorPunta(70)).toBe('rgb(245,138,75)')
    expect(colorPunta(100)).toBe('rgb(255,138,18)')
    expect(colorPunta(140)).toBe('rgb(255,138,18)')
    expect(colorPunta(-5)).toBe('rgb(62,124,201)')
  })
})
