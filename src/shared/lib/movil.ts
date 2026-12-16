import { useSyncExternalStore } from 'react'

/** Frontera del móvil (1.6.0): por debajo de 768 px. Es la misma que `max-md` de Tailwind 4 (`width < 48rem`). */
export const CONSULTA_MOVIL = '(width < 48rem)'

/** ¿Estamos ahora en la vista móvil? Sin `matchMedia` (entornos de prueba) se asume escritorio. */
export const esMovil = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(CONSULTA_MOVIL).matches

function suscribir(aviso: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {}
  const consulta = window.matchMedia(CONSULTA_MOVIL)
  consulta.addEventListener('change', aviso)
  return () => consulta.removeEventListener('change', aviso)
}

/** ¿Vista móvil? (1.9.0) Como `esMovil()`, pero se vuelve a pintar al cambiar el ancho (girar el móvil). Sin `matchMedia`,
 *  escritorio. Las pantallas adaptadas lo usan para pintar tarjetas en vez de la tabla. */
export function useEsMovil(): boolean {
  return useSyncExternalStore(suscribir, esMovil, () => false)
}
