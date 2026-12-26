import type { ReparacionResumen } from '@/shared/api/client'
import { SIN_CLIENTE, pasaCliente, pasaImeis, pasaTecnico, pasaTipo, type TipoPendiente } from '../lib/filtros'
import { imeisValidos } from '@/shared/lib/filtroImei'
import { TIPO_TRABAJO, tipoDe, type TipoTrabajo } from '@/shared/lib/tipoTrabajo'

// Re-exportado por comodidad de los consumidores (Tasks 6-9); la definición sigue viviendo en lib/filtros.
export { SIN_CLIENTE }

// Re-exportadas por comodidad de los consumidores (Task 6 importa tipoDe desde aquí); la definición
// sigue viviendo en shared/lib/tipoTrabajo (ya en producción en Historial y en el detalle de IMEIs).
export { tipoDe, type TipoTrabajo }

/** 'PANTALLA_ROTA' no es un estado más: se combina con Y con el resto (solo las filas con la etiqueta puesta). */
export type EstadoAsignacion = 'SOLICITUD' | 'INCIDENCIA' | 'ASIGNACION' | 'PANTALLA_ROTA'

export type EstadoFiltros = {
  imei: string
  tecnicos: number[]
  clientes: string[]
  tipos: TipoTrabajo[]
  estados: EstadoAsignacion[]
}

export const FILTROS_VACIOS: EstadoFiltros = { imei: '', tecnicos: [], clientes: [], tipos: [], estados: [] }

// Opciones de "Tipo" y "Estado": las usan la barra de filtros del escritorio y la hoja Filtros del móvil.
export const OPCIONES_TIPO: { clave: TipoTrabajo; etiqueta: string }[] = (Object.keys(TIPO_TRABAJO) as TipoTrabajo[]).map((t) => ({
  clave: t,
  etiqueta: TIPO_TRABAJO[t].etiqueta,
}))

/** Las tres casillas de "Estado" del JavaFX; mismos textos que las de Pendientes del técnico. */
export const OPCIONES_ESTADO: { clave: EstadoAsignacion; etiqueta: string }[] = [
  { clave: 'SOLICITUD', etiqueta: 'Solicitudes pieza' },
  { clave: 'INCIDENCIA', etiqueta: 'Incidencias' },
  { clave: 'ASIGNACION', etiqueta: 'Asignaciones' },
  // No es un estado de la asignación sino la etiqueta del IMEI; va aquí para no alargar la barra (se combina con Y).
  { clave: 'PANTALLA_ROTA', etiqueta: 'Pantalla rota' },
]

/**
 * Calco de poblarFiltroCliente del JavaFX (`if (clientesConocidos.add(c)) clientesFiltro.add(c)`): un cliente que aparece
 * por primera vez en una carga entra MARCADO en el filtro, también con el filtro aplicado a medias; los desmarcados a mano
 * que ya se conocían siguen desmarcados. `conocidos` son los clientes vistos desde que se abrió la vista. Con el filtro sin
 * aplicar (`clientes` vacío = todos) solo crece `conocidos`. Devuelve null si la carga no trae ningún cliente nuevo.
 */
export function incorporarClientesNuevos(
  filtros: EstadoFiltros,
  conocidos: readonly string[],
  clientes: readonly string[],
): { conocidos: string[]; filtros: EstadoFiltros } | null {
  const vistos = new Set(conocidos)
  const nuevos = clientes.filter((c) => !vistos.has(c))
  if (nuevos.length === 0) return null
  return {
    conocidos: [...conocidos, ...nuevos],
    filtros: filtros.clientes.length === 0 ? filtros : { ...filtros, clientes: [...filtros.clientes, ...nuevos] },
  }
}

// Traduce EstadoAsignacion (API pública de este módulo, en mayúsculas) a TipoPendiente
// (el vocabulario de pasaTipo en lib/filtros, en minúsculas). 'ASIGNACION' no tiene
// equivalente en marcados: pasaTipo ya la trata como "ni solicitud ni incidencia".
const A_TIPO_PENDIENTE: Record<Exclude<EstadoAsignacion, 'ASIGNACION' | 'PANTALLA_ROTA'>, TipoPendiente> = {
  SOLICITUD: 'solicitud',
  INCIDENCIA: 'incidencia',
}

function marcadosPendiente(estados: EstadoAsignacion[]): Set<TipoPendiente> {
  const marcados = new Set<TipoPendiente>()
  for (const e of estados) {
    if (e === 'PANTALLA_ROTA') continue
    if (e === 'ASIGNACION') marcados.add('asignacion')
    else marcados.add(A_TIPO_PENDIENTE[e])
  }
  return marcados
}

/**
 * Aplica los cinco filtros en memoria (spec 3a §9). Dentro de cada grupo los valores se
 * combinan con O; entre grupos, con Y. Un grupo vacío NO filtra.
 *
 * Compone los helpers puros de lib/filtros.ts (ya en producción en Pendientes del técnico) y
 * el multi-IMEI de shared/lib/filtroImei.ts, en vez de reimplementarlos.
 */
export function aplicarFiltros(filas: ReparacionResumen[], f: EstadoFiltros): ReparacionResumen[] {
  const imeis = imeisValidos(f.imei)
  const tecnicos = new Set(f.tecnicos)
  const clientes = new Set(f.clientes)
  const tipos = new Set(f.tipos)
  const estados = marcadosPendiente(f.estados)
  const soloPantallaRota = f.estados.includes('PANTALLA_ROTA')

  return filas.filter(
    (r) =>
      pasaImeis(r.imei ?? '', imeis) &&
      pasaTecnico(r.idTec, tecnicos) &&
      pasaCliente(r.cliente, clientes) &&
      (tipos.size === 0 || tipos.has(tipoDe(r.idRep))) &&
      pasaTipo(r, estados) &&
      (!soloPantallaRota || r.pantallaRota != null),
  )
}

/** Cuántos filtros hay puestos (el «Filtros (n)» del móvil). Clientes vacío = todos = sin filtro. */
export function contarFiltros(f: EstadoFiltros): number {
  return (f.imei.trim() ? 1 : 0) + (f.tecnicos.length > 0 ? 1 : 0) + (f.clientes.length > 0 ? 1 : 0) + (f.tipos.length > 0 ? 1 : 0) + (f.estados.length > 0 ? 1 : 0)
}
