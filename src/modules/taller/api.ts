import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type Cliente, type ContadoresPendientes, type ReparacionResumen, type ResultadoEntregaGlass, type Tecnico, type TrabajoCerrado } from '@/shared/api/client'
import { CLAVE_FICHA_MOVIL, CLAVE_POR_PASAR_NSYS, CLAVE_RASTRO_MOVIL, CLAVE_STOCK_TELEFONOS } from '@/shared/api/nsys'
import { useIntervaloRefrescoTaller } from '@/shared/api/refresco'
import { useSession } from '@/shared/session/SessionProvider'
import { tiene } from '@/shared/session/roles'
import type { PantallaRota } from './lib/pantallaRota'

export type TipoLista = 'REPARACION' | 'GLASS' | 'PULIDO'

export const claveHistorial = (tipo: TipoLista) => ['historial', tipo] as const
/** Prefijo, no la clave real: useAsignaciones le añade el sufijo `tecnico ?? 'propio'`. invalidateQueries
 *  matchea por prefijo (sirve para invalidar), pero getQueryData/setQueryData (match exacto) no encontrarían
 *  nada con esta clave sola. */
export const claveAsignaciones = (tipo: TipoLista) => ['asignaciones', tipo] as const
/** Prefijo, no la clave real: useContadoresPendientes le añade el sufijo `tecnico ?? 'propio'`. invalidateQueries
 *  matchea por prefijo (sirve para invalidar), pero getQueryData/setQueryData (match exacto) no encontrarían
 *  nada con esta clave sola. */
export const CLAVE_CONTADORES = ['pendientes', 'contadores'] as const
export const CLAVE_TECNICOS = ['tecnicos'] as const
// CLAVE_TECNICOS_ACTIVOS extiende CLAVE_TECNICOS (['tecnicos', 'activos']): invalidar CLAVE_TECNICOS también
// invalida CLAVE_TECNICOS_ACTIVOS, por el mismo matcheo por prefijo de invalidateQueries.
export const CLAVE_TECNICOS_ACTIVOS = ['tecnicos', 'activos'] as const
export const CLAVE_CLIENTES_ACTIVOS = ['clientes', 'activos'] as const

async function pedirHistorial(tipo: TipoLista): Promise<ReparacionResumen[]> {
  switch (tipo) {
    case 'REPARACION': return (await api.GET('/api/reparaciones/historial')).data ?? []
    case 'GLASS': return (await api.GET('/api/glass/historial')).data ?? []
    case 'PULIDO': return (await api.GET('/api/pulidos/historial')).data ?? []
  }
}

async function pedirAsignaciones(tipo: TipoLista, tecnico: number | undefined): Promise<ReparacionResumen[]> {
  const params = { query: { tecnico } }
  switch (tipo) {
    case 'REPARACION': return (await api.GET('/api/reparaciones/asignaciones', { params })).data ?? []
    case 'GLASS': return (await api.GET('/api/glass/asignaciones', { params })).data ?? []
    case 'PULIDO': return (await api.GET('/api/pulidos/asignaciones', { params })).data ?? []
  }
}

/** El supertécnico pide sus propios pendientes con ?tecnico=; al técnico el servidor ya se lo fuerza (FiltroTecnico). */
function useTecnicoPropio(): number | undefined {
  const { sesion } = useSession()
  return tiene(sesion, 'LOGISTICA') && sesion?.idTec != null ? sesion.idTec : undefined
}

/** Historial (R/G/P). El ADMIN no sondea, como en el JavaFX. */
export function useHistorial(tipo: TipoLista) {
  const { sesion } = useSession()
  const intervalo = useIntervaloRefrescoTaller(!tiene(sesion, 'ADMIN'))
  return useQuery({ queryKey: claveHistorial(tipo), queryFn: () => pedirHistorial(tipo), refetchInterval: intervalo })
}

/** Pendientes (A/AG/AP) del técnico de la sesión. */
export function useAsignaciones(tipo: TipoLista) {
  const tecnico = useTecnicoPropio()
  const intervalo = useIntervaloRefrescoTaller()
  return useQuery({ queryKey: [...claveAsignaciones(tipo), tecnico ?? 'propio'], queryFn: () => pedirAsignaciones(tipo, tecnico), refetchInterval: intervalo })
}

