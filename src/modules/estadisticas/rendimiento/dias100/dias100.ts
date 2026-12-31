import type { Dias100, FilaDias100, MesDias100, TramoDias100 } from '@/shared/api/client'
import { mayus } from '../../formato'
import { fmt } from '../formato'

/** «Días al 100 %» (spec 2026-12-29-progreso-tecnicos §7): textos, orden y escala, sin React. Las fechas son «2026-12-28» y los meses
 *  «2026-12»; se calculan en UTC para no cambiar de día. */

const MES = new Intl.DateTimeFormat('es-ES', { month: 'long', timeZone: 'UTC' })
const utc = (iso: string) => new Date(`${iso}T00:00:00Z`)

export const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
export const dma = (iso: string) => `${dm(iso)}/${iso.slice(0, 4)}`
const mesDe = (iso: string) => iso.slice(0, 7)
export const nombreMes = (mes: string) => MES.format(utc(`${mes}-01`))
export function masDias(iso: string, n: number): string {
  const f = utc(iso)
  f.setUTCDate(f.getUTCDate() + n)
  return f.toISOString().slice(0, 10)
}
export const mesAnteriorA = (mes: string) => mesDe(masDias(`${mes}-01`, -1))
export const dias = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`

/** ¿Tiene ya algún día medido? */
export const conDatos = (t: FilaDias100) => t.mejorDia !== null || t.rachas.length > 0 || t.esteMes.medidos > 0 || t.mesAnterior.medidos > 0

export function subtituloMes(d: Dias100): string {
  const ayer = masDias(d.hoy, -1)
  return d.desde !== null && d.desde <= ayer && mesDe(ayer) === d.mesActual ? `hasta el ${dm(ayer)}` : 'empieza hoy'
}

export function subtituloAnterior(d: Dias100): string {
  const mes = mesAnteriorA(d.mesActual)
  if (d.desde === null || mesDe(d.desde) > mes) return 'sin histórico'
  return mesDe(d.desde) === mes && !d.desde.endsWith('-01') ? `desde el ${dm(d.desde)}` : 'mes completo'
}

export function textoRacha(t: FilaDias100): string {
  if (t.racha) return `desde el ${dm(t.racha.desde)}`
  return t.rachas.length > 0 ? `acabó el ${dm(t.rachas[0].hasta)}` : 'sin rachas aún'
}

export const fechasTramo = (r: { desde: string; hasta: string }) => (r.desde === r.hasta ? dm(r.desde) : `${dm(r.desde)} – ${dm(r.hasta)}`)

export function textoCorte(r: TramoDias100): string {
  if (r.corte === null) return 'Sigue en curso'
  return r.pctCorte === null ? `Se cortó el ${dm(r.corte)}` : `El ${dm(r.corte)} se quedó en el ${r.pctCorte} % y tenía trabajo`
}

export const esRecord = (r: TramoDias100, t: FilaDias100) => t.mejorRacha !== null && r.desde === t.mejorRacha.desde

// ── orden de la tabla ──

export type IdColumna = 'nombre' | 'racha' | 'record' | 'mes' | 'anterior' | 'media' | 'mejor'
export type Orden = { col: IdColumna; dir: 'asc' | 'desc' } | null
/** `largo`: el nombre completo, para el «Ordenar por» y las fichas del móvil. */
export type Columna = { id: IdColumna; titulo: string; largo: string; debajo?: string; valor: (t: FilaDias100) => string | number | null }

const proporcion = (c: { al100: number; medidos: number }) => (c.medidos > 0 ? c.al100 / c.medidos : null)

export function columnas(d: Dias100): Columna[] {
  const este = nombreMes(d.mesActual), anterior = nombreMes(mesAnteriorA(d.mesActual))
  return [
    { id: 'nombre', titulo: 'Técnico', largo: 'Técnico', valor: (t) => t.nombre },
    { id: 'racha', titulo: 'Actual', largo: 'Racha actual', valor: (t) => (conDatos(t) ? (t.racha?.dias ?? 0) : null) },
    { id: 'record', titulo: 'Récord', largo: 'Récord', valor: (t) => t.mejorRacha?.dias ?? null },
    { id: 'mes', titulo: mayus(este), largo: `Días al 100 % en ${este}`, debajo: subtituloMes(d), valor: (t) => proporcion(t.esteMes) },
    { id: 'anterior', titulo: mayus(anterior), largo: `Días al 100 % en ${anterior}`, debajo: subtituloAnterior(d), valor: (t) => proporcion(t.mesAnterior) },
    { id: 'media', titulo: `Media de ${este}`, largo: `Media de ${este}`, valor: (t) => t.mediaMes },
    { id: 'mejor', titulo: 'Mejor día', largo: 'Mejor día', valor: (t) => t.mejorDia?.pct ?? null },
  ]
}

/** De menor a mayor, de mayor a menor y otra vez de la A a la Z. */
export function siguienteOrden(orden: Orden, col: IdColumna): Orden {
  if (orden?.col !== col) return { col, dir: 'asc' }
  return orden.dir === 'asc' ? { col, dir: 'desc' } : null
}

/** Sin orden, por nombre; los empates, también. Quien no tiene dato va siempre al final. */
export function ordenar(tecnicos: readonly FilaDias100[], cols: readonly Columna[], orden: Orden): FilaDias100[] {
  const lista = [...tecnicos].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  if (orden === null) return lista
  const col = cols.find((c) => c.id === orden.col)
  if (!col) return lista
  const signo = orden.dir === 'asc' ? 1 : -1
  return lista.sort((a, b) => {
    const x = col.valor(a), y = col.valor(b)
    if (x === null || y === null) return Number(x === null) - Number(y === null)
    return signo * (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es'))
  })
}

// ── mejor tramo mes a mes ──

const decima = (n: number) => Math.round(n * 10) / 10

/** Qué ha hecho su mejor tramo en los meses que se ven (de más viejo a más nuevo); null con uno solo. */
export function lecturaTramo(ms: readonly MesDias100[]): string | null {
  const v = ms.map((m) => decima(m.mejorTramo)), n = v.length
  if (n < 2) return null
  let i = n - 1
  while (i > 0 && v[i - 1] === v[i]) i--
  const primero = nombreMes(ms[0].mes), ultimo = v[n - 1], cambio = decima(ultimo - v[0])
  if (n - i >= 3) return `No cambia desde ${nombreMes(ms[i].mes)}: lleva ${n - i} meses en ${fmt(ultimo)}.`
  if (cambio > 0) return `Ha subido ${fmt(cambio)} puntos desde ${primero}${v[i] > v[i - 1] ? `; la última subida, en ${nombreMes(ms[i].mes)}` : ''}.`
  if (cambio < 0) return `Ha bajado ${fmt(-cambio)} puntos desde ${primero}.`
  return i === 0 ? `Sigue en ${fmt(ultimo)} desde ${primero}.` : `Vuelve a ${fmt(ultimo)}, como en ${primero}.`
}

/** Escala del dibujo: enteros, 4 puntos de alto como poco y una marca justo en medio. `y`: la altura en %, con 0 arriba. */
export function escala(ms: readonly MesDias100[]): { marcas: number[]; y: (v: number) => number } {
  const valores = ms.flatMap((m) => [m.mejorTramo, m.objetivo])
  let min = Math.floor(Math.min(...valores) - 0.5), max = Math.ceil(Math.max(...valores) + 0.5)
  while (max - min < 4) { if ((max - min) % 2) max++; else min-- }
  if ((max - min) % 2) max++
  const mitad = (max - min) / 2, paso = mitad > 3 ? mitad : 2
  const marcas: number[] = []
  for (let k = min; k <= max; k += paso) marcas.push(k)
  return { marcas, y: (v) => (100 * (max - v)) / (max - min) }
}
