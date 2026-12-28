import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type CambioSalidas, type CargaTecnicosRespuesta, type ReparacionResumen, type VistaSalidas } from '@/shared/api/client'
import { INTERVALO_CARGA_MS, useIntervaloRefrescoTaller } from '@/shared/api/refresco'
import { CLAVE_CARGA_TECNICOS } from '@/shared/api/cargaTecnicos'
import { useRecargaPorAviso } from '@/shared/lib/useRecargaPorAviso'
import { CLAVE_TECNICOS } from '../api'
import { ordenarPendientes } from '../lib/filtros'
import { tipoDe } from './filtros'
import type { TipoCambiable } from './cambioTipo'
import type { CambioGlass } from './tecnicosGlass'

export const CLAVE_ASIGNACIONES_TODAS = ['asignaciones', 'todas'] as const

/** Las tres categorías, SIN ?tecnico=: la vista del supertécnico es la lista completa. Toda llamada que llega
 *  aquí es una respuesta real del servidor, así que de paso vacía `filasOptimistas`: lo que hubiera pintado por
 *  optimismo queda superado, confirmado o corregido por esta carga (ver el comentario de `filasOptimistas`). */
async function pedirTodas(): Promise<ReparacionResumen[]> {
  const [rep, glass, pul] = await Promise.all([
    api.GET('/api/reparaciones/asignaciones'),
    api.GET('/api/glass/asignaciones'),
    api.GET('/api/pulidos/asignaciones'),
  ])
  filasOptimistas.clear()
  return ordenarPendientes([...(rep.data ?? []), ...(glass.data ?? []), ...(pul.data ?? [])])
}

/**
 * Lista unificada de las tres categorías, ya en orden de prioridad (urgentes → con cliente → resto).
 * `activo = false` congela el sondeo mientras hay un menú, un desplegable o un diálogo abiertos (spec 3a,
 * D4): si no, la recarga mueve la fila bajo el cursor y la acción se pierde.
 *
 * `refetchOnWindowFocus` va atado al MISMO interruptor que el intervalo, y no basta con apagar el intervalo: el
 * QueryClient de la app trae `refetchOnWindowFocus: true` y `staleTime: 0` por defecto (política global, no se
 * toca), así que un alt-tab de ida y vuelta con un editor, la confirmación de borrado o una ventana abiertos
 * recargaría y reordenaría la tabla de fondo — justo el daño que D4 evita. Al cerrar lo que hubiera, el foco
 * vuelve a recargar como en el resto de la app.
 *
 * Avisos en directo (spec §4.3): un aviso del canal recarga la tabla por `useRecargaPorAviso`, que con algo abierto (D4) espera
 * a que se cierre.
 */
export function useAsignacionesTodas({ activo = true }: { activo?: boolean } = {}) {
  const intervalo = useIntervaloRefrescoTaller(activo)
  const consulta = useQuery({
    queryKey: CLAVE_ASIGNACIONES_TODAS,
    queryFn: pedirTodas,
    refetchInterval: intervalo,
    refetchOnWindowFocus: activo,
  })
  useRecargaPorAviso(() => void consulta.refetch({ cancelRefetch: false }), activo)
  return consulta
}

/**
 * Total del badge del lateral (BadgeAsignaciones): la MISMA consulta que la vista (clave y queryFn), leída con `select`
 * como número de filas. No hay contador en el servidor para esto y el JavaFX tampoco lo pide aparte: cuenta la tabla
 * unificada ya cargada. Compartir la clave evita duplicar peticiones con la vista abierta.
 *
 * `sondea`: fuera de Asignaciones el badge mantiene fresco el total con el intervalo general (el Poller del JavaFX
 * recarga la tabla de asignaciones aunque su panel no esté visible) y con el foco. Dentro, `sondea = false`: este
 * observador no pone intervalo ni recarga al volver el foco, porque TanStack atiende a cualquier observador de la
 * clave y rompería el congelado D4 de la vista (menú, desplegable o diálogo abiertos).
 *
 * Avisos en directo: fuera de Asignaciones el total se pone al día con cada aviso; dentro manda la vista (no se guarda nada).
 */
