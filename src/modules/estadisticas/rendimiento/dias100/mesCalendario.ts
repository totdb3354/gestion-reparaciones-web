import type { Dias100, DiaDias100, FilaDias100 } from '@/shared/api/client'
import { diaSemana, fechaLarga, mayus } from '../../formato'

/** El calendario de «Días al 100 %» (spec 2026-12-29-progreso-tecnicos §7), sin React. Fechas «2026-12-28», meses «2026-12». */

const MES = new Intl.DateTimeFormat('es-ES', { month: 'long', timeZone: 'UTC' })
export const nombreMes = (mes: string) => MES.format(new Date(`${mes}-01T00:00:00Z`))

export function mesMas(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7)
}

export function diasDelMes(mes: string): string[] {
  const [a, m] = mes.split('-').map(Number)
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate()
  return Array.from({ length: ultimo }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`)
}

export const esFinde = (iso: string) => diaSemana(iso) === 0 || diaSemana(iso) === 6
export const letraDia = (iso: string) => 'DLMXJVS'[diaSemana(iso)]

/** Lo que enseña un técnico un día: su resultado, «hoy» o nada (futuro, antes del histórico, sin dato). */
export type DiaVisto = DiaDias100 | 'hoy'
export function diaDe(datos: Dias100, t: FilaDias100, iso: string): DiaVisto | null {
  if (iso === datos.hoy) return esFinde(iso) || datos.festivos.includes(iso) ? null : 'hoy'
  if (iso > datos.hoy || datos.desde === null || iso < datos.desde) return null
  return t.dias.find((d) => d.fecha === iso) ?? null
}

/** Días al 100 % y días medidos del mes que se ve: la misma cuenta que la del servidor para el resumen. */
export function cuenta(t: FilaDias100): { al100: number; medidos: number } {
  const al100 = t.dias.filter((d) => d.resultado === 'SUMA').length
  return { al100, medidos: al100 + t.dias.filter((d) => d.resultado === 'CORTA' || d.resultado === 'TERMINADO').length }
}

export function tramoPct(pct: number): string {
  return pct < 70 ? 't0' : pct < 90 ? 't70' : pct < 100 ? 't90' : pct < 120 ? 't100' : pct < 150 ? 't120' : 't150'
}

/** El color (clase de calendario.css) y el texto del cuadro. */
export function casilla(d: DiaVisto): { clase: string; texto: string } {
  if (d === 'hoy') return { clase: 'hoy', texto: 'hoy' }
  switch (d.resultado) {
    case 'SUMA':
    case 'CORTA': return { clase: tramoPct(d.pct ?? 0), texto: String(d.pct ?? 0) }
    case 'TERMINADO': return { clase: 'terminado', texto: `✓${d.pct ?? 0}` }
    case 'NO_VINO': return { clase: 'ausencia', texto: '–' }
    case 'FESTIVO': return { clase: 'festivo', texto: 'F' }
    case 'SIN_OBJETIVO': return { clase: 'sinobjetivo', texto: '○' }
    case 'SIN_FOTO': return { clase: 'sinfoto', texto: '·' }
    case 'NO_LABORABLE': return { clase: 'nolaborable', texto: '' }
  }
}

const rachaEn = (t: FilaDias100, iso: string) => t.rachas.find((r) => iso >= r.desde && iso <= r.hasta)

/** La raya de debajo: solo las rachas de dos días o más. Pasa por encima de los días que ni suman ni rompen. */
export function raya(t: FilaDias100, iso: string): { inicio: boolean; fin: boolean } | null {
  const r = rachaEn(t, iso)
  return r && r.dias > 1 ? { inicio: iso === r.desde, fin: iso === r.hasta } : null
}

/** Por qué día de la racha iba. Solo se tienen los días de un mes: se cuenta desde su principio o desde su final, el que caiga en él;
 *  null si no cae ninguno. */
export function van(t: FilaDias100, iso: string): number | null {
  const r = rachaEn(t, iso)
  if (!r) return null
  const mes = iso.slice(0, 7)
  const suman = t.dias.filter((d) => d.resultado === 'SUMA' && d.fecha >= r.desde && d.fecha <= r.hasta)
  if (r.desde.startsWith(mes)) return suman.filter((d) => d.fecha <= iso).length
  if (r.hasta.startsWith(mes)) return r.dias - suman.filter((d) => d.fecha > iso).length
  return null
}

const dias = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`

/** Lo que dice la burbuja de un día. */
export type Explicacion = { fecha: string; cifra: string; sub: string; detalle: string; racha: string }
export function explicacion(t: FilaDias100, iso: string, d: DiaVisto): Explicacion {
  const fecha = mayus(fechaLarga(iso))
  const neutro = (cifra: string, racha = 'Ni suma ni rompe la racha'): Explicacion => ({ fecha, cifra, sub: '', detalle: '', racha })
  if (d === 'hoy') return neutro('En curso', '')
  const medido = (detalle: string, racha: string): Explicacion => ({ fecha, cifra: `${d.pct ?? 0} %`, sub: 'de su objetivo', detalle, racha })
  switch (d.resultado) {
    case 'SUMA': {
      const n = van(t, iso)
      return medido('', n === 1 ? 'Empieza una racha' : n === null ? 'Suma a la racha' : `Suma a la racha: van ${dias(n)}`)
    }
    case 'CORTA': {
      const cortada = t.rachas.find((r) => r.corte === iso)
      return medido('Le quedaba trabajo', cortada ? `Corta una racha de ${dias(cortada.dias)}` : 'No había racha que cortar')
    }
    case 'TERMINADO': return medido('Tenía poca carga y la terminó toda', 'Ni suma ni rompe la racha')
    case 'NO_VINO': return neutro('No vino')
    case 'FESTIVO': return neutro('Festivo')
    case 'NO_LABORABLE': return neutro(esFinde(iso) ? 'Fin de semana' : 'No trabaja')
    case 'SIN_OBJETIVO': return neutro('Sin objetivo', 'Todavía no cuenta')
    case 'SIN_FOTO': return neutro('Sin datos')
  }
}

/** Lo de la burbuja, seguido, como nombre del cuadro para el lector de pantalla. */
export function etiqueta(nombre: string, e: Explicacion): string {
  return [`${nombre}, ${e.fecha}: ${e.cifra}${e.sub && ` ${e.sub}`}`, e.detalle, e.racha].filter(Boolean).join('. ')
}

// ── teclado ──

export type Celda = { idTec: number; iso: string }
/** Por técnico, en el orden de la pantalla, los días que enseñan algo. */
export type FilaRejilla = { idTec: number; isos: string[] }
export const TECLAS: ReadonlySet<string> = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'])

export const mismaCelda = (a: Celda | null, b: Celda | null) => a !== null && b !== null && a.idTec === b.idTec && a.iso === b.iso
/** La celda, si sigue en lo que se ve; si no, null (cambió el mes o la lista). */
export const vigente = (filas: readonly FilaRejilla[], c: Celda | null) =>
  c !== null && filas.some((f) => f.idTec === c.idTec && f.isos.includes(c.iso)) ? c : null

/** Dónde entra el tabulador: donde se quedó o, si no, el último día del primero que tenga alguno. */
export function parada(filas: readonly FilaRejilla[], ultima: Celda | null): Celda | null {
  const sigue = vigente(filas, ultima)
  if (sigue) return sigue
  const fila = filas.find((f) => f.isos.length > 0)
  return fila ? { idTec: fila.idTec, iso: fila.isos[fila.isos.length - 1] } : null
}

/** A qué celda lleva la tecla; null si no hay más por ese lado. */
export function mover(filas: readonly FilaRejilla[], de: Celda, tecla: string): Celda | null {
  const j = filas.findIndex((f) => f.idTec === de.idTec)
  if (j < 0) return null
  const { isos } = filas[j]
  const i = isos.indexOf(de.iso)
  const enFila = (k: number): Celda | null => (k >= 0 && k < isos.length ? { idTec: de.idTec, iso: isos[k] } : null)
  const enColumna = (paso: 1 | -1): Celda | null => {
    for (let k = j + paso; k >= 0 && k < filas.length; k += paso) {
      if (filas[k].isos.includes(de.iso)) return { idTec: filas[k].idTec, iso: de.iso }
    }
    return null
  }
  switch (tecla) {
    case 'ArrowLeft': return enFila(i - 1)
    case 'ArrowRight': return enFila(i + 1)
    case 'Home': return enFila(0)
    case 'End': return enFila(isos.length - 1)
    case 'ArrowUp': return enColumna(-1)
    case 'ArrowDown': return enColumna(1)
    default: return null
  }
}
