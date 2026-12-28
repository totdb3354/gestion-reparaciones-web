import type { ReparacionResumen } from '@/shared/api/client'

/** Etiqueta «Pantalla rota» del IMEI (spec 2026-12-23): vive en el IMEI y la llevan todas sus asignaciones abiertas. */
export type PantallaRota = NonNullable<ReparacionResumen['pantallaRota']>

/** Texto corto de la etiqueta (Imad 23/12: cabe en la columna Estado de 100 px). «Taller» = rota al abrir. */
export const TEXTO_PANTALLA_ROTA: Record<PantallaRota, string> = {
  GLASS: 'P.rota glass',
  ABRIR: 'P.rota taller',
}

/** Cómo se nombra cada marca en el aviso de «Deshacer» de Asignaciones («IMEI …: pantalla rota en glass»). */
export const AVISO_PANTALLA_ROTA: Record<PantallaRota, string> = {
  GLASS: 'en glass',
  ABRIR: 'al abrir',
}

/** Lila suave (Imad 23/12): ni el azul de la fila seleccionada (`bg-azul-medio`) ni rojo. Claro, se ve también sobre la
 *  fila seleccionada. */
export const CLASES_PANTALLA_ROTA = 'bg-fila-parcial-bg text-fila-parcial-brd'

export type ClaveOpcionPantalla = 'pantallaGlass' | 'pantallaAbrir' | 'quitarPantalla'
export type OpcionPantalla = { clave: ClaveOpcionPantalla; texto: string }

/** Las opciones de menú según la marca actual: las usan el menú del técnico de glass y el de logística. */
export function opcionesPantallaRota(marca: PantallaRota | null | undefined): OpcionPantalla[] {
  switch (marca) {
    case 'GLASS':
      return [{ clave: 'pantallaAbrir', texto: 'Cambiar a rota al abrir' }, { clave: 'quitarPantalla', texto: 'Quitar pantalla rota' }]
    case 'ABRIR':
      return [{ clave: 'pantallaGlass', texto: 'Cambiar a rota en glass' }, { clave: 'quitarPantalla', texto: 'Quitar pantalla rota' }]
    default:
      return [{ clave: 'pantallaGlass', texto: 'Pantalla rota en glass' }, { clave: 'pantallaAbrir', texto: 'Pantalla rota al abrir' }]
  }
}

/** Qué marca deja cada opción (null = quitarla). */
export function marcaDeOpcion(clave: ClaveOpcionPantalla): PantallaRota | null {
  return clave === 'pantallaGlass' ? 'GLASS' : clave === 'pantallaAbrir' ? 'ABRIR' : null
}

export const esClavePantalla = (clave: string): clave is ClaveOpcionPantalla =>
  clave === 'pantallaGlass' || clave === 'pantallaAbrir' || clave === 'quitarPantalla'
