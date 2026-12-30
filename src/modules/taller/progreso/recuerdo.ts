import type { Nivel } from './tramos'

/** Lo ya celebrado hoy, en el navegador (spec 2026-12-29-progreso-tecnicos §6.4). Una clave por usuario que se pisa al cambiar el día. */
const clave = (idUsu: number) => `fsgr.progreso.${idUsu}`

const esNivel = (n: unknown): n is Nivel => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 6

/** El nivel más alto celebrado ese día; 0 si no hay nada o no se puede leer. */
export function leerCelebrado(idUsu: number, fecha: string): Nivel {
  try {
    const guardado = JSON.parse(localStorage.getItem(clave(idUsu)) ?? 'null') as { fecha?: unknown; celebrado?: unknown } | null
    return guardado?.fecha === fecha && esNivel(guardado.celebrado) ? guardado.celebrado : 0
  } catch {
    return 0
  }
}

/** Solo sube. */
export function apuntarCelebrado(idUsu: number, fecha: string, nivel: Nivel): void {
  if (nivel <= leerCelebrado(idUsu, fecha)) return
  try {
    localStorage.setItem(clave(idUsu), JSON.stringify({ fecha, celebrado: nivel }))
  } catch {
    // sin almacenamiento: se puede volver a celebrar al recargar
  }
}