export function useContadoresPendientes() {
  const tecnico = useTecnicoPropio()
  const intervalo = useIntervaloRefrescoTaller()
  return useQuery({
    queryKey: [...CLAVE_CONTADORES, tecnico ?? 'propio'],
    queryFn: async (): Promise<ContadoresPendientes> =>
      (await api.GET('/api/reparaciones/pendientes/contadores', { params: { query: { tecnico } } })).data ?? { reparaciones: 0, glass: 0, pulidos: 0 },
    refetchInterval: intervalo,
    // Sondeo del badge del lateral (y de los toggles de Pendientes, misma clave): su carga no tapa la vista con el overlay.
    meta: { sinCapa: true },
  })
}

export function useTecnicos(soloActivos = false) {
  return useQuery({
    queryKey: soloActivos ? CLAVE_TECNICOS_ACTIVOS : CLAVE_TECNICOS,
    queryFn: async (): Promise<Tecnico[]> => (soloActivos ? (await api.GET('/api/tecnicos/activos')).data : (await api.GET('/api/tecnicos')).data) ?? [],
  })
}

export function useClientesActivos(habilitado = true) {
  return useQuery({ queryKey: CLAVE_CLIENTES_ACTIVOS, enabled: habilitado, queryFn: async (): Promise<Cliente[]> => (await api.GET('/api/clientes/activos')).data ?? [] })
}

export async function referenciadora(idRep: string): Promise<string | null> {
  const { data } = await api.GET('/api/reparaciones/{idRep}/referenciadora', { params: { path: { idRep } } })
  return data?.value ?? null
}

/** Recarga las consultas afectadas; la promesa se cumple cuando han vuelto a cargar. */
function useInvalidar(...claves: readonly (readonly unknown[])[]) {
  const qc = useQueryClient()
  return () => Promise.all(claves.map((queryKey) => qc.invalidateQueries({ queryKey })))
}

/** Para `onSettled`: lanza la recarga y no la devuelve. TanStack espera la promesa que devuelve onSettled antes de llamar a
 *  los callbacks de cada `mutate` (el onError de la vista), así que "No se pudo guardar…" o el aviso del 409 saldrían
 *  después de recargar hasta tres historiales completos. Solo useCompletarPulidos espera la recarga, a propósito. */
function useRecargarSinEsperar(...claves: readonly (readonly unknown[])[]) {
  const recargar = useInvalidar(...claves)
  return () => {
    void recargar()
  }
}

const PENDIENTES_REP = [claveAsignaciones('REPARACION'), CLAVE_CONTADORES] as const
const PENDIENTES_AMBAS = [claveAsignaciones('REPARACION'), claveAsignaciones('GLASS'), CLAVE_CONTADORES] as const
const PENDIENTES_PUL = [claveAsignaciones('PULIDO'), CLAVE_CONTADORES] as const
const HISTORIALES = [claveHistorial('REPARACION'), claveHistorial('GLASS'), claveHistorial('PULIDO')] as const

export function usePorCerrar() {
  const recargar = useRecargarSinEsperar(...PENDIENTES_REP)
  return useMutation({
    mutationFn: ({ idRep, porCerrar }: { idRep: string; porCerrar: boolean }) =>
      api.PATCH('/api/reparaciones/asignaciones/{idRep}/por-cerrar', { params: { path: { idRep } }, body: { porCerrar } }),
    onSettled: recargar,
  })
}
/** Entregar/deshacer la entrega y marcar/deshacer la llegada devuelven qué pasó con el «Abrir» automático (spec 2026-10-13
 *  §4.1); null contra un servidor que aún responde 204. Recargan también el Historial de reparaciones, donde aparece o
 *  desaparece el «Abrir». */
const PENDIENTES_E_HISTORIAL_REP = [...PENDIENTES_AMBAS, claveHistorial('REPARACION')] as const

