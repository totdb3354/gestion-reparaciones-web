import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { ConexionError, esErrorGestionadoGlobalmente, mensajeDeError, mensajeSinConexion } from './errors'
import { CLAVE_CARGA_TECNICOS } from './cargaTecnicos'
import { emitirError } from '@/shared/ui/alertas'

// Tipa `meta` de consultas y mutaciones: sin esto es `Record<string, unknown> | undefined` y `silenciarError` no está
// comprobado por tsc (un typo como `silenciarErrores` compilaría sin avisar). `sinCapa`: la carga inicial de la consulta no
// enciende el overlay de carga del shell (sondeos propios del shell: campana y badges del lateral; ver AppLayout).
declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: { silenciarError?: boolean; sinCapa?: boolean }
    /** `sinCapa`: la escritura no enciende el overlay, que corta el teclado (el IMEI de Pedidos: el lector sigue con la fila siguiente).
     *  `silenciarConexion`: tampoco abre el diálogo ante un corte de conexión (5xx, red, timeout); la vista lo avisa por su cuenta (ver Pedidos). */
    mutationMeta: { silenciarError?: boolean; silenciarConexion?: boolean; sinCapa?: boolean }
  }
}

/** Equivalente al catch de las llamadas del JavaFX: cualquier fallo que no gestione ya otro mecanismo
 *  (401 → redirección a login, 5xx/red → banner de conexión) abre el diálogo de error genérico. */
function avisar(error: unknown) {
  if (esErrorGestionadoGlobalmente(error)) return
  emitirError(mensajeDeError(error))
}

/** Calco de `enRefresco` del JavaFX: si el servidor se cae mientras el usuario hace algo (una acción o el
 *  primer intento de carga de una vista), además del banner se abre el diálogo con la causa; en los refrescos
 *  de fondo —con datos ya en pantalla o reintentando una carga que ya falló— se queda solo el banner. */
function avisarSinConexion(error: ConexionError) {
  emitirError(mensajeSinConexion(error))
}

/** Reintentos de una consulta antes de darla por fallida (spec aviso «Sin actualizar», decisión del 17/12): uno. */
export const REINTENTOS_CONSULTA = 1

/** `retry` de las consultas en producción: un paquete perdido no debe contar como fallo. Solo un corte (`ConexionError`:
 *  red, timeout de 15 s, 5xx) merece otro intento; un 4xx es la respuesta del servidor y repetir daría lo mismo. TanStack
 *  pasa los fallos que ya lleva (0 en el primero) y espera 1 s antes del reintento. Los reintentos van dentro del mismo
 *  fetch: el estado de error, `errorUpdateCount` y `QueryCache.onError` llegan una sola vez, al agotarlos. */
export function reintentarConsulta(fallos: number, error: unknown): boolean {
  return error instanceof ConexionError && fallos < REINTENTOS_CONSULTA
}

/** Único QueryClient de la app: producción y tests comparten configuración y política de errores para que
 *  los tests ejerciten lo que corre en producción. Los tests solo pueden tocar `retry` (`false` apaga también el
 *  reintento de las consultas). Sin opciones = producción: consultas con `reintentarConsulta`, mutaciones sin reintento
 *  (las escrituras las protege la Idempotency-Key y quien decide repetirlas es el usuario). */
export function crearQueryClient(opciones: { retry?: boolean } = {}): QueryClient {
  const qc: QueryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: opciones.retry ?? reintentarConsulta, refetchOnWindowFocus: true, staleTime: 0 },
      mutations: { retry: opciones.retry ?? false },
    },
    queryCache: new QueryCache({
      onError(error, query) {
        // `meta: { silenciarError: true }`: la consulta no avisa de NADA por esta vía. O bien el aviso lo pone la vista con su
        // propio literal (cargas del formulario), o bien es un sondeo de fondo (campana). Tampoco del corte de conexión: el
        // banner ya lo cuenta (lo enciende el cliente HTTP, no este callback).
        if (query.meta?.silenciarError === true) return
        // Diálogo solo en el PRIMER fallo de carga de una vista que nunca tuvo datos (calco de `enRefresco`):
        // sin datos previos = la carga inicial que ha pedido el usuario al navegar, y `errorUpdateCount === 1`
        // = es su primer fallo (TanStack despacha el estado de error antes de este callback, así que en el
        // primero ya vale 1). Los reintentos automáticos posteriores —refetch por foco de ventana, por
        // intervalo o manual— dejan solo el banner, para no repetir el modal mientras el servidor siga caído.
        // Contrato completo documentado en shared/api/refresco.ts.
        if (error instanceof ConexionError) {
          if (query.state.data === undefined && query.state.errorUpdateCount === 1) avisarSinConexion(error)
          return
        }
        avisar(error)
      },
    }),
    // A diferencia de las consultas, aquí `meta: { silenciarError: true }` NO silencia el corte de conexión (ver más
    // abajo: se avisa siempre). Solo dispensa del diálogo genérico en el resto de errores, dejando el aviso en manos
    // de la vista (p. ej. Clientes, que traduce el 409 a "modificado por otro usuario") sin diálogo doble.
    mutationCache: new MutationCache({
      onError(error, _variables, _context, mutation) {
        // `silenciarError` solo cubre los conflictos propios de la vista (409); una caída del servidor se
        // avisa siempre, porque la acción del usuario no se ha llegado a guardar.
        if (error instanceof ConexionError) {
          if (mutation.meta?.silenciarConexion !== true) avisarSinConexion(error)
          return
        }
        if (mutation.meta?.silenciarError === true) return
        avisar(error)
      },
      // 0.9.20 (panel de carga): TODA escritura de este navegador, bien o mal (un 409 es que algo cambió por debajo),
      // vuelve a pedir la carga de técnicos. Una sola regla en vez de una invalidación en cada botón: así el panel refleja
      // al momento lo que hace el usuario, en la pantalla que sea. Sin nadie mirando la carga (panel cerrado y sin «Asignar
      // trabajos» abierto), invalidar no hace ninguna petición. `void`: no retrasa el final de la mutación.
      onSettled() {
        void qc.invalidateQueries({ queryKey: CLAVE_CARGA_TECNICOS })
      },
    }),
  })
  return qc
}
