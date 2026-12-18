import type { EstPeriodo, KpiEst } from '@/shared/api/client'

/** Formato de cifras y textos de Estadísticas (1.14.0): los del programa externo «Calidad del taller». */

export function fmt(v: number | null | undefined, d = 1): string {
  if (v == null || Number.isNaN(v)) return '–'
  const abs = Math.abs(v).toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })
  // Se redondea primero: un -0,04 con un decimal es 0,0, sin signo.
  const esCero = Number(Math.abs(v).toFixed(d)) === 0
  return `${v < 0 && !esCero ? '−' : ''}${abs}`
}

export function fmtPct(v: number | null | undefined, d = 0): string {
  if (v == null || Number.isNaN(v)) return '–'
  const s = fmt(Math.abs(v), d)
  const esCero = Number(Math.abs(v).toFixed(d)) === 0
  return `${esCero ? '' : v > 0 ? '+' : '−'}${s} %`
}

/** Puntos (o teléfonos) por jornada, con guion por debajo del volumen mínimo del periodo (spec §5.6). */
export function ritmo(k: KpiEst | null | undefined, minJornadas: number, campo: 'puntosPorJornada' | 'telPorJornada' = 'puntosPorJornada', d = 1): string {
  if (!k || k.jornadas < minJornadas) return '–'
  return fmt(k[campo], d)
}

export function telefonosConExtra(k: KpiEst | null | undefined): string {
  if (!k) return '–'
  return k.telefonosExtra ? `${fmt(k.telefonosTotal, 0)} (${fmt(k.telefonosExtra, 0)})` : fmt(k.telefonosTotal, 0)
}

export function puntosConExtra(k: KpiEst | null | undefined): string {
  if (!k) return '–'
  return k.puntosExtra ? `${fmt(k.puntos, 0)} (${fmt(k.puntosExtra, 0)})` : fmt(k.puntos, 0)
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const DIAS_PL = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

export const diaSemana = (iso: string) => new Date(`${iso}T12:00:00`).getDay()
export const mayus = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function fechaLarga(iso: string): string {
  const d = new Date(`${iso}T12:00:00`)
  return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`
}

export const diasPlural = (iso: string) => DIAS_PL[diaSemana(iso)]

export function losMismos(iso: string, n: number, hasta?: string | null): string {
  const w = diaSemana(iso)
  const base = n === 1 ? `el ${DIAS[w]} anterior` : `los ${n} ${DIAS_PL[w]} anteriores`
  return hasta ? `${base} hasta las ${hasta}` : base
}

export function haceCuanto(iso: string, hoyIso: string): string {
  const dias = Math.round((new Date(`${hoyIso}T12:00:00`).getTime() - new Date(`${iso}T12:00:00`).getTime()) / 86_400_000)
  return dias <= 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`
}

/** El aviso de encima de las tarjetas (spec §4.1 y §5.6): festivos, periodo en curso o anterior al ERP. */
export function avisoPeriodo(p: EstPeriodo): string | null {
  const partes: string[] = []
  if (p.festivos.length) {
    const lista = p.festivos.map((f) => `${fechaLarga(f.fecha)}, ${f.nombre}`).join('; ')
    partes.push(`incluye ${p.festivos.length === 1 ? 'un festivo' : `${p.festivos.length} festivos`} (${lista}): ${p.laborables} días laborables`)
  }
  if (p.enCurso && p.tipo !== 'ult6m' && p.tipo !== 'ult7' && p.tipo !== 'dia') partes.push('está en curso')
  if (p.incompleto) partes.push('empieza antes del 11/06/2026, cuando arranca el ERP')
  return partes.length ? `Este periodo ${partes.join(' y ')}.` : null
}

export const NOMBRE_PAPEL: Record<string, string> = {
  REPARACION: 'Reparación', CRISTAL: 'Línea de cristal', POSVENTA: 'Posventa', APOYO: 'Apoyo', NO_CUENTA: 'No cuenta',
}