export function useTotalAsignaciones({ sondea }: { sondea: boolean }) {
  const intervalo = useIntervaloRefrescoTaller(sondea)
  const consulta = useQuery({
    queryKey: CLAVE_ASIGNACIONES_TODAS,
    queryFn: pedirTodas,
    select: (filas) => filas.length,
    refetchInterval: intervalo,
    refetchOnWindowFocus: sondea,
    // Sondeo del badge del lateral: su carga no enciende el overlay. Con la vista montada manda la `meta` de su observador
    // (sin `sinCapa`; TanStack aplica las opciones del último observador que las fija y la vista se monta después del
    // lateral), así que la carga inicial de Asignaciones sí lleva overlay.
    meta: { sinCapa: true },
  })
  useRecargaPorAviso(() => void consulta.refetch({ cancelRefetch: false }), sondea, { diferir: false })
  return consulta
}

/** Carga de técnicos: la piden el panel flotante (abierto o minimizado) y el modal «Asignar trabajos». Habilitada, se
 *  refresca cada 30 s (5 s con el banner de conexión; spec 0.9.20 §2) y al volver a la pestaña; sin habilitar, no pide nada.
 *  Lo que escribe el propio usuario la recarga al momento: lo hace la regla general del QueryClient.
 *
 *  `silenciarError`: el aviso lo pone el panel con su propio literal, en el hueco de la lista; sin esto, la política global
 *  del QueryClient apilaría además su diálogo. `sinCapa`: ni el sondeo ni la primera carga (al entrar con el panel recordado
 *  abierto) encienden la capa de carga, que bloquearía la pantalla por un panel de fondo. */
export function useCargaTecnicos(habilitada: boolean) {
  const intervalo = useIntervaloRefrescoTaller(habilitada, INTERVALO_CARGA_MS)
  return useQuery({
    queryKey: CLAVE_CARGA_TECNICOS,
    queryFn: async (): Promise<CargaTecnicosRespuesta> =>
      (await api.GET('/api/reparaciones/carga-tecnicos')).data ?? { pedidos: [], total: [] },
    enabled: habilitada,
    refetchInterval: intervalo,
    meta: { silenciarError: true, sinCapa: true },
  })
}

/** Para `onSettled`: lanza la recarga de la lista y no la espera. TanStack aguarda la promesa que devuelve onSettled antes
 *  de llamar a los callbacks de cada `mutate`, así que esperarla retrasaría el aviso del 409 hasta después de recargar las
 *  tres listas (mismo motivo que useRecargarSinEsperar en taller/api.ts). La carga de técnicos no va aquí: la recarga la
 *  regla general del QueryClient tras cualquier escritura (0.9.20), y pedirla también aquí la duplicaría. */
function useRecargar() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: CLAVE_ASIGNACIONES_TODAS })
  }
}

/**
 * Reasignar el técnico y editar el comentario son el MISMO endpoint, y el pulido tiene el suyo propio con otro
 * nombre para el comentario. Por eso las dos mutaciones pasan por aquí: la que cambia el técnico manda el
 * comentario actual sin tocarlo, y la que cambia el comentario manda el técnico actual (calco de
 * PendientesSuperTecnicoController, reasignar y guardar comentario).
 *
 * `updatedAt` es el bloqueo optimista de la fila (no el del teléfono, que es `telefonoUpdatedAt`): un 409
 * significa que otro usuario la cambió mientras tanto. UPDATED_AT es NOT NULL en Reparacion, así que el
 * `| null` del contrato no se da en una fila real; si llegara, el servidor responde y la vista avisa, que es
 * mejor que inventar una fecha que pisaría el cambio ajeno.
 */
