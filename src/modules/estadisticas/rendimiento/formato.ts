export type ColorCifra = 'verde' | 'ambar' | 'rojo' | 'neutro'

export function fmt(n: number | null | undefined, dec = 1): string {
  if (n == null) return '—'
  return n.toLocaleString('es-ES', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: false })
}

/** Verde si llega al objetivo, ámbar si pasa su nivel sin llegar, rojo si no llega a su nivel (spec 2026-12-17 §12.2).
 *  Sin objetivo (posventa) o sin cifra, sin color. */
export function colorCifra(valor: number | null | undefined, nivel: number, objetivo: number | null | undefined): ColorCifra {
  if (valor == null || objetivo == null) return 'neutro'
  if (valor >= objetivo) return 'verde'
  return valor >= nivel ? 'ambar' : 'rojo'
}

export const CLASE_COLOR: Record<ColorCifra, string> = {
  verde: 'text-recibido-text', ambar: 'text-amber-700', rojo: 'text-texto-error', neutro: 'text-azul-medio',
}

export function flecha(actual: number | null | undefined, anterior: number | null | undefined) {
  if (actual == null || anterior == null) return null
  const d = actual - anterior
  return { simbolo: d >= 0 ? '▲' : '▼', texto: fmt(Math.abs(d)), sube: d >= 0 }
}

export const ETIQUETA_GRUPO: Record<string, string> = { REPARACION: 'Reparación', CRISTAL: 'Cristal', POSVENTA: 'Posventa' }
