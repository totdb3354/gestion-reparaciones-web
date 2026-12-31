import { afterEach, describe, expect, it, vi } from 'vitest'
import { apuntarCelebrado, leerCelebrado } from './recuerdo'

const HOY = '2026-12-29'

afterEach(() => vi.restoreAllMocks())

describe('lo celebrado hoy, por usuario (spec 2026-12-29 §6.4)', () => {
  it('sin nada guardado, 0', () => {
    expect(leerCelebrado(8, HOY)).toBe(0)
  })
  it('se recuerda el nivel más alto: bajar y volver a subir no lo borra', () => {
    apuntarCelebrado(8, HOY, 3)
    apuntarCelebrado(8, HOY, 2)
    expect(leerCelebrado(8, HOY)).toBe(3)
    apuntarCelebrado(8, HOY, 5)
    expect(leerCelebrado(8, HOY)).toBe(5)
  })
  it('es de cada usuario (los PCs del taller se comparten) y de cada día', () => {
    apuntarCelebrado(8, HOY, 4)
    expect(leerCelebrado(9, HOY)).toBe(0)
    expect(leerCelebrado(8, '2026-12-30')).toBe(0)
    apuntarCelebrado(8, '2026-12-30', 2)
    expect(leerCelebrado(8, '2026-12-30')).toBe(2)
    expect(localStorage).toHaveLength(1)
  })
  it.each(['{', 'null', '7', '{"fecha":"2026-12-29"}', '{"fecha":"2026-12-29","celebrado":9}', '{"fecha":"2026-12-29","celebrado":"3"}'])('guardado sin forma válida (%s): 0', (crudo) => {
    localStorage.setItem('fsgr.progreso.8', crudo)
    expect(leerCelebrado(8, HOY)).toBe(0)
  })
  it('con el almacenamiento bloqueado no revienta', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado') })
    expect(() => apuntarCelebrado(8, HOY, 2)).not.toThrow()
    expect(leerCelebrado(8, HOY)).toBe(0)
  })
})