export function useEntregaGlass() {
  const recargar = useRecargarSinEsperar(...PENDIENTES_E_HISTORIAL_REP)
  return useMutation({
    mutationFn: async ({ idRep, entregado }: { idRep: string; entregado: boolean }): Promise<ResultadoEntregaGlass | null> =>
      (await api.PATCH('/api/reparaciones/asignaciones/{idRep}/entrega-glass', { params: { path: { idRep } }, body: { entregado } })).data ?? null,
    onSettled: recargar,
  })
}
export function useMarcarLlegada() {
  const recargar = useRecargarSinEsperar(...PENDIENTES_E_HISTORIAL_REP)
  return useMutation({
    mutationFn: async (idRep: string): Promise<ResultadoEntregaGlass | null> =>
      (await api.PATCH('/api/reparaciones/asignaciones/{idRep}/llegada', { params: { path: { idRep } } })).data ?? null,
    onSettled: recargar,
  })
}
export function useDeshacerLlegada() {
  const recargar = useRecargarSinEsperar(...PENDIENTES_E_HISTORIAL_REP)
  return useMutation({
    mutationFn: async (idRep: string): Promise<ResultadoEntregaGlass | null> =>
      (await api.DELETE('/api/reparaciones/asignaciones/{idRep}/llegada', { params: { path: { idRep } } })).data ?? null,
    onSettled: recargar,
  })
}
/** «Pantalla rota» del IMEI desde una de sus asignaciones abiertas (spec 2026-12-23 §3): `tipo` null la quita. Recarga lo mismo
 *  que la entrega a glass y además la vista completa de Asignaciones: la marca viaja en todas las filas abiertas del IMEI. */
export function useMarcarPantallaRota() {
  // El prefijo ['asignaciones'] cubre las listas de Pendientes y la vista completa de Asignaciones (['asignaciones','todas']).
  const recargar = useRecargarSinEsperar(['asignaciones'], CLAVE_CONTADORES, claveHistorial('REPARACION'))
  return useMutation({
    mutationFn: ({ idRep, tipo }: { idRep: string; tipo: PantallaRota | null }) =>
      api.PUT('/api/reparaciones/asignaciones/{idRep}/pantalla-rota', { params: { path: { idRep } }, body: { tipo } }),
    onSettled: recargar,
  })
}
export function useBorrarAsignacion() {
  const recargar = useRecargarSinEsperar(...PENDIENTES_AMBAS)
  return useMutation({
    mutationFn: (idAsig: string) => api.DELETE('/api/reparaciones/asignaciones/{idAsig}', { params: { path: { idAsig } } }),
    onSettled: recargar,
  })
}
/** Recarga solo si el lote se guarda (calco de completarSeleccionados: `seleccionados.clear(); cargar();` dentro del
 *  try). Un fallo no recarga: la lista se queda como estaba, con la selección que la vista conserva para reintentar. */
export function useCompletarPulidos() {
  const recargar = useInvalidar(...PENDIENTES_PUL, claveHistorial('PULIDO'))
  return useMutation({
    mutationFn: (ids: string[]) => api.POST('/api/pulidos/asignaciones/completar-lote', { body: { ids } }),
    onSuccess: recargar,
  })
}
export function useBorrarAsignacionPulido() {
  const recargar = useRecargarSinEsperar(...PENDIENTES_PUL)
  return useMutation({
    mutationFn: (idAP: string) => api.DELETE('/api/pulidos/asignaciones/{idAP}', { params: { path: { idAP } } }),
    onSettled: recargar,
  })
}
export function useTrabajosCerrados(imei: string | null) {
  return useQuery({
    queryKey: ['trabajos-cerrados', imei],
    enabled: imei !== null,
    queryFn: async (): Promise<TrabajoCerrado[]> =>
      (await api.GET('/api/reparaciones/imei/{imei}/cerrados', { params: { path: { imei: imei ?? '' } } })).data ?? [],
  })
}
/** «Corregir cliente» (spec 0.9.8 añadido): el error lo muestra el modal (meta.silenciarError). */
export function useCorregirCliente() {
  const recargar = useRecargarSinEsperar(...HISTORIALES, ['trabajos-cerrados'])
  return useMutation({
    mutationFn: ({ imei, idReps, idCli }: { imei: string; idReps: string[]; idCli: number | null }) =>
      api.PATCH('/api/reparaciones/cliente', { body: { imei, idReps, idCli } }),
    meta: { silenciarError: true },
    onSettled: recargar,
  })
}
/** Borrar una R… cambia el color y el grado del móvil (0.9.21): recarga también su ficha, rastro, stock y «Por pasar a NSYS». */
export function useBorrarReparacion() {
  const recargar = useRecargarSinEsperar(...HISTORIALES, CLAVE_FICHA_MOVIL, CLAVE_RASTRO_MOVIL, CLAVE_STOCK_TELEFONOS, CLAVE_POR_PASAR_NSYS)
  return useMutation({
    mutationFn: ({ idRep, motivo }: { idRep: string; motivo: string }) =>
      api.DELETE('/api/reparaciones/{idRep}', { params: { path: { idRep } }, body: { motivo } }),
    onSettled: recargar,
  })
}
export function useBorrarPulido() {
  const recargar = useRecargarSinEsperar(claveHistorial('PULIDO'))
  return useMutation({
    mutationFn: ({ idP, motivo }: { idP: string; motivo: string }) =>
      api.DELETE('/api/pulidos/historial/{idP}', { params: { path: { idP } }, body: { motivo } }),
    onSettled: recargar,
  })
}
/** La vista muestra "No se pudo guardar: <mensaje>" (calco del JavaFX), de ahí meta.silenciarError. `clave` va en la
 *  cabecera Idempotency-Key (la da quien abre el diálogo con crearClavesIdempotencia). */
