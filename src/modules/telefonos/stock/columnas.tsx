import type { ColumnDef, Row } from '@tanstack/react-table'
import { CeldaQuien } from './CeldaQuien'
import { ColorMovil, GradoMovil, SkuMovil, UbicacionMovil } from './CeldasStock'
import { capacidadDe, textoCapacidad, type FiltroSku, type Movil } from './modelo'
import { compararTexto, CRITERIOS_MOVILES, valorOrden, type ColumnaOrden, type Valor } from './ordenMoviles'

export { compararTexto }

/** Por qué se ordena una columna (0.9.28, spec «ordenar por columna» §5): su valor y cómo se compara, los de `CRITERIOS_MOVILES`
 *  (las tarjetas del móvil ordenan con los mismos). Lo vacío no tiene valor y va siempre al final, en los dos sentidos. */
function orden(id: ColumnaOrden) {
  const c = CRITERIOS_MOVILES[id]
  return {
    accessorFn: (m: Movil) => valorOrden(c, m),
    sortingFn: (a: Row<Movil>, b: Row<Movil>, col: string) => c.comparar(a.getValue<Valor>(col), b.getValue<Valor>(col)),
    sortUndefined: 'last' as const,
    sortDescFirst: c.descPrimero ?? false,
  }
}

/** `conCapacidad`: con la pestaña «Todas», la columna «Cap.» detrás del IMEI (spec §4.3). `sku`: el filtro de SKU, cuya
 *  parte buscada se resalta en la columna SKU (§4.2). */
export type OpcionesColumnas = { conCapacidad?: boolean; sku?: FiltroSku | null }

/** Columnas de la tabla de móviles (0.9.18, spec §4.6): IMEI · (Cap.) · Color · Grado (con «100» si la batería es nueva y
 *  «eSIM») · SKU · Ubicación (con «NO CUENTA · …» si no cuenta como stock) · Quién lo tiene · Días. El IMEI es un botón
 *  que abre el detalle. Las celdas salen de CeldasStock.tsx, que usa también la tarjeta del móvil. */
export function columnasMoviles(abrir: (imeiSn: string) => void, { conCapacidad = false, sku = null }: OpcionesColumnas = {}): ColumnDef<Movil>[] {
  const imei: ColumnDef<Movil> = {
    id: 'imei', header: 'IMEI', size: 125, maxSize: 160, ...orden('imei'),
    cell: ({ row }) => (
      <button type="button" aria-label={`Abrir ${row.original.imeiSn}`} onClick={(e) => { e.stopPropagation(); abrir(row.original.imeiSn) }}
        className="cursor-pointer font-mono text-[11.5px] text-azul-noche hover:underline">{row.original.imeiSn}</button>
    ),
  }
  const capacidad: ColumnDef<Movil> = {
    id: 'capacidad', header: 'Cap.', size: 55, maxSize: 80, ...orden('capacidad'),
    cell: ({ row }) => textoCapacidad(capacidadDe(row.original)),
  }
  return [
    imei,
    ...(conCapacidad ? [capacidad] : []),
    { id: 'color', header: 'Color', size: 90, ...orden('color'), cell: ({ row }) => <ColorMovil m={row.original} /> },
    { id: 'grado', header: 'Grado', size: 95, maxSize: 120, ...orden('grado'), cell: ({ row }) => <GradoMovil m={row.original} /> },
    { id: 'sku', header: 'SKU', size: 135, ...orden('sku'), cell: ({ row }) => <SkuMovil m={row.original} sku={sku} /> },
    { id: 'ubicacion', header: 'Ubicación', size: 145, ...orden('ubicacion'), cell: ({ row }) => <UbicacionMovil m={row.original} /> },
    { id: 'quien', header: 'Quién lo tiene', size: 160, ...orden('quien'), cell: ({ row }) => <CeldaQuien quien={row.original.quien} /> },
    { id: 'dias', header: 'Días', size: 45, maxSize: 60, ...orden('dias') },
  ]
}
