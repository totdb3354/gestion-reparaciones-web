import type { SortingState } from '@tanstack/react-table'
import { compararCapacidades, compararGrados, type Movil } from './modelo'

/** Texto de la A a la Z sin mirar mayúsculas ni acentos, con los números como números («Caja 2» antes que «Caja 10»). */
export const compararTexto = (a: string, b: string): number => a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' }) || a.localeCompare(b, 'es')

export type Valor = string | number
export type ColumnaOrden = 'imei' | 'capacidad' | 'color' | 'grado' | 'sku' | 'ubicacion' | 'quien' | 'dias'
/** Cómo se ordena por una columna (0.9.28, spec «ordenar por columna» §5): su valor y cómo se comparan dos. `descPrimero`: el
 *  primer clic ordena de mayor a menor. */
export type Criterio = { valor: (m: Movil) => Valor | null | undefined; comparar: (a: Valor, b: Valor) => number; descPrimero?: boolean }

const texto = (a: Valor, b: Valor) => compararTexto(String(a), String(b))

/** Los de la tabla de móviles (columnas.tsx) y los de las tarjetas del móvil: los mismos, para que salgan en el mismo orden. */
export const CRITERIOS_MOVILES: Record<ColumnaOrden, Criterio> = {
  imei: { valor: (m) => m.imeiSn, comparar: texto },
  capacidad: { valor: (m) => m.capacidad, comparar: (a, b) => compararCapacidades(String(a), String(b)) },
  color: { valor: (m) => m.color, comparar: texto },
  grado: { valor: (m) => m.grado, comparar: (a, b) => compararGrados(String(a), String(b)) },
  sku: { valor: (m) => m.sku, comparar: texto },
  ubicacion: { valor: (m) => m.ubicacion, comparar: texto },
  quien: { valor: (m) => m.quien.texto, comparar: texto },
  dias: { valor: (m) => m.dias, comparar: (a, b) => Number(a) - Number(b), descPrimero: true },
}

/** El valor por el que se ordena; lo vacío (null, '' o «—») no tiene valor y va siempre al final, en los dos sentidos. */
export function valorOrden(c: Criterio, m: Movil): Valor | undefined {
  const v = c.valor(m)
  return v === null || v === undefined || v === '' || v === '—' ? undefined : v
}

/** Los móviles en el orden de la tabla (la primera columna del orden; los empates, como vienen). */
export function ordenarComoTabla(filas: readonly Movil[], orden: SortingState): Movil[] {
  const o = orden[0]
  const c = o ? (CRITERIOS_MOVILES as Partial<Record<string, Criterio>>)[o.id] : undefined
  if (!o || !c) return [...filas]
  return [...filas].sort((x, y) => {
    const a = valorOrden(c, x)
    const b = valorOrden(c, y)
    if (a === undefined || b === undefined) return a === b ? 0 : a === undefined ? 1 : -1
    return (o.desc ? -1 : 1) * c.comparar(a, b)
  })
}

/** «Ordenar por» de la hoja de filtros del móvil: las columnas de la tabla. */
export const COLUMNAS_ORDEN: { id: ColumnaOrden; texto: string }[] = [
  { id: 'imei', texto: 'IMEI' }, { id: 'capacidad', texto: 'Capacidad' }, { id: 'color', texto: 'Color' }, { id: 'grado', texto: 'Grado' },
  { id: 'sku', texto: 'SKU' }, { id: 'ubicacion', texto: 'Ubicación' }, { id: 'quien', texto: 'Quién lo tiene' }, { id: 'dias', texto: 'Días en stock' },
]

/** El orden al elegir una columna, en su primer sentido (como el primer clic en la cabecera); `''`, el de siempre. */
export function ordenDeColumna(id: string): SortingState {
  const c = (CRITERIOS_MOVILES as Partial<Record<string, Criterio>>)[id]
  return c ? [{ id, desc: c.descPrimero ?? false }] : []
}
