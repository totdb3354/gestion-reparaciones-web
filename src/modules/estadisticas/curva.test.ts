import { describe, expect, it } from 'vitest'
import { filtrarCurva } from './curva'

const f = (hora: string, horasPresencia: number) => ({ hora, puntosPorHora: 1, horasPresencia })

describe('filtrarCurva', () => {
  it('quita lo que está por debajo del 60 % del máximo y deja el límite', () => {
    expect(filtrarCurva([f('08:30', 17), f('09:00', 30), f('09:30', 18), f('10:00', 29)]).map((c) => c.hora)).toEqual(['09:00', '09:30', '10:00'])
  })
  it('curva vacía o sin presencia: nada', () => {
    expect(filtrarCurva([])).toEqual([])
    expect(filtrarCurva([f('09:00', 0)])).toEqual([])
  })
})
