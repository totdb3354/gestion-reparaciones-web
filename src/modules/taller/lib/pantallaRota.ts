import type { ReparacionResumen } from '@/shared/api/client'

/** Etiqueta «Pantalla rota» del IMEI (spec 2026-12-23): vive en el IMEI y la llevan todas sus asignaciones abiertas. */
export type PantallaRota = NonNullable<ReparacionResumen['pantallaRota']>

export const TEXTO_PANTALLA_ROTA: Record<PantallaRota, string> = {
  GLASS: 'Pantalla rota · en glass',
  ABRIR: 'Pantalla rota · al abrir',
}

/** Azul neutro aprobado el 21/12 (marcado del antiguo selector del formulario de glass); nunca rojo. */
export const CLASES_PANTALLA_ROTA = 'bg-azul-medio text-superficie'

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
