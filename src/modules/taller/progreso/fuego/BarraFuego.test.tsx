import { StrictMode, type ComponentProps } from 'react'
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { colorPunta } from '../tramos'
import { BarraFuego } from './BarraFuego'

type Props = ComponentProps<typeof BarraFuego>
const barra = (p: Partial<Props> = {}) => <BarraFuego pct={64} terminado={false} tamano="cabecera" etiqueta="64 % de tu objetivo de hoy." {...p} />
const marco = () => screen.getByRole('progressbar').parentElement!
const variable = (n: string) => marco().style.getPropertyValue(n)
const llama = () => marco().querySelector('.fuego-llama')
const puntas = () => new Set(Array.from(marco().querySelectorAll<HTMLElement>('.fuego-viaja, .fuego-bulto'), (e) => e.style.getPropertyValue('--fuego-tip').replaceAll(' ', '')))
const tinte = (pct: number) => new Set([colorPunta(pct).replaceAll(' ', '')])
const avanzar = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const reducir = () => vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false }))

// jsdom no tiene Element.animate: se apunta sobre qué se llama.
let animados: Element[] = []
let hechas: { onfinish: (() => void) | null }[] = []
const veces = (selector: string) => animados.filter((e) => e.matches(selector)).length

beforeEach(() => {
  vi.useFakeTimers()
  animados = []
  hechas = []
  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    value(this: Element) {
      const hecha = { onfinish: null }
      animados.push(this)
      hechas.push(hecha)
      return hecha
    },
  })
})
afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'animate')
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('BarraFuego', () => {
  it('es un progressbar con su texto, y no pasa de 100', () => {
    const { rerender } = render(barra({ className: 'ml-2' }))
    const p = screen.getByRole('progressbar', { name: 'Tu progreso de hoy' })
    expect(p).toHaveAttribute('aria-valuenow', '64')
    expect(p).toHaveAttribute('aria-valuemin', '0')
    expect(p).toHaveAttribute('aria-valuemax', '100')
    expect(p).toHaveAttribute('aria-valuetext', '64 % de tu objetivo de hoy.')
    expect(marco()).toHaveClass('fuego-cabecera', 'ml-2')
    rerender(barra({ pct: 118 }))
    expect(p).toHaveAttribute('aria-valuenow', '100')
  })

  it.each([false, true])('en la cabecera se llena desde cero y la chispa espera a que llegue (StrictMode: %s)', (estricto) => {
    render(estricto ? <StrictMode>{barra({ pct: 92 })}</StrictMode> : barra({ pct: 92 }))
    expect(variable('--fuego-p')).toBe('92')
    expect(variable('--fuego-dur')).toBe('1300ms')
    expect(marco()).toHaveAttribute('data-nivel', '0')
    avanzar(1050)
    expect(marco()).toHaveAttribute('data-nivel', '1')
    expect(marco().querySelectorAll('.fuego-chispa .fuego-brizna')).toHaveLength(6)
    expect(llama()).toBeNull()
    avanzar(400)
    const punta = marco().querySelector<HTMLElement>('.fuego-viaja')!
    expect(punta.style.getPropertyValue('--fuego-tip').replaceAll(' ', '')).toBe(colorPunta(92).replaceAll(' ', ''))
  })

  it('en el detalle aparece en su sitio, con la llama puesta', () => {
    render(barra({ pct: 125, tamano: 'detalle' }))
    expect(marco()).toHaveClass('fuego-detalle')
    expect(variable('--fuego-dur')).toBe('0ms')
    expect(marco()).toHaveAttribute('data-nivel', '4')
    expect(llama()).toHaveAttribute('data-nivel', '4')
    expect(llama()).not.toHaveAttribute('data-prende')
  })

  it('en la cabecera con `desdeCero={false}` aparece en su sitio, con la llama puesta y el aspecto de la cabecera', () => {
    render(barra({ pct: 125, desdeCero: false }))
    expect(marco()).toHaveClass('fuego-cabecera')
    expect(marco()).not.toHaveClass('fuego-detalle')
    expect(variable('--fuego-dur')).toBe('0ms')
    expect(marco()).toHaveAttribute('data-nivel', '4')
    expect(llama()).not.toHaveAttribute('data-prende')
  })

  it('un salto grande recorre los niveles seguidos', () => {
    const { rerender } = render(barra({ pct: 92 }))
    avanzar(1500)
    rerender(barra({ pct: 118 }))
    const vistos: string[] = []
    avanzar(260)
    vistos.push(marco().dataset.escalon!)
    for (let i = 0; i < 3; i++) {
      avanzar(125)
      vistos.push(marco().dataset.escalon!)
    }
    expect(vistos).toEqual(['0', '1', '2', '3'])
    expect(marco()).toHaveAttribute('data-nivel', '3')
    expect(llama()).toHaveAttribute('data-nivel', '3')
  })

  it('al subir da el estirón y el golpe; con el destino en el 100 %, sin pasarse', () => {
    const { rerender } = render(barra({ pct: 64 }))
    avanzar(1500)
    expect(animados).toEqual([])
    rerender(barra({ pct: 73 }))
    expect(variable('--fuego-dur')).toBe('900ms')
    expect(variable('--fuego-curva')).toBe('cubic-bezier(.3,1.75,.45,1)')
    expect(veces('.fuego-pista')).toBe(1)
    expect(veces('.fuego-fogonazo')).toBe(1)
    rerender(barra({ pct: 104 }))
    expect(variable('--fuego-p')).toBe('100')
    expect(variable('--fuego-curva')).toBe('cubic-bezier(.3,.9,.3,1)')
  })

  it('si pierde el 100 %, baja sin golpe y la llama se apaga en el acto', () => {
    const { rerender } = render(barra({ pct: 104, tamano: 'detalle' }))
    rerender(barra({ pct: 62, tamano: 'detalle' }))
    expect(variable('--fuego-p')).toBe('62')
    expect(variable('--fuego-dur')).toBe('650ms')
    expect(marco()).toHaveAttribute('data-nivel', '0')
    expect(marco()).not.toHaveAttribute('data-encendida')
    expect(animados).toEqual([])
    avanzar(550)
    expect(llama()).toBeNull()
  })

  it('celebra solo si se le pide, aunque se lo quiten durante la espera, y recoge las ascuas', () => {
    const { rerender } = render(barra({ pct: 95 }))
    avanzar(1500)
    rerender(barra({ pct: 103, celebrar: true }))
    rerender(barra({ pct: 103, celebrar: false }))
    avanzar(260)
    expect(veces('.fuego-llama')).toBe(1)
    expect(veces('.fuego-brillo')).toBe(1)
    expect(marco().querySelectorAll('.fuego-ascua')).toHaveLength(9)
    hechas.forEach((h) => h.onfinish?.())
    expect(marco().querySelectorAll('.fuego-ascua')).toHaveLength(0)
    // el siguiente nivel, sin pedirlo, prende sin fiesta
    rerender(barra({ pct: 112 }))
    avanzar(1000)
    expect(marco()).toHaveAttribute('data-nivel', '3')
    expect(veces('.fuego-llama')).toBe(1)
  })

  it('con todo terminado se pone verde', () => {
    const { rerender } = render(barra({ pct: 82 }))
    expect(marco()).not.toHaveAttribute('data-terminado')
    rerender(barra({ pct: 82, terminado: true }))
    expect(marco()).toHaveAttribute('data-terminado')
  })

  it('con «reducir movimiento» va todo directo', () => {
    reducir()
    const { rerender } = render(barra({ pct: 92 }))
    expect(marco()).toHaveAttribute('data-nivel', '1')
    rerender(barra({ pct: 151, celebrar: true }))
    expect(marco()).toHaveAttribute('data-escalon', '10')
    expect(llama()).toHaveAttribute('data-nivel', '6')
    expect(animados).toEqual([])
  })

  it('con la pestaña oculta se para, y al volver sigue', () => {
    const oculta = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
    render(barra())
    expect(marco()).not.toHaveAttribute('data-oculta')
    oculta.mockReturnValue(true)
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    expect(marco()).toHaveAttribute('data-oculta')
    oculta.mockReturnValue(false)
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    expect(marco()).not.toHaveAttribute('data-oculta')
  })

  it('104 → 78 → 104, a medias y despacio', () => {
    for (const hueco of [20, 100, 300, 600, 2000]) {
      const { rerender, unmount } = render(barra({ pct: 104 }))
      avanzar(2000)
      expect(variable('--fuego-p')).toBe('100')
      expect(marco()).toHaveAttribute('data-nivel', '2')
      expect(llama()).toHaveAttribute('data-encendida')
      rerender(barra({ pct: 78 }))
      expect(variable('--fuego-p')).toBe('78')
      expect(marco()).toHaveAttribute('data-nivel', '0')
      expect(marco().querySelector('.fuego-llama[data-encendida]')).toBeNull()
      avanzar(hueco)
      rerender(barra({ pct: 104 }))
      avanzar(3750)
      expect(variable('--fuego-p')).toBe('100')
      expect(marco()).toHaveAttribute('data-nivel', '2')
      expect(marco()).toHaveAttribute('data-encendida')
      expect(llama()).toHaveAttribute('data-encendida')
      expect(puntas()).toEqual(tinte(100))
      expect(veces('.fuego-llama')).toBe(0)
      unmount()
    }
  })

  it('muchos cambios seguidos acaban en el último', () => {
    for (const serie of [[64, 73, 85, 92, 108, 95], [92, 118, 62], [40, 151, 112], [99, 100, 99, 100], [130, 101, 134, 88]]) {
      for (const hueco of [0, 40, 300]) {
        const { rerender, unmount } = render(barra({ pct: serie[0] }))
        avanzar(hueco)
        for (const pct of serie.slice(1)) {
          rerender(barra({ pct }))
          avanzar(hueco)
        }
        avanzar(3750)
        const ultimo = serie.at(-1)!
        const lleno = Math.min(100, ultimo)
        expect(variable('--fuego-p')).toBe(`${lleno}`)
        expect(marco().querySelector('.fuego-llama[data-encendida]') !== null).toBe(ultimo >= 100)
        expect(puntas()).toEqual(tinte(lleno))
        const escalon = marco().dataset.escalon
        unmount()
        const detalle = render(barra({ pct: ultimo, tamano: 'detalle' }))
        expect(marco().dataset.escalon).toBe(escalon)
        detalle.unmount()
      }
    }
  })

  it('al desmontarse no deja relojes en marcha', () => {
    const { rerender, unmount } = render(barra({ pct: 92 }))
    avanzar(1500)
    rerender(barra({ pct: 118, celebrar: true }))
    expect(vi.getTimerCount()).toBeGreaterThan(0)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
