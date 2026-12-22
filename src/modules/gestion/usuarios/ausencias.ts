import type { CalendarioAusencias, TramoAusencia, UsuarioVista } from '@/shared/api/client'

/**
 * Días que no viene un técnico (carga por puntos, spec 2026-12-17 §17; prototipo 2026-12-18-ausencias-prototipo.html): lo
 * puro del calendario de Gestión › Usuarios › ⏱. Fechas ISO («2026-12-18») y meses «2026-12», siempre con Date.UTC: un Date
 * con la zona del navegador podría cambiar de día.
 */
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'] as const

const iso = (f: Date) => f.toISOString().slice(0, 10)
const utc = (fecha: string) => new Date(`${fecha}T00:00:00Z`)
const dos = (n: number) => String(n).padStart(2, '0')

/** «18/12». */
export const ddmm = (fecha: string) => `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`

export const mesDe = (fecha: string) => fecha.slice(0, 7)

export function sumarMes(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number)
  const f = new Date(Date.UTC(a, m - 1 + n, 1))
  return `${f.getUTCFullYear()}-${dos(f.getUTCMonth() + 1)}`
}

export function sumarDias(fecha: string, n: number): string {
  const f = utc(fecha)
  f.setUTCDate(f.getUTCDate() + n)
  return iso(f)
}

/** 0 = lunes … 6 = domingo. */
export const diaSemana = (fecha: string) => (utc(fecha).getUTCDay() + 6) % 7

/** «diciembre de 2026». */
export function nombreMes(mes: string): string {
  const [a, m] = mes.split('-').map(Number)
  return `${MESES[m - 1]} de ${a}`
}

/** «22 de diciembre». */
export const fechaLarga = (fecha: string) => `${Number(fecha.slice(8, 10))} de ${MESES[Number(fecha.slice(5, 7)) - 1]}`

/** Del día 1 al último del mes: lo que se pide a la API (como mucho 31 días; el servidor acepta 62). */
export function rangoMes(mes: string): { desde: string; hasta: string } {
  return { desde: `${mes}-01`, hasta: sumarDias(`${sumarMes(mes, 1)}-01`, -1) }
}

/** Semanas de lunes a domingo; null en los huecos de antes del día 1 y de después del último. */
export function semanasDelMes(mes: string): (string | null)[][] {
  const { desde, hasta } = rangoMes(mes)
  const celdas: (string | null)[] = Array.from({ length: diaSemana(desde) }, () => null)
  for (let d = desde; d <= hasta; d = sumarDias(d, 1)) celdas.push(d)
  while (celdas.length % 7 !== 0) celdas.push(null)
  const semanas: (string | null)[][] = []
  for (let i = 0; i < celdas.length; i += 7) semanas.push(celdas.slice(i, i + 7))
  return semanas
}

const rango = (desde: string, hasta: string) => (desde === hasta ? ddmm(desde) : `${ddmm(desde)} – ${ddmm(hasta)}`)

/** Etiqueta bajo el nombre en la lista. El servidor ya recorta `ausenciaDesde` a hoy: mientras hoy no viene, «No viene hoy». */
export function chipAusencia(u: Pick<UsuarioVista, 'ausenteHoy' | 'ausenciaDesde' | 'ausenciaHasta'>): string | null {
  if (u.ausenteHoy) return 'No viene hoy'
  if (!u.ausenciaDesde || !u.ausenciaHasta) return null
  return `No viene ${rango(u.ausenciaDesde, u.ausenciaHasta)}`
}

const dias = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`

/** Una línea de «Días marcados»: «22/12 – 05/01 · 9 días», con « · pasado» o « · hoy». */
export function textoTramo(t: TramoAusencia, hoy: string): string {
  const cuando = t.hasta < hoy ? ' · pasado' : t.desde <= hoy ? ' · hoy' : ''
  return `${rango(t.desde, t.hasta)} · ${dias(t.dias)}${cuando}`
}

export function resumenPendiente(marcar: ReadonlySet<string>, quitar: ReadonlySet<string>): string {
  const partes = [marcar.size > 0 && `marcar ${dias(marcar.size)}`, quitar.size > 0 && `quitar ${quitar.size}`].filter(Boolean)
  return partes.length > 0 ? partes.join(' · ') : 'Sin cambios'
}

export const MOTIVO_HOY_SE_PUEDE = 'Lo marca y lo guarda al momento: sale del reparto de glass de hoy.'

/** Lo que se dice al lado de «Hoy no viene»: por qué no se puede, o qué hace. */
export function motivoHoy(cal: CalendarioAusencias, hoy: string): string {
  if (cal.festivos.includes(hoy) || cal.sinHorario.includes(hoy)) return 'Hoy no trabaja según su horario.'
  if (cal.ausencias.includes(hoy)) return `Hoy no viene. Para quitarlo, pulsa el ${Number(hoy.slice(8, 10))} y guarda.`
  const trabajo = cal.trabajados.find((t) => t.fecha === hoy)
  if (trabajo) return `Hoy ya ha registrado una reparación a las ${trabajo.primera}: sí ha venido.`
  return MOTIVO_HOY_SE_PUEDE
}

export const puedeHoyNoViene = (cal: CalendarioAusencias, hoy: string) => motivoHoy(cal, hoy) === MOTIVO_HOY_SE_PUEDE
