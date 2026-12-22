import { describe, expect, it } from 'vitest'
import { leerValor, textoCambio } from './cambios'

describe('valores de las tablas', () => {
  it('acepta coma o punto, de 0 a 99,999', () => {
    expect(leerValor('1,6')).toBe(1.6)
    expect(leerValor(' 0.625 ')).toBe(0.625)
    expect(leerValor('')).toBeNull()
    expect(leerValor('-1')).toBeNull()
    expect(leerValor('100')).toBeNull()
    expect(leerValor('abc')).toBeNull()
  })
  it('describe cada cambio como el registro', () => {
    expect(textoCambio('Pantalla', 1.47, false, 1.6, 1.47)).toBe('Pantalla: 1,47 → 1,6 (a mano)')
    expect(textoCambio('Otro', 0.75, true, null, 1.2)).toBe('Otro: 0,75 (a mano) → 1,2 (ERP)')
  })
})
