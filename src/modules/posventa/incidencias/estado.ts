import { crearStore } from '@/shared/lib/store'
import type { Chip, Pestana, Sub } from './vista'

export interface EstadoIncidencias { pestana: Pestana; sub: Sub; q: string; chips: ReadonlySet<Chip> }

export const ESTADO_INICIAL: EstadoIncidencias = { pestana: 'hacer', sub: 'toca', q: '', chips: new Set() }

/** Pestaña, selector, búsqueda y chips: se recuerdan al ir y volver de otra pantalla (como los filtros de IMEIs). */
export const estadoIncidencias = crearStore<EstadoIncidencias>(ESTADO_INICIAL)
