import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { acompasar, contar, recorrer, type Fiesta } from './movimiento'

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

describe('acompasar', () => {
  it('pone en hora solo el pulso que está en marcha', () => {
    const hecha = (animationName: string, playState = 'running') => ({ animationName, playState, startTime: 700 })
    const ola = hecha('fuego-ola'), recibe = hecha('fuego-recibe'), vaiven = hecha('fuego-vaiven'), parada = hecha('fuego-bulto', 'paused')
    const raiz = Object.assign(document.createElement('div'), { getAnimations: () => [ola, recibe, vaiven, parada] as unknown as Animation[] })
    acompasar(raiz)
    vi.advanceTimersByTime(50)
    expect([ola, recibe, vaiven, parada].map((a) => a.startTime)).toEqual([0, 0, 700, 700])
  })
})
