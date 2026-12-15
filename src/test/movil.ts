import { vi } from 'vitest'
import { CONSULTA_MOVIL } from '@/shared/lib/movil'

/** `matchMedia` falso para probar la vista móvil en jsdom (que no lo tiene): la consulta del móvil da `movil`; cualquier otra,
 *  `false`. `cambiar` simula girar el móvil o cambiar el ancho (avisa a los oyentes de `change`). Deshacer con
 *  `vi.unstubAllGlobals()` en `afterEach`. */
export function simularMovil(movil = true) {
  let actual = movil
  const oyentes = new Set<() => void>()
  vi.stubGlobal('matchMedia', (q: string) => ({
    get matches() { return q === CONSULTA_MOVIL && actual },
    media: q,
    onchange: null,
    addEventListener: (_: string, f: () => void) => oyentes.add(f),
    removeEventListener: (_: string, f: () => void) => oyentes.delete(f),
    addListener() {}, removeListener() {}, dispatchEvent: () => false,
  }))
  return { cambiar(m: boolean) { actual = m; oyentes.forEach((f) => f()) } }
}
