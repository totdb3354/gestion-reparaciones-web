/**
 * Color de la cuenta (spec 2026-12-18-color-cuenta). Mismos ids que `ColoresCuenta` del servidor. `base` es el tono de la
 * barra: el submenú de «Hola, …» lo usa en su muestra. Los demás tonos de cada color están en `colores-cuenta.css`.
 */
export const COLORES_CUENTA = [
  { id: 'azul', nombre: 'Azul marino', base: '#001232' },
  { id: 'verde', nombre: 'Verde bosque', base: '#1E3B2F' },
  { id: 'petroleo', nombre: 'Petróleo', base: '#0E3A40' },
  { id: 'granate', nombre: 'Granate', base: '#4A1E2A' },
  { id: 'berenjena', nombre: 'Berenjena', base: '#33213F' },
  { id: 'grafito', nombre: 'Grafito', base: '#2A2E35' },
] as const

export type IdColorCuenta = (typeof COLORES_CUENTA)[number]['id']

/** Quien no ha elegido: el azul de siempre (el servidor lo guarda como NULL). */
export const COLOR_POR_DEFECTO: IdColorCuenta = 'azul'

export function esColorCuenta(x: unknown): x is IdColorCuenta {
  return COLORES_CUENTA.some((c) => c.id === x)
}

/** El color con el que se pinta una sesión: el suyo si es uno de los 6; si no (sin elegir, null, uno desconocido), azul. */
export function colorDe(color: string | null | undefined): IdColorCuenta {
  return esColorCuenta(color) ? color : COLOR_POR_DEFECTO
}

export function baseDe(id: IdColorCuenta): string {
  return COLORES_CUENTA.find((c) => c.id === id)?.base ?? COLORES_CUENTA[0].base
}

/** Pone el color en la página: `data-tema` en `<html>`, salvo el azul (sin atributo = la página de siempre, 0 píxeles). */
export function aplicarColor(color: string | null | undefined) {
  const c = colorDe(color)
  if (c === COLOR_POR_DEFECTO) delete document.documentElement.dataset.tema
  else document.documentElement.dataset.tema = c
}
