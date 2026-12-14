/** Frontera del móvil (1.6.0): por debajo de 768 px. Es la misma que `max-md` de Tailwind 4 (`width < 48rem`). */
export const CONSULTA_MOVIL = '(width < 48rem)'

/** ¿Estamos ahora en la vista móvil? Sin `matchMedia` (entornos de prueba) se asume escritorio. */
export const esMovil = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(CONSULTA_MOVIL).matches
