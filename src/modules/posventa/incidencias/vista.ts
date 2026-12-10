import type { IncidenciaResumen } from '@/shared/api/client'
import { parsearUtc } from '@/shared/lib/fechas'

export type Pestana = 'hacer' | 'abiertas' | 'tablero' | 'finalizadas'
export type Sub = 'toca' | 'espera' | 'todo'
export type Chip = 'web' | 'sim' | 'fuera'
export interface Filtros { q: string; chips: ReadonlySet<Chip> }
export interface Seccion { titulo: string; es: (r: IncidenciaResumen) => boolean }

const DIA_MS = 86_400_000
const TITULOS: Record<Pestana, string> = { hacer: 'Por hacer', abiertas: 'Abiertas', tablero: 'Tablero', finalizadas: 'Finalizadas' }

const esFinal = (r: IncidenciaResumen) => r.estado === 'enviada' || r.estado === 'cerrada'
/** El servidor manda LocalDateTime sin zona = UTC: se parsea con la convención del ERP, no con la zona del navegador. */
const ms = (iso: string | null) => parsearUtc(iso)?.getTime() ?? 0

/** Las incidencias que van en cada pestaña. */
export function dePestana(lista: IncidenciaResumen[], p: Pestana, hoy: Date): IncidenciaResumen[] {
  if (p === 'finalizadas') return lista.filter(esFinal)
  if (p === 'tablero') {
    const limite = hoy.getTime() - 30 * DIA_MS
    return lista.filter((r) => !r.atascada && r.estado !== 'cerrada' && (r.estado !== 'enviada' || ms(r.estadoDesde) >= limite))
  }
  return lista.filter((r) => !esFinal(r))
}

/** Minúsculas y sin acentos. */
export function normalizar(t: string | null | undefined): string {
  return (t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

const NUMERO_EXACTO = /^p?r\d+$/i

function coincide(r: IncidenciaResumen, q: string): boolean {
  if (NUMERO_EXACTO.test(q)) {
    const n = normalizar(r.numero)
    return n === q || n.startsWith(q + '-')
  }
  return [r.numero, r.cliente, r.pedido, r.caja, r.modelo, r.imei, r.imeiNuevo, r.motivoTexto].some((v) => normalizar(v).includes(q))
}

/** Chips (todos a la vez) y búsqueda de texto. */
export function filtrar(lista: IncidenciaResumen[], { q, chips }: Filtros): IncidenciaResumen[] {
  let r = lista
  if (chips.has('web')) r = r.filter((x) => (x.pedido ?? '').startsWith('Web'))
  if (chips.has('sim')) r = r.filter((x) => (x.pedido ?? '').startsWith('Sim'))
  if (chips.has('fuera')) r = r.filter((x) => x.fueraDeGarantia === true)
  const t = q.trim()
  if (t) {
    const n = normalizar(t)
    r = r.filter((x) => coincide(x, n))
  }
  return r
}

/** El selector «Me toca / Esperando / Todo» de «Por hacer». */
export function delSub(lista: IncidenciaResumen[], sub: Sub): IncidenciaResumen[] {
  if (sub === 'toca') return lista.filter((r) => r.quienToca === 'TOCA')
  if (sub === 'espera') return lista.filter((r) => r.quienToca === 'ESPERA' || r.quienToca === 'CLIENTE' || r.quienToca === 'PIEZA')
  return lista
}

export const SECCIONES: Seccion[] = [
  { titulo: 'Revisar lo atascado', es: (r) => r.atascada },
  { titulo: 'Recogidas por pedir', es: (r) => !r.atascada && r.estado === 'abierta' && r.comoLlega === 'recogida_pendiente' },
  { titulo: 'Esperando el móvil', es: (r) => !r.atascada && r.estado === 'abierta' && r.comoLlega !== 'recogida_pendiente' },
  { titulo: 'Ha llegado', es: (r) => !r.atascada && r.estado === 'llegada' },
  { titulo: 'Esperando al cliente', es: (r) => !r.atascada && r.estado === 'cliente' },
  { titulo: 'En reparación', es: (r) => !r.atascada && (r.estado === 'reparacion' || r.estado === 'pieza') },
  { titulo: 'Lista para devolver', es: (r) => !r.atascada && r.estado === 'devolver' },
]

/** Las secciones no vacías de «Por hacer», cada una con lo más antiguo (por `estadoDesde`) primero. */
export function secciones(lista: IncidenciaResumen[]): { titulo: string; filas: IncidenciaResumen[] }[] {
  return SECCIONES.map((s) => ({ titulo: s.titulo, filas: lista.filter(s.es).sort((a, b) => ms(a.estadoDesde) - ms(b.estadoDesde)) })).filter((s) => s.filas.length > 0)
}

/** Abiertas por fecha de creación y finalizadas por fecha de cierre, de más nueva a más vieja. Las demás, sin tocar. */
export function ordenar(lista: IncidenciaResumen[], p: Pestana): IncidenciaResumen[] {
  if (p === 'abiertas') return [...lista].sort((a, b) => ms(b.creada) - ms(a.creada))
  if (p === 'finalizadas') return [...lista].sort((a, b) => ms(b.estadoDesde) - ms(a.estadoDesde))
  return lista
}

/** Con una búsqueda, lo que hay en las otras pestañas (sin el tablero). */
export function hayMasEn(lista: IncidenciaResumen[], actual: Pestana, filtros: Filtros, hoy: Date): { pestana: Pestana; titulo: string; n: number }[] {
  if (!filtros.q.trim()) return []
  const otras: Pestana[] = ['hacer', 'abiertas', 'finalizadas']
  return otras
    .filter((p) => p !== actual)
    .map((p) => ({ pestana: p, titulo: TITULOS[p], n: filtrar(dePestana(lista, p, hoy), filtros).length }))
    .filter((x) => x.n > 0)
}

/** Los cinco pasos del recorrido: abierta, en camino, ha llegado, solución, de vuelta. */
export function pasosRecorrido(r: IncidenciaResumen): [boolean, boolean, boolean, boolean, boolean] {
  return [true, r.comoLlega === 'recogida_pedida' || r.llegada, r.llegada, !!r.solucion || r.estado === 'cerrada', esFinal(r)]
}

/** Misma regla que el servidor: pedido en blanco o «PROF» (sin mirar mayúsculas ni espacios). */
export function sinVenta(pedido: string | null | undefined): boolean {
  const p = pedido?.trim() ?? ''
  return p === '' || p.toUpperCase() === 'PROF'
}
