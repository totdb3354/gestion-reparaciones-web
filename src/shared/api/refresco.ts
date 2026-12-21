import { useCanalConectado } from './avisosEnDirecto'
import { intervaloRefresco, useConexion } from './conexion'

export const INTERVALO_CONECTADO_MS = 60_000
export const INTERVALO_DESCONECTADO_MS = 5_000
/** 0.9.20: el panel de carga de técnicos se refresca cada 30 s (con el banner, cada 5 s como todo). */
export const INTERVALO_CARGA_MS = 30_000

/**
 * Calco de Poller.java: las vistas que sondean recargan cada 60 s, y cada 5 s mientras el banner de conexión
 * está activo. `activo = false` para las vistas que no sondean (ADMIN en el taller, Clientes, Estadísticas).
 * Uso: `useQuery({ ..., refetchInterval: useIntervaloRefresco(sondea) })`.
 * `conectadoMs`: otro ritmo con conexión (el panel de carga, `INTERVALO_CARGA_MS`); sin conexión siempre es 5 s.
 *
 * CONTRATO DE ERRORES de las consultas (crearQueryClient, QueryCache.onError):
 * - Un fallo de conexión de una consulta solo cuenta tras UN reintento (`reintentarConsulta`, 1 s después; los 4xx no se
 *   reintentan). El reintento va dentro del mismo fetch: el estado de error, `errorUpdateCount`, el diálogo y la etiqueta
 *   en ámbar llegan una sola vez, al agotarlo. Cada intento tiene sus 15 s (`TIMEOUT_MS`): con dos timeouts, ≈31 s.
 *   El banner sí se enciende en el primer intento fallido (lo enciende el cliente HTTP) y se apaga si el reintento acierta.
 *   Sin red en el PC (evento `offline`) no hay ámbar; lo avisa el banner: TanStack pausa el reintento hasta que vuelva la
 *   red (`fetchStatus: 'paused'`, sin error). Con la pestaña oculta también se pausa. No se usa `networkMode: 'always'`.
 * - Un fallo de conexión (red, timeout, 5xx) abre el diálogo "Sin conexión con el servidor: <detalle>" SOLO en el
 *   primer fallo de una consulta que nunca tuvo datos (`query.state.data === undefined && errorUpdateCount === 1`):
 *   es la carga inicial que pidió el usuario al navegar. Los refetch por intervalo, por foco o por invalidación
 *   dejan solo el banner (`errorUpdateCount` sigue subiendo mientras el servidor esté caído, así que el diálogo
 *   no se repite; dentro de los 5 min de gcTime de una consulta fallida tampoco se repite al volver a la vista).
 * - Cualquier otro error (403, 404, 409, 422...) abre el diálogo con su mensaje; las mutaciones avisan siempre.
 * - Una recarga MANUAL (EtiquetaActualizado) con datos en pantalla solo enciende el banner por esta vía; por eso
 *   la etiqueta muestra ella misma el diálogo cuando su `refetch({ throwOnError: true })` falla por conexión.
 * - Además, la etiqueta de la lista (EtiquetaActualizado, `sinActualizar={isRefetchError}`) pasa a ámbar mientras su
 *   último refresco haya fallado, sea cual sea el error, y vuelve sola con el primer refresco bueno.
 */
export function useIntervaloRefresco(activo = true, conectadoMs = INTERVALO_CONECTADO_MS): number | false {
  const conectado = useConexion()
  if (!activo) return false
  return conectado ? conectadoMs : INTERVALO_DESCONECTADO_MS
}

/** Spec avisos en directo §4.4: con el canal de avisos conectado, las listas del taller solo sondean de respaldo. */
export const INTERVALO_RESPALDO_MS = 300_000

/** Como useIntervaloRefresco, para las consultas del TALLER: con el canal conectado, 5 min; sin canal, `conectadoMs` (60 s,
 *  o 30 s el panel de carga), como siempre; con el banner, 5 s. El resto de la app sigue con useIntervaloRefresco. */
export function useIntervaloRefrescoTaller(activo = true, conectadoMs = INTERVALO_CONECTADO_MS): number | false {
  const conectado = useConexion()
  const canal = useCanalConectado()
  if (!activo) return false
  if (!conectado) return INTERVALO_DESCONECTADO_MS
  return canal ? INTERVALO_RESPALDO_MS : conectadoMs
}

export { intervaloRefresco }
