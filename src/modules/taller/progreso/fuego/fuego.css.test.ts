import { describe, expect, it } from 'vitest'
// `css: false` en vitest deja vacío el CSS importado: se lee del disco (vitest corre desde la raíz del proyecto).
// @ts-expect-error la app no incluye los tipos de node; solo este test lee un fichero
import { readFileSync } from 'node:fs'

const css: string = (readFileSync('src/modules/taller/progreso/fuego/fuego.css', 'utf-8') as string).replace(/\/\*[\s\S]*?\*\//g, '')
const nombres = (r: RegExp) => [...css.matchAll(r)].map((m) => m[1])

describe('fuego.css', () => {
  it('clases, variables y animaciones, todas con su prefijo', () => {
    expect(nombres(/\.([a-z][\w-]*)/gi).filter((n) => !/^fuego(-|$)/.test(n))).toEqual([])
    expect(nombres(/--([\w-]+)/g).filter((n) => !n.startsWith('fuego-'))).toEqual([])
    expect(nombres(/@keyframes ([\w-]+)/g).filter((n) => !n.startsWith('fuego-'))).toEqual([])
  })

  it('las animaciones solo mueven transform, scale y opacity', () => {
    const fotogramas = css.split('@keyframes').slice(1).map((t) => t.slice(0, t.search(/\n\}/))).join('')
    expect(new Set([...fotogramas.matchAll(/^\s+([a-z-]+):/gm)].map((m) => m[1]))).toEqual(new Set(['transform', 'opacity', 'scale']))
  })

  it('el ritmo del pulso de cada tramo es el del spec', () => {
    expect(nombres(/--fuego-ritmo: ([\d.]+s)/g)).toEqual(['3.2s', '2.7s', '2.5s', '2.3s', '2.1s', '1.95s', '1.8s'])
  })

  it('quieto con «reducir movimiento» y con la pestaña oculta', () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*animation: none !important;\s*transition: none !important/)
    expect(css).toMatch(/\[data-oculta\] \*[\s\S]*animation-play-state: paused !important/)
  })
})
