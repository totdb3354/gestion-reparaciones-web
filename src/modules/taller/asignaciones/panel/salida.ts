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

/** Horas con coma y sin ceros de más: «9», «0,5», «9,25» (los horarios van de cuarto en cuarto). */
export const formatearHoras = (h: number) => `${Math.round(h * 100) / 100}`.replace('.', ',')

export const fechaCorta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
export const fechaLarga = (iso: string) => `${DIAS[new Date(`${iso}T12:00:00`).getDay()]} ${fechaCorta(iso)}`

/** Opciones del combo «Sale a las»: en punto y y media, desde la primera que deja al menos 30 min tras la entrada hasta las
 *  21:00, con las horas que salen. Su salida normal y las de `otras` (la ya marcada hoy, la elegida) están siempre, en su
 *  sitio, aunque no caigan en ellas (14:15): así el combo nunca se abre vacío. */
export function opcionesHora(entrada: string, salidaNormal: string, ...otras: (string | null | undefined)[]): OpcionCombo[] {
  const minutos = new Set([aMin(salidaNormal)])
  for (const h of otras) if (h) minutos.add(aMin(h))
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

/** El domingo de la semana de `iso`, `semanas` después. */
function domingoDe(iso: string, semanas = 0): string {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7) + 7 * semanas)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** «Hasta el…» de partida: su último día laborable de esta semana (hasta el domingo), sin hoy; si no queda ninguno (los
 *  viernes), el último de la semana siguiente; si tampoco, el próximo de la lista; null si no tiene ninguno después de hoy. */
export function hastaPorDefecto(v: VistaSalidas): string | null {
  const despues = v.dias.map((d) => d.fecha).filter((f) => f > v.hoy)
  const ultimoHasta = (fin: string) => despues.filter((f) => f <= fin).at(-1)
  return ultimoHasta(domingoDe(v.hoy)) ?? ultimoHasta(domingoDe(v.hoy, 1)) ?? despues[0] ?? null
}

/** Hasta tantas fechas se nombran una a una; desde ahí, cuántas y de cuál a cuál. */
const MAX_FECHAS = 7
/** Lo que sale de `dias` (marcar y saltar) dice «laborables»: el rango pasa por fines de semana y festivos que no cuentan. Lo
 *  marcado no lo dice: un día marcado puede haber pasado a festivo. */
const LABORABLES = 'días laborables'
const enBloque = (f: string[], dias = 'días') => {
  if (f.length <= MAX_FECHAS) return null
  const orden = [...f].sort()
  return `${f.length} ${dias}, del ${fechaCorta(orden[0])} al ${fechaCorta(orden.at(-1)!)}`
}
/** «28/12, 29/12» o «23 días, del 28/12 al 28/01». */
export const fechas = (f: string[]) => enBloque(f) ?? f.map(fechaCorta).join(', ')
/** Lo mismo dentro de una frase: «el 28/12, 29/12» o «23 días, del 28/12 al 28/01». */
export const elFechas = (f: string[]) => enBloque(f) ?? `el ${fechas(f)}`

/** Con la cuenta delante: «2 días: 28/12, 29/12» o «23 días, del 28/12 al 28/01». */
export const textoDias = (f: string[]) => enBloque(f) ?? `${f.length} día${f.length > 1 ? 's' : ''}: ${fechas(f)}`

/** Aviso al guardar: los días marcados y los que vuelven a su salida normal. */
export function textoGuardado(p: Plan, salida: string): string {
  if (!p.poner.length) return 'Guardado: vuelve a su salida normal'
  const hora = `hasta las ${horaCorta(salida)}`
  const bloque = enBloque(p.poner, LABORABLES)
  const vuelven = p.quitar.length ? `; vuelve a su salida normal ${elFechas(p.quitar)}` : ''
  return `Guardado: ${bloque ? `${bloque}, ${hora}` : `${hora} ${elFechas(p.poner)}`}${vuelven}`
}

/** Líneas del resumen de la ventana. */
export function lineasResumen(p: Plan, salida: string): string[] {
  const out: string[] = []
  const n = p.poner.length
  const bloque = enBloque(p.poner, LABORABLES)
  if (bloque) out.push(`Se marcarán ${bloque}, hasta las ${horaCorta(salida)}.`)
  else if (n) out.push(`Se marcará${n > 1 ? 'n' : ''} ${n} día${n > 1 ? 's' : ''} hasta las ${horaCorta(salida)}: ${p.poner.map(fechaCorta).join(', ')}.`)
  if (p.quitar.length) out.push(`Vuelve${p.quitar.length > 1 ? 'n' : ''} a su salida normal: ${fechas(p.quitar)}.`)
  if (!n && !p.quitar.length) out.push('No cambia nada.')
  const saltados = enBloque(p.saltados.map((s) => s.fecha), LABORABLES)
  if (saltados) out.push(`No se marcan ${saltados}: entra a esa hora o más tarde.`)
  else for (const s of p.saltados) out.push(`No se marca el ${fechaCorta(s.fecha)}: entra a las ${horaCorta(s.entrada)}.`)
  return out
}
