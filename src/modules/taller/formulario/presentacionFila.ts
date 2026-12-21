import { filaSinSku, type FilaEstado, type MarcaPieza, type PrevisionStock } from './estado'

export type EstadoFila = 'normal' | 'guardada' | 'editada' | 'yaReparado' | 'sinSku'

/** Fondo y borde inferior por estado (valor de data-estado). */
export const CLASES_ESTADO: Record<EstadoFila, string> = {
  normal: 'bg-fondo-input border-form-fila-brd',
  sinSku: 'bg-fondo-input border-form-fila-brd opacity-40',
  guardada: 'bg-form-guardada-bg border-fila-reparado-brd',
  editada: 'bg-fila-edicion-bg border-fila-edicion-brd',
  yaReparado: 'bg-fila-reparado-bg border-fila-reparado-brd',
}

/** El orden reconcilia con `botonDerecho` (estado.ts): una fila "ya reparada" se pinta así aunque su tipo no tenga SKU
 *  para el modelo elegido (opciones vacías) — la reparación es de OTRO modelo del mismo tipo, no de este. */
export function estadoDeFila(fila: FilaEstado): EstadoFila {
  if (fila.rol === 'yaReparado') return 'yaReparado'
  if (fila.guardada !== null) return 'guardada'
  if (filaSinSku(fila)) return 'sinSku'
  if (fila.rol === 'editada') return 'editada'
  return 'normal'
}

/** Previsión de stock ("5 → 4"): de la fila editada y, desde la 0.9.19, de una Nueva sin guardar. Rojo si baja, verde si
 *  sube, gris si queda igual. */
export const COLOR_TENDENCIA: Record<PrevisionStock['tendencia'], string> = { baja: 'text-rojo-cancelar', sube: 'text-verde-ok', igual: 'text-azul-gris' }

export const CLASES_MARCA: Record<MarcaPieza['tipo'], string> = {
  nueva: 'bg-tipo-reparacion-bg text-tipo-reparacion-text',
  reutilizada: 'bg-recibido-bg text-recibido-text',
  solicitada: 'bg-form-agotado-bg text-form-agotado-text',
}
export const TEXTO_MARCA: Record<MarcaPieza['tipo'], string> = { nueva: '+ Nueva', reutilizada: '↺ Reutilizada', solicitada: 'Solicitada' }