function guardarAsignacion(fila: ReparacionResumen, idTec: number, comentario: string) {
  const updatedAt = fila.updatedAt ?? ''
  if (tipoDe(fila.idRep) === 'PULIDO') {
    return api.PATCH('/api/pulidos/asignaciones/{idAP}', {
      params: { path: { idAP: fila.idRep } },
      body: { idTec, comentario, updatedAt },
    })
  }
  return api.PATCH('/api/reparaciones/asignaciones/{idRep}', {
    params: { path: { idRep: fila.idRep } },
    body: { idTec, comentarioAsignacion: comentario, updatedAt },
  })
}

/**
 * Filas con una reasignación pintada en la caché por optimismo pero aún SIN confirmar por una respuesta real del
 * servidor. Vive fuera de la caché de TanStack a propósito: la guarda del deshacer (`CeldaTecnicoConectada`,
 * `filaParaDeshacer`) necesita distinguir "el servidor ya dijo que sí" de "lo hemos pintado nosotros mismos, puede
 * que la escritura ni siquiera haya salido todavía", y la caché de la lista, una vez pintada, ya no lleva esa
 * distinción encima. Se vacía entera en cuanto aterriza una respuesta real de `pedirTodas` (éxito o no, da igual
 * qué mutación la disparó): una carga real de la lista es, por definición, la verdad del servidor para cada fila
 * que trae, así que cualquier optimismo pendiente queda superado, confirmado o corregido por ella.
 */
const filasOptimistas = new Map<string, number>()

/** `true` si esta fila tiene una reasignación pintada por optimismo que ninguna respuesta real ha confirmado
 *  todavía. Exportada solo para que la guarda del deshacer la consulte; nadie más debería necesitarla. */
export function tieneReasignacionOptimistaSinConfirmar(idRep: string): boolean {
  return filasOptimistas.has(idRep)
}

/** Reasignar a otro técnico. El comentario viaja tal cual está en la fila ('' si no hay, como el JavaFX).
 *
 * Pintado optimista (paridad con el ComboBox del JavaFX, D2, "reasigna al instante"): el combo de la celda va
 * controlado por `fila.idTec`, así que sin esto el usuario vería la celda volver al técnico anterior hasta que
 * aterrizase la recarga de `onSettled`. `onMutate` pinta el `idTec` nuevo en la caché de la lista y lo marca en
 * `filasOptimistas`; `onError` deshace las dos cosas. `onSettled` (la recarga) sigue siendo la fuente de verdad:
 * no se toca, y es ella —vía `pedirTodas`— la que vacía `filasOptimistas` al traer una respuesta real. */
export function useReasignar() {
  const recargar = useRecargar()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ fila, idTec }: { fila: ReparacionResumen; idTec: number }) =>
      guardarAsignacion(fila, idTec, fila.comentarioAsignacion ?? ''),
    onMutate: async ({ fila, idTec }) => {
      await qc.cancelQueries({ queryKey: CLAVE_ASIGNACIONES_TODAS })
      const previa = qc.getQueryData<ReparacionResumen[]>(CLAVE_ASIGNACIONES_TODAS)
      // `updatedAt`: el pintado no es un refresco del servidor; sin esto la etiqueta del pie diría «Actualizado <ahora>».
      qc.setQueryData<ReparacionResumen[]>(CLAVE_ASIGNACIONES_TODAS, (actuales) =>
        actuales?.map((f) => (f.idRep === fila.idRep ? { ...f, idTec } : f)),
      { updatedAt: qc.getQueryState(CLAVE_ASIGNACIONES_TODAS)?.dataUpdatedAt })
      filasOptimistas.set(fila.idRep, idTec)
      return { previa, idRep: fila.idRep }
    },
    onError: (_error, _variables, contexto) => {
      if (contexto?.previa) qc.setQueryData(CLAVE_ASIGNACIONES_TODAS, contexto.previa, { updatedAt: qc.getQueryState(CLAVE_ASIGNACIONES_TODAS)?.dataUpdatedAt })
      if (contexto) filasOptimistas.delete(contexto.idRep)
    },
    onSettled: recargar,
  })
}

