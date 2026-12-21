import { describe, expect, it } from 'vitest'
import { datosLineas } from './datosLineas'

describe('datosLineas', () => {
  it('un null (o un valor que falta) se queda en null, nunca 0', () => {
    const d = datosLineas(['a', 'b', 'c'], [{ nombre: 'X', valores: [1, null] }, { nombre: 'X', valores: [2, 3, 4] }])
    expect(d).toEqual([{ etiqueta: 'a', s0: 1, s1: 2 }, { etiqueta: 'b', s0: null, s1: 3 }, { etiqueta: 'c', s0: null, s1: 4 }])
  })
  it('dos series con el mismo nombre no se pisan', () => {
    const d = datosLineas(['a'], [{ nombre: 'Igual', valores: [1] }, { nombre: 'Igual', valores: [2] }])
    expect(d[0].s0).toBe(1)
    expect(d[0].s1).toBe(2)
  })
})