export function useAnadirIncidencia() {
  const recargar = useRecargarSinEsperar(...HISTORIALES, ...PENDIENTES_AMBAS)
  return useMutation({
    mutationFn: ({ idRep, comentario, imei, idTec, clave }: { idRep: string; comentario: string; imei: string; idTec: number; clave: string }) =>
      api.POST('/api/reparaciones/{idRep}/incidencia', { params: { path: { idRep }, header: { 'Idempotency-Key': clave } }, body: { comentario, imei, idTec } }),
    meta: { silenciarError: true },
    onSettled: recargar,
  })
}
/** Desmarca la incidencia de `idRep` (la R…/G… del historial) y borra solo las asignaciones abiertas enlazadas a ella; las demás
 *  del IMEI no se tocan. La usan el Historial, la ficha del IMEI y la papelera de Pendientes: por eso recarga HISTORIALES (su
 *  esIncidencia cambia) y las dos listas de pendientes. */
export function useCancelarIncidencia() {
  const recargar = useRecargarSinEsperar(...HISTORIALES, ...PENDIENTES_AMBAS)
  return useMutation({
    mutationFn: (idRep: string) => api.DELETE('/api/reparacion-componentes/{idRep}/incidencia', { params: { path: { idRep } } }),
    onSettled: recargar,
  })
}
/** Observación y cliente del teléfono llevan bloqueo optimista: su 409 lo traduce la vista (meta.silenciarError).
 *  `updatedAt` es el `telefonoUpdatedAt` de la fila (no nullable en el contrato: el servidor exige la fila Telefono). */
export function useEditarObservacionTelefono() {
  const recargar = useRecargarSinEsperar(...HISTORIALES)
  return useMutation({
    mutationFn: ({ imei, observacion, updatedAt }: { imei: string; observacion: string; updatedAt: string }) =>
      api.PATCH('/api/telefonos/{imei}/observacion', { params: { path: { imei } }, body: { observacion, updatedAt } }),
    meta: { silenciarError: true },
    onSettled: recargar,
  })
}
export function useEditarClienteTelefono() {
  const recargar = useRecargarSinEsperar(...HISTORIALES)
  return useMutation({
    mutationFn: ({ imei, idCli, updatedAt }: { imei: string; idCli: number | null; updatedAt: string }) =>
      api.PATCH('/api/telefonos/{imei}/cliente', { params: { path: { imei } }, body: { idCli, updatedAt } }),
    meta: { silenciarError: true },
    onSettled: recargar,
  })
}
export function useEditarModeloTelefono() {
  const recargar = useRecargarSinEsperar(...HISTORIALES)
  return useMutation({
    mutationFn: ({ imei, modelo }: { imei: string; modelo: string }) =>
      api.POST('/api/telefonos', { body: { imei, modelo, idCli: null, clienteExplicito: null } }),
    onSettled: recargar,
  })
}