/** Editar el comentario de la asignación, sin cambiar de técnico. */
export function useEditarComentario() {
  const recargar = useRecargar()
  return useMutation({
    mutationFn: ({ fila, comentario }: { fila: ReparacionResumen; comentario: string }) =>
      guardarAsignacion(fila, fila.idTec, comentario),
    onSettled: recargar,
  })
}

/** Urgente y chasis solo existen en reparaciones (el pulido no los tiene, y chasis solo en las A…). */
export function useUrgente() {
  const recargar = useRecargar()
  return useMutation({
    mutationFn: ({ idRep, urgente }: { idRep: string; urgente: boolean }) =>
      api.PATCH('/api/reparaciones/asignaciones/{idRep}/urgente', { params: { path: { idRep } }, body: { urgente } }),
    onSettled: recargar,
  })
}

export function useChasis() {
  const recargar = useRecargar()
  return useMutation({
    mutationFn: ({ idRep, esChasis }: { idRep: string; esChasis: boolean }) =>
      api.PATCH('/api/reparaciones/asignaciones/{idRep}/chasis', { params: { path: { idRep } }, body: { esChasis } }),
    onSettled: recargar,
  })
}

/** 1.7.0: pasa una asignación abierta de reparación a glass o al revés. Devuelve el ID nuevo (el tipo va en el prefijo,
 *  así que cambia). Sin pintado optimista: con el ID cambiado, la fila "vieja" no tiene en qué convertirse; se espera la
 *  respuesta y se recarga. Los errores (409 con su motivo, 404) los cuenta el manejador global de mutaciones. */
export function useCambiarTipo() {
  const recargar = useRecargar()
  return useMutation({
    mutationFn: async ({ fila, tipo }: { fila: ReparacionResumen; tipo: TipoCambiable }): Promise<string> => {
      const { data } = await api.PATCH('/api/reparaciones/asignaciones/{idRep}/tipo', {
        params: { path: { idRep: fila.idRep } },
        body: { tipo, updatedAt: fila.updatedAt ?? '' },
      })
      return data?.idRep ?? ''
    },
    onSettled: recargar,
  })
}

/**
 * Borrar la asignación son tres endpoints distintos según la fila: el pulido tiene el suyo; una incidencia se
 * cancela por el trabajo del que viene (`idRepAnterior`), que deja de ser incidencia activa también en el historial
 * y pierde solo las asignaciones abiertas enlazadas a él (el JavaFX lo hacía por IMEI y borraba también las de otros
 * técnicos); y el resto, A… y AG…, van por el borrado de asignación de reparaciones. El servidor marca
 * `esIncidencia` cuando hay `idRepAnterior`; si faltara, se borra solo esa asignación por su id. La vista no pide
 * motivo, así que ninguna manda cuerpo.
 */
function borrarSegunTipo(fila: ReparacionResumen) {
  if (tipoDe(fila.idRep) === 'PULIDO') {
    return api.DELETE('/api/pulidos/asignaciones/{idAP}', { params: { path: { idAP: fila.idRep } } })
  }
  if (fila.esIncidencia && fila.idRepAnterior) {
    return api.DELETE('/api/reparacion-componentes/{idRep}/incidencia', { params: { path: { idRep: fila.idRepAnterior } } })
  }
  return api.DELETE('/api/reparaciones/asignaciones/{idAsig}', { params: { path: { idAsig: fila.idRep } } })
}

export function useBorrarAsignacion() {
  const recargar = useRecargar()
  return useMutation({
    mutationFn: ({ fila }: { fila: ReparacionResumen }) => borrarSegunTipo(fila),
    onSettled: recargar,
  })
}

