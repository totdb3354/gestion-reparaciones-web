import type { ReparacionResumen } from '@/shared/api/client'
import { tipoDe } from './filtros'

/** 1.7.0 (spec 2026-12-14-cambiar-tipo-asignacion): los dos tipos entre los que se cambia. El pulido no entra. */
export type TipoCambiable = 'REPARACION' | 'GLASS'

/** Para el texto del aviso: «A… pasada a glass: ahora es AG…». */
export const ETIQUETA_DESTINO: Record<TipoCambiable, string> = { REPARACION: 'reparación', GLASS: 'glass' }

/** Solo las asignaciones de reparación (A…) y de glass (AG…) tienen desplegable de tipo. */
export function puedeCambiarTipo(fila: ReparacionResumen): boolean {
  return tipoDe(fila.idRep) !== 'PULIDO'
}

/**
 * Por qué esta fila NO puede cambiar de tipo, con lo que ya trae; `null` si puede. Mismo orden y mismos textos que
 * CambioTipo.java del servidor, que lo vuelve a comprobar siempre con la fila bloqueada: esto solo avisa antes.
 * `esSolicitud` es el nº de solicitudes no rechazadas (COUNT del servidor); `glassAbierta`/`normalAbierta`, si el móvil
 * tiene abierta otra del tipo contrario.
 */
export function motivoNoCambiaTipo(fila: ReparacionResumen): string | null {
  const tipo = tipoDe(fila.idRep)
  if (fila.porCerrar) return 'Está «por cerrar»: el técnico ya lo dio por terminado.'
  if (fila.esSolicitud > 0) return 'Tiene una solicitud de pieza pendiente. Resuélvela o recházala antes.'
  if (tipo === 'GLASS' && fila.entregadoAt) return 'La glass ya está entregada.'
  if (tipo === 'REPARACION' && fila.glassAbierta) return 'Este móvil ya tiene una glass abierta.'
  if (tipo === 'GLASS' && fila.normalAbierta) return 'Este móvil ya tiene una reparación abierta.'
  if (fila.idRepAnterior) return `Viene de una incidencia de ${fila.idRepAnterior}: su tipo lo marca el trabajo original.`
  return null
}
