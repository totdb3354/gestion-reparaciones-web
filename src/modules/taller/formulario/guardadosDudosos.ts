import type { GuardarFilaRequest } from '@/shared/api/client'
import { ApiError, ConexionError, mensajeDeError, mensajeSinConexion, SesionDeOtraPestanaError } from '@/shared/api/errors'
import { cuerpoGuardarAccion, filaDeCuerpo, type AccionFormulario, type EstadoFormulario } from './estado'

/** Guardados por separado («✓ Guardar fila» y «✓ Guardar» de una acción) que fallaron sin saber si el servidor llegó a
 *  escribirlos. Fichero PURO: las decisiones; quien envía es useGuardado. */

/** Envío de un guardado por separado, tal cual salió: para salir de dudas se repiten ESTA clave y ESTE cuerpo, nunca los de
 *  ahora (con otra clave el servidor lo escribiría otra vez). */
export type EnvioFila = {
  operacion: string // la de clavesIdempotencia: 'fila:<prefijo>' | 'accion:<id>'
  destino: { tipo: 'fila'; prefijo: string } | { tipo: 'accion'; id: number }
  nombre: string // para los avisos
  idAsignacion: string
  cuerpo: GuardarFilaRequest
  clave: string
}

/** Texto del 409 del servidor cuando la primera petición con esa clave sigue en marcha. Contrato con el servidor
 *  (`RegistroIdempotencia.MSG_EN_CURSO`): si allí cambia, aquí se toma por un rechazo normal. */
const MSG_EN_CURSO = 'La operación ya se está procesando'

/** 'dudoso': puede haberse escrito (corte, tiempo agotado, 5xx, respuesta ilegible o la primera sigue en curso).
 *  'rechazado': el servidor lo intentó y no escribió nada (409 de negocio, 422…).
 *  'sinEjecutar': se paró antes de mirar la clave (sesión, permisos): no dice nada de un intento anterior. */
export type FalloEnvio = 'dudoso' | 'rechazado' | 'sinEjecutar'

export function clasificarFallo(e: unknown): FalloEnvio {
  if (e instanceof SesionDeOtraPestanaError) return 'sinEjecutar'
  if (!(e instanceof ApiError) || e instanceof ConexionError || e.status >= 500) return 'dudoso'
  if (e.status === 401 || e.status === 403) return 'sinEjecutar'
  return e.status === 409 && e.message.includes(MSG_EN_CURSO) ? 'dudoso' : 'rechazado'
}

/** La fila o la acción ya no es la que se envió: otros datos, quitada o pasada a solicitud de pieza. */
export function cambioTrasElFallo(e: EstadoFormulario, envio: EnvioFila): boolean {
  const { destino, cuerpo } = envio
  const enviada = JSON.stringify(cuerpo.filas[0])
  if (destino.tipo === 'accion') {
    const actual = cuerpoGuardarAccion(e, destino.id, cuerpo.idTec)
    return actual === null || JSON.stringify(actual.filas[0]) !== enviada
  }
  const fila = e.filas.find((f) => f.prefijo === destino.prefijo)
  // La solicitud local se mira aparte: puede conservar la misma cantidad que se envió.
  if (fila === undefined || fila.idCom === null || fila.agotado !== null) return true
  return JSON.stringify(filaDeCuerpo(fila)) !== enviada
}

/** Acción del reductor para un envío que ha salido bien. Si se cambió después del fallo, la fila vuelve a lo que de verdad
 *  quedó guardado: marcarla «✓ Guardada» con los datos nuevos sería mentira. */
export function accionEnvioGuardado(envio: EnvioFila, idRep: string, fecha: string, cambiada: boolean): AccionFormulario {
  const enviada = envio.cuerpo.filas[0]
  if (envio.destino.tipo === 'fila') {
    return { tipo: 'FILA_GUARDADA', prefijo: envio.destino.prefijo, idRep, fecha, ...(cambiada ? { enviada } : {}) }
  }
  return { tipo: 'ACCION_GUARDADA', id: envio.destino.id, idRep, fecha, ...(cambiada ? { texto: enviada.observacion ?? '' } : {}) }
}

/** Quien no tiene LOGISTICA no entra en el historial (1.21.0): se le manda a logística. */
export function textoCambiosNoGuardados(nombres: string[], conLogistica: boolean): string {
  const corregir = conLogistica ? 'Si hay que corregirlo, se hace desde el historial.' : 'Si hay que corregirlo, díselo a logística.'
  return `Ya consta guardado con los datos del primer intento: ${nombres.join(', ')}.\nLo que cambiaste después no se ha guardado. ${corregir}`
}

/** Aviso cuando el reenvío previo a «Terminar asignación» no sale bien. */
export function textoReenvioFallido(envio: EnvioFila, e: unknown): string {
  const causa = e instanceof ConexionError ? mensajeSinConexion(e) : mensajeDeError(e)
  return clasificarFallo(e) === 'rechazado'
    ? `No se ha terminado la asignación. No se pudo guardar ${envio.nombre}: ${causa}`
    : `No se ha terminado la asignación: no se sabe si se guardó ${envio.nombre} y no se ha podido comprobar (${causa}).\nEspera unos segundos y vuelve a terminar.`
}
