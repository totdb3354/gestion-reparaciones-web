import type { VistaSalidas } from '@/shared/api/client'
import type { OpcionCombo } from '@/shared/ui/ComboNavy'

/** «Sale hoy a las…» (spec 2026-12-28-salida-del-dia §6): lo puro de la ventana. Las reglas son las del servidor
 *  (Salidas.planear); aquí solo sirven para el resumen antes de guardar. El servidor manda. */

export const ULTIMA_SALIDA = '21:00'

export const aMin = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))
export const aHHMM = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
/** «08:30» → «8:30», como el resto del panel. */
export const horaCorta = (h: string) => `${Number(h.slice(0, 2))}:${h.slice(3, 5)}`

/** Horas de una franja con la regla del horario: salida − entrada, menos 30 min si pasa de 6 h. */
export function horas(entrada: string, salida: string): number {
  let d = aMin(salida) - aMin(entrada)
  if (d > 360) d -= 30
  return d / 60
}

export const formatearHoras = (h: number) => (Number.isInteger(h) ? `${h}` : h.toFixed(1).replace('.', ','))

export const fechaCorta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
export const fechaLarga = (iso: string) => `${DIAS[new Date(`${iso}T12:00:00`).getDay()]} ${fechaCorta(iso)}`

/** Opciones del combo «Sale a las»: en punto y y media, desde la primera que deja al menos 30 min tras la entrada hasta las
 *  21:00, con las horas que salen. Su salida normal está siempre, en su sitio, aunque no caiga en ellas (14:15). */
export function opcionesHora(entrada: string, salidaNormal: string): OpcionCombo[] {
  const minutos = new Set([aMin(salidaNormal)])
  for (let m = Math.ceil((aMin(entrada) + 30) / 30) * 30; m <= aMin(ULTIMA_SALIDA); m += 30) minutos.add(m)
  return [...minutos].sort((a, b) => a - b).map((m) => {
    const valor = aHHMM(m)
    const nota = valor === salidaNormal ? 'su salida' : `${formatearHoras(horas(entrada, valor))} h`
    return { valor, etiqueta: `${horaCorta(valor)} · ${nota}`, etiquetaBoton: horaCorta(valor) }
  })
}

export type Plan = { poner: string[]; quitar: string[]; saltados: { fecha: string; entrada: string }[] }

/** Lo que haría «Guardar» (hasta = null: solo hoy), con las mismas reglas que el servidor. */
export function planear(v: VistaSalidas, salida: string, hasta: string | null): Plan {
  const ya = new Map(v.marcadas.map((m) => [m.fecha, m.salida]))
  const dias = v.dias.filter((d) => (hasta === null ? d.fecha === v.hoy : d.fecha >= v.hoy && d.fecha <= hasta))
  const plan: Plan = { poner: [], quitar: [], saltados: [] }
  for (const d of dias) {
    const actual = ya.get(d.fecha)
    if (salida === d.salidaNormal) {
      if (actual) plan.quitar.push(d.fecha)
    } else if (aMin(salida) <= aMin(d.entrada)) {
      plan.saltados.push({ fecha: d.fecha, entrada: d.entrada })
    } else if (actual !== salida) {
      plan.poner.push(d.fecha)
    }
  }
  return plan
}

/** «Hasta el…» de partida: su último día laborable de esta semana (hasta el domingo), sin hoy; si no hay, el último de la
 *  lista; null si no tiene ningún día después de hoy. */
export function hastaPorDefecto(v: VistaSalidas): string | null {
  const despues = v.dias.map((d) => d.fecha).filter((f) => f > v.hoy)
  if (despues.length === 0) return null
  const hoy = new Date(`${v.hoy}T12:00:00`)
  const domingo = new Date(hoy)
  domingo.setDate(hoy.getDate() + ((7 - hoy.getDay()) % 7))
  const fin = `${domingo.getFullYear()}-${String(domingo.getMonth() + 1).padStart(2, '0')}-${String(domingo.getDate()).padStart(2, '0')}`
  const semana = despues.filter((f) => f <= fin)
  return semana.at(-1) ?? despues.at(-1)!
}

/** Líneas del resumen de la ventana. */
export function lineasResumen(p: Plan, salida: string): string[] {
  const out: string[] = []
  const n = p.poner.length
  if (n) out.push(`Se marcará${n > 1 ? 'n' : ''} ${n} día${n > 1 ? 's' : ''} hasta las ${horaCorta(salida)}: ${p.poner.map(fechaCorta).join(', ')}.`)
  if (p.quitar.length) out.push(`Vuelve${p.quitar.length > 1 ? 'n' : ''} a su salida normal: ${p.quitar.map(fechaCorta).join(', ')}.`)
  if (!n && !p.quitar.length) out.push('No cambia nada.')
  for (const s of p.saltados) out.push(`No se marca el ${fechaCorta(s.fecha)}: entra a las ${horaCorta(s.entrada)}.`)
  return out
}
