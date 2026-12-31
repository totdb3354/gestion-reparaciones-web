/** Tramos del progreso del técnico (spec 2026-12-29-progreso-tecnicos §6.3). Todo con el porcentaje ya redondeado, el que se ve. */

/** 0 nada, 1 chispa, 2 naranja, 3 roja, 4 magenta, 5 violeta, 6 azul. */
export type Nivel = 0 | 1 | 2 | 3 | 4 | 5 | 6

/** Desde qué porcentaje cambia de color la llama. */
export const CORTES_NIVEL: readonly { nivel: Nivel; desde: number }[] = [
  { nivel: 2, desde: 100 },
  { nivel: 3, desde: 110 },
  { nivel: 4, desde: 120 },
  { nivel: 5, desde: 130 },
  { nivel: 6, desde: 150 },
]

/** -2 sin nada, -1 chispa (90-99 %) y, desde el 100 %, de 0 a 10: uno cada 5 %, con tope en el 150 %. El tamaño de la llama va con el escalón. */
export function escalonDe(pct: number): number {
  if (pct < 90) return -2
  if (pct < 100) return -1
  return Math.min(10, Math.floor((pct - 100) / 5))
}

export function nivelDe(escalon: number): Nivel {
  if (escalon < -1) return 0
  if (escalon < 0) return 1
  const pct = 100 + escalon * 5
  return CORTES_NIVEL.reduce<Nivel>((nivel, corte) => (pct >= corte.desde ? corte.nivel : nivel), 2)
}

/** [porcentaje, r, g, b]: los colores del degradado de la barra. */
const CALOR: readonly (readonly [number, number, number, number])[] = [
  [0, 62, 124, 201], [30, 107, 123, 214], [52, 200, 118, 154], [70, 245, 138, 75], [86, 255, 165, 31], [100, 255, 138, 18],
]

/** Color de la punta de la barra: el del degradado en ese sitio. */
export function colorPunta(pct: number): string {
  const p = Math.max(0, Math.min(100, pct))
  const j = Math.max(1, CALOR.findIndex((c) => c[0] >= p))
  const a = CALOR[j - 1]
  const b = CALOR[j]
  const k = (p - a[0]) / (b[0] - a[0])
  const canal = (i: 1 | 2 | 3) => Math.round(a[i] + (b[i] - a[i]) * k)
  return `rgb(${canal(1)},${canal(2)},${canal(3)})`
}
