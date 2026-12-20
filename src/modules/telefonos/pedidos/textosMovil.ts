import type { FalloImei } from './estado'

// Los textos del IMEI en el móvil (Pedidos), que no tiene celdas. Aparte de los componentes para que la recarga en caliente funcione.

/** Lo que dice el escritorio tras un fallo al guardar («Vuelve a abrir su celda.», en `useCampoImei`) y lo que dice el móvil, que no
 *  tiene celdas. Los textos compartidos no se tocan: el móvil cambia solo el final al enseñarlos. */
const FINAL_CELDA = ' Vuelve a abrir su celda.'
const FINAL_MOVIL = ' Vuelve a pulsar Guardar en su detalle.'

/** El aviso del IMEI («Pedido W-1: …», «No se guardó el IMEI del pedido …») con el final del móvil. */
export const avisoImeiMovil = (aviso: string): string => (aviso.endsWith(FINAL_CELDA) ? aviso.slice(0, -FINAL_CELDA.length) + FINAL_MOVIL : aviso)

/** El texto en rojo bajo el campo cuando falló un guardado. El del escritorio (`textosRojo`) dice «pulsa para reintentar» (la celda);
 *  en el móvil se reintenta con «Guardar» (misma clave: lo hace `useCampoImei`). El del IMEI duplicado es el del servidor, igual. */
export function textoFalloMovil(fallo?: FalloImei): string | null {
  if (!fallo) return null
  if (fallo.duplicado) return fallo.mensaje
  return fallo.imei ? `No se guardó …${fallo.imei.slice(-4)}. Vuelve a pulsar Guardar.` : 'No se quitó el IMEI. Vuelve a pulsar Guardar.'
}
