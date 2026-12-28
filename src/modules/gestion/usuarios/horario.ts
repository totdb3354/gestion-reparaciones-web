import type { DiaHorario, PeriodoHorario } from '@/shared/api/client'

/**
 * Horario por técnico (1.11.0, spec 2026-12-15-horario-por-tecnico): lo puro del diálogo de Usuarios. Las horas de un día
 * son salida − entrada, menos media hora de comida si pasa de 6 h (la misma regla que el servidor, que es quien manda).
 */
export type Franja = { entrada: string; salida: string }
/** Los 7 días, índice 0 = lunes; null = no trabaja. */
export type DiasEditor = (Franja | null)[]

export const NOMBRES_DIA = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'] as const
export const CORTO_DIA = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const
/** Copia del horario del taller para pintar el editor (la fuente es Horario.TALLER del servidor). */
export const HORARIO_TALLER: DiasEditor = [
  { entrada: '08:30', salida: '18:00' }, { entrada: '08:30', salida: '18:00' },
  { entrada: '08:30', salida: '17:00' }, { entrada: '08:30', salida: '17:00' },
  { entrada: '08:30', salida: '14:30' }, null, null,
]
export const HORAS_SEMANA_TALLER = 40
/** Franja con la que sale un día de fin de semana al marcarlo. */
export const FRANJA_FIN_DE_SEMANA: Franja = { entrada: '08:30', salida: '14:30' }

const aMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

export function horasDia(f: Franja | null): number {
  if (!f) return 0
  const span = aMin(f.salida) - aMin(f.entrada)
  if (span <= 0) return 0
  return (span > 360 ? span - 30 : span) / 60
}

export const horasSemana = (d: DiasEditor) => d.reduce((s, f) => s + horasDia(f), 0)

export const fmtHoras = (h: number) => `${Number.isInteger(h) ? h : h.toFixed(1).replace('.', ',')} h`
/** «8:30» (sin el cero de delante), como el resto de la 1.11.0. */
export const fmtHora = (hhmm: string) => hhmm.replace(/^0/, '')

export function fmtFecha(iso: string): string {
  const [a, m, d] = iso.split('-')
  return `${d}/${m}/${a}`
}

export function diaAntes(iso: string): string {
  const f = new Date(`${iso}T00:00:00Z`)
  f.setUTCDate(f.getUTCDate() - 1)
  return f.toISOString().slice(0, 10)
}

/** Hoy en la hora del navegador (el del taller), como «aaaa-mm-dd». */
export function hoyIso(): string {
  const f = new Date()
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`
}

export function diasDeApi(dias: DiaHorario[] | null | undefined): DiasEditor {
  const out: DiasEditor = [null, null, null, null, null, null, null]
  for (const d of dias ?? []) if (d) out[d.dia - 1] = { entrada: d.entrada, salida: d.salida }
  return out
}

export function diasParaApi(d: DiasEditor): DiaHorario[] {
  return d.flatMap((f, i) => (f ? [{ dia: i + 1, entrada: f.entrada, salida: f.salida }] : []))
}

/** Días agrupados por franjas seguidas: «L–M 8:30–18:00 · X 8:30–13:00 · J 8:30–17:00 · V 8:30–14:30». */
export function resumenDias(d: DiasEditor): string {
  const grupos: { ini: number; fin: number; f: Franja }[] = []
  d.forEach((f, i) => {
    if (!f) return
    const g = grupos[grupos.length - 1]
    if (g && g.fin === i - 1 && g.f.entrada === f.entrada && g.f.salida === f.salida) g.fin = i
    else grupos.push({ ini: i, fin: i, f })
  })
  return grupos
    .map((g) => `${g.ini === g.fin ? CORTO_DIA[g.ini] : `${CORTO_DIA[g.ini]}–${CORTO_DIA[g.fin]}`} ${fmtHora(g.f.entrada)}–${fmtHora(g.f.salida)}`)
    .join(' · ')
}

/** Etiqueta de la tabla: si todos los días que trabaja son seguidos y con la misma franja, el resumen; si no, las horas. */
export function etiquetaHorario(d: DiasEditor): string {
  const resumen = resumenDias(d)
  return resumen.includes(' · ') ? `Horario propio · ${fmtHoras(horasSemana(d))}` : resumen
}

/** El periodo que vale en esa fecha (la lista viene del más nuevo al más viejo, pero no hace falta que lo esté). */
export function periodoEn(periodos: PeriodoHorario[], fecha: string): PeriodoHorario | null {
  return periodos.filter((p) => p.desde <= fecha).sort((a, b) => b.desde.localeCompare(a.desde))[0] ?? null
}

export function errorHorario({ desde, propio, dias }: { desde: string; propio: boolean; dias: DiasEditor }): string | null {
  if (!desde) return 'Pon desde qué día vale.'
  if (!propio) return null
  if (dias.every((f) => f === null)) return 'Marca al menos un día de trabajo, o elige «Como el taller».'
  const mal = dias.flatMap((f, i) => (f && aMin(f.salida) <= aMin(f.entrada) ? [NOMBRES_DIA[i]] : []))
  if (mal.length > 0) return `La salida tiene que ser posterior a la entrada: ${mal.join(', ')}.`
  return null
}