/**
 * Marcar o desmarcar a un técnico como "de glass" (a quién se le asigna la glass automáticamente). Una llamada
 * por técnico: el contrato no tiene un endpoint que acepte la lista entera, y el JavaFX también va de uno en uno.
 *
 * El cuerpo se llama `habilitado`, NO `esGlass`: `esGlass` es el campo del técnico que se lee y `habilitado` el
 * que se escribe (TecnicoGlassRequest del contrato). Son nombres distintos para el mismo dato, y confundirlos
 * manda un cuerpo que el servidor ignora en silencio.
 *
 * `silenciarError`: el diálogo pinta el fallo en su propio hueco y NO se cierra, para que el usuario reintente;
 * sin esto la política global del QueryClient apilaría además su diálogo encima y se verían dos avisos del mismo
 * fallo (mismo motivo que en `useCargaTecnicos`). El corte de conexión sí lo sigue avisando la política global.
 *
 * Recarga la lista de técnicos porque es la fuente de verdad de los checks: tras un fallo parcial (unas
 * peticiones bien y otras mal) es lo único que distingue lo que de verdad quedó guardado de lo que no.
 *
 * `onSettled` DEVUELVE la promesa de `invalidateQueries` (no `void`): TanStack no resuelve `mutateAsync` hasta
 * que la promesa de `onSettled` se cumple, así que devolverla es lo que hace que el refetch haya aterrizado
 * ANTES de que quien llamó a `mutateAsync` siga adelante. A diferencia de `useRecargar` (taller/asignaciones,
 * las mutaciones de la tabla), aquí sí interesa esperar: `TecnicosGlassDialog.aceptar` necesita que la caché de
 * `useTecnicos` esté ya al día en el momento en que descarta `marcados` tras un fallo parcial, o repintaría un
 * instante desde la caché vieja.
 */
export function useMarcarTecnicoGlass() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ idTec, habilitado }: CambioGlass) =>
      api.PATCH('/api/tecnicos/{idTec}/glass', { params: { path: { idTec } }, body: { habilitado } }),
    meta: { silenciarError: true },
    // CLAVE_TECNICOS es prefijo de CLAVE_TECNICOS_ACTIVOS, así que invalidar aquí recarga las dos listas.
    onSettled: () => qc.invalidateQueries({ queryKey: CLAVE_TECNICOS }),
  })
}

/** «Sale hoy a las…» (spec 2026-12-28-salida-del-dia §5): lo que pinta la ventana del reloj. ADMIN y RENDIMIENTO. */
export const claveSalidas = (idTec: number) => ['salidas', idTec] as const

export function useSalidas(idTec: number) {
  return useQuery({
    queryKey: claveSalidas(idTec),
    queryFn: async (): Promise<VistaSalidas> =>
      (await api.GET('/api/tecnicos/{idTec}/salidas', { params: { path: { idTec } } })).data!,
    meta: { silenciarError: true },
  })
}

/** Marcar o quitar. Sin Idempotency-Key: repetirlo deja lo mismo. La respuesta es la vista nueva (con los saltados), que
 *  pasa a la caché de la ventana; antes se cancela la lectura que hubiera en vuelo, que la pisaría con lo de antes. La carga
 *  del panel la recarga la regla general del QueryClient tras cualquier escritura (0.9.20). */
export function useCambiarSalidas() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ idTec, cuerpo }: { idTec: number; cuerpo: CambioSalidas }): Promise<VistaSalidas> =>
      (await api.PUT('/api/tecnicos/{idTec}/salidas', { params: { path: { idTec } }, body: cuerpo })).data!,
    meta: { silenciarError: true },
    onMutate: async ({ idTec }) => {
      await qc.cancelQueries({ queryKey: claveSalidas(idTec) })
    },
    onSuccess: (vista, { idTec }) => {
      qc.setQueryData(claveSalidas(idTec), vista)
    },
    // Lo que se ve puede estar viejo (otra persona, otro horario) y la lectura en vuelo se canceló: se vuelve a pedir.
    onError: (_error, { idTec }) => {
      void qc.invalidateQueries({ queryKey: claveSalidas(idTec) })
    },
  })
}
