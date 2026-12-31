import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { contar, recorrer, relanzar, useBucles, type Fiesta } from './movimiento'

const reducir = () => vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false }))

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('contar', () => {
  it('va de un número a otro sin repetir ninguno y acaba justo', () => {
    const vistos: number[] = []
    contar(60, 73, 900, (n) => vistos.push(n))
    vi.advanceTimersByTime(1000)
    expect(vistos[0]).toBe(60)
    expect(vistos.at(-1)).toBe(73)
    expect(vistos).toEqual([...new Set(vistos)].sort((a, b) => a - b))
    expect(vi.getTimerCount()).toBe(0)
  })

  it('se puede parar a medias', () => {
    const vistos: number[] = []
    const parar = contar(0, 90, 1300, (n) => vistos.push(n))
    vi.advanceTimersByTime(200)
    parar()
    const hasta = vistos.length
    vi.advanceTimersByTime(2000)
    expect(vistos).toHaveLength(hasta)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('con «reducir movimiento», directo', () => {
    reducir()
    const vistos: number[] = []
    contar(0, 90, 1300, (n) => vistos.push(n))
    expect(vistos).toEqual([90])
  })
})

describe('recorrer', () => {
  const lanzar = (desde: number, meta: number, espera = 0) => {
    const pasos: [number, Fiesta][] = []
    const parar = recorrer(desde, meta, espera, (e, f) => pasos.push([e, f]))
    return { pasos, parar }
  }

  it('sube los escalones uno a uno en medio segundo como mucho, y celebra los cambios de color y el final', () => {
    const { pasos } = lanzar(-1, 4)
    expect(pasos).toEqual([[0, 'chica']])
    vi.advanceTimersByTime(500)
    expect(pasos).toEqual([[0, 'chica'], [1, null], [2, 'chica'], [3, null], [4, 'grande']])
    const largo = lanzar(-2, 10)
    vi.advanceTimersByTime(500)
    expect(largo.pasos.at(-1)).toEqual([10, 'grande'])
  })

  it('desde el 100 % el final es una celebración chica; al bajar, directo y sin celebrar', () => {
    expect(lanzar(1, 2).pasos).toEqual([[2, 'chica']])
    expect(lanzar(7, 1, 260).pasos).toEqual([[1, null]])
    expect(lanzar(3, -2, 260).pasos).toEqual([[-2, null]])
  })

  it('espera a que llegue la barra y se puede parar', () => {
    const { pasos, parar } = lanzar(-1, 0, 260)
    vi.advanceTimersByTime(259)
    expect(pasos).toEqual([])
    parar()
    vi.advanceTimersByTime(1000)
    expect(pasos).toEqual([])
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('relanzar', () => {
  const montar = () => {
    const raiz = document.createElement('div')
    const copias: { id?: string; el: HTMLElement; fotogramas: unknown; tiempos: unknown; startTime: number | null; pause: ReturnType<typeof vi.fn>; cancel: ReturnType<typeof vi.fn> }[] = []
    const css = (playState = 'running', iterations = Infinity) => {
      const el = raiz.appendChild(document.createElement('i'))
      const tiempos = { duration: 3200, delay: -700, iterations }
      el.animate = ((fotogramas: unknown, t: unknown) => {
        const copia = { el, fotogramas, tiempos: t, startTime: null, pause: vi.fn(), cancel: vi.fn() }
        copias.push(copia)
        return copia
      }) as unknown as HTMLElement['animate']
      return { animationName: 'fuego-ola', playState, effect: { target: el, getTiming: () => tiempos, getKeyframes: () => [{ opacity: '0' }] } }
    }
    const lista = [css(), css('paused'), css('running', 1), { playState: 'running', effect: null }]
    Object.assign(raiz, { animate: () => {}, getAnimations: () => lista as unknown as Animation[] })
    return { raiz, copias, hijos: Array.from(raiz.children) as HTMLElement[] }
  }

  it('copia las CSS que no paran, con sus fotogramas y tiempos, todas en hora, y apaga las originales', () => {
    const { raiz, copias, hijos } = montar()
    relanzar(raiz)
    expect(copias.map((c) => c.el)).toEqual([hijos[0], hijos[1]])
    expect(copias[0].fotogramas).toEqual([{ opacity: '0' }])
    expect(copias[0].tiempos).toEqual({ duration: 3200, delay: -700, iterations: Infinity })
    expect(copias[0].id).toBe('fuego-ola') // el nombre de la de CSS: así se reconoce en las pruebas del navegador
    expect(copias[0].startTime).toBe(0)
    expect(copias[0].pause).not.toHaveBeenCalled()
    expect(copias[1].pause).toHaveBeenCalled() // la que el CSS tiene en pausa sigue en pausa
    expect(hijos.map((h) => h.style.animationName)).toEqual(['none', 'none', ''])
  })

  it('al deshacerlo quita las copias y devuelve el mando al CSS', () => {
    const { raiz, copias, hijos } = montar()
    relanzar(raiz)()
    copias.forEach((c) => expect(c.cancel).toHaveBeenCalled())
    expect(hijos.map((h) => h.style.animationName)).toEqual(['', '', ''])
  })

  it('sin la API de animaciones no hace nada', () => {
    expect(() => relanzar(document.createElement('div'))()).not.toThrow()
  })
})

describe('useBucles', () => {
  it('al cambiar el estado y al desmontar quita las copias y deja de observar', () => {
    const ojos: { observe: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }[] = []
    vi.stubGlobal('ResizeObserver', class {
      observe = vi.fn()
      disconnect = vi.fn()
      constructor() {
        ojos.push(this)
      }
    })
    const el = document.createElement('div')
    const copias: { cancel: ReturnType<typeof vi.fn> }[] = []
    el.animate = (() => {
      const copia = { cancel: vi.fn(), pause: vi.fn() }
      copias.push(copia)
      return copia
    }) as unknown as HTMLElement['animate']
    const css = { animationName: 'fuego-ola', playState: 'running', effect: { target: el, getTiming: () => ({ iterations: Infinity }), getKeyframes: () => [] } }
    el.getAnimations = () => [css] as unknown as Animation[]
    const ref = { current: el }
    const { rerender, unmount } = renderHook(({ estado }) => useBucles(ref, estado), { initialProps: { estado: '1' } })
    expect([copias.length, ojos.length]).toEqual([1, 1])
    expect(ojos[0].observe).toHaveBeenCalledWith(el)

    rerender({ estado: '2' })
    expect(ojos[0].disconnect).toHaveBeenCalled()
    expect(copias[0].cancel).toHaveBeenCalled()
    expect([copias.length, ojos.length]).toEqual([2, 2])
    expect(copias[1].cancel).not.toHaveBeenCalled()

    unmount()
    expect(ojos[1].disconnect).toHaveBeenCalled()
    expect(copias[1].cancel).toHaveBeenCalled()
    expect(el.style.animationName).toBe('')
  })
})
