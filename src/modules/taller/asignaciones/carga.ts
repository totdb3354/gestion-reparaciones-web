import type { DesgloseCarga, FilaCarga, TareaHecha } from '@/shared/api/client'
import { formatearHoras, horaCorta } from './panel/salida'

/**
 * Lo puro de la ventana "Carga de técnicos" (spec 3a §11): nivel, orden, formato y texto del tooltip. El CÁLCULO
 * de la carga no vive aquí: lo hace el servidor y llega ya masticado (D3). Esto solo decide cómo se pinta.
 */

/** Los dos alcances que vienen en la misma respuesta: "Pedidos" solo cuenta el trabajo de cliente; "Total", todo. */
export type Alcance = 'pedidos' | 'total'

export type NivelCarga = 'alta' | 'media' | 'baja'

/** Lo comprometido del día: lo ya hecho más lo que queda. Puede pasar de 100 (día sobrecargado): la barra se
 *  satura, la cifra no, que es justo el aviso que el supertécnico necesita ver. */
export function pctTotal(f: FilaCarga): number {
  return f.pctHecho + f.pctPendiente
}

/** Calco de colorNivelVivo: 90 y 70 son los dos cortes. */
export function nivelCarga(pct: number): NivelCarga {
  if (pct >= 90) return 'alta'
  if (pct >= 70) return 'media'
  return 'baja'
}

/** Tono vivo del nivel, para la barra de total. */
export const CLASE_BARRA_NIVEL: Record<NivelCarga, string> = {
  alta: 'bg-carga-alta',
  media: 'bg-carga-media',
  baja: 'bg-carga-baja',
}

/** Tono oscuro del nivel, reservado al texto de la cifra. */
export const CLASE_TEXTO_NIVEL: Record<NivelCarga, string> = {
  alta: 'text-carga-alta-texto',
  media: 'text-carga-media-texto',
  baja: 'text-carga-baja-texto',
}

/** Calco de CargaTecnicos.formatearPct: el porcentaje se muestra redondeado a entero. */
export function formatearPct(pct: number): string {
  return `${Math.round(pct)}%`
}

/** Ancho de barra en porcentaje del carril, saturado al 100 %. Sin jornada no se pinta nada: el fin de semana
 *  no se mide carga, así que una barra a medias sería una cifra inventada. */
export function anchoBarra(pct: number, sinJornada: boolean): number {
  if (sinJornada) return 0
  return Math.max(0, Math.min(pct, 100))
}

/**
 * De mayor a menor carga del día. El criterio es `pctTotal` (lo comprometido), no lo pendiente: la ventana
 * responde a "¿a quién le cabe más trabajo hoy?", y a quien ya ha hecho su día no le cabe.
 *
 * El desempate por nombre no es cosmético: el fin de semana TODOS los técnicos están a 0 y empatan, y sin un
 * segundo criterio la lista se reordenaría sola en cada refresco según el orden que trajera el servidor.
 * `idTec` cierra el caso de dos técnicos con el mismo nombre. Devuelve una lista nueva: la de la caché de
 * TanStack no se toca.
 */
export function ordenarPorCarga(filas: FilaCarga[]): FilaCarga[] {
  return [...filas].sort(
    (a, b) => pctTotal(b) - pctTotal(a) || a.nombre.localeCompare(b.nombre, 'es') || a.idTec - b.idTec,
  )
}

/** Orden y etiquetas del desglose, calco de textoTramoDesglose (el plural es fijo, como en el JavaFX). */
const ETIQUETAS: [keyof DesgloseCarga, string][] = [
  ['normales', 'normales'],
  ['chasis', 'chasis'],
  ['porCerrar', 'por cerrar'],
  ['glass', 'glass'],
  ['enEsperaPieza', 'en espera de pieza'],
]

/** «Pendiente» de la burbuja (1.20.0, spec 2026-12-28-salida-del-dia §8.2): una línea por tipo de asignación abierta, sin
 *  ceros, en el orden de siempre. Con la forma de las de «Hecho hoy» que manda el servidor, para pintarlas igual. */
export function lineasPendiente(d: DesgloseCarga): TareaHecha[] {
  return ETIQUETAS.filter(([clave]) => d[clave] > 0).map(([clave, etiqueta]) => ({ tarea: etiqueta, cantidad: d[clave], detalle: null }))
}

/** Técnicos al 90 % o más en el alcance (el contador de la pastilla, spec 0.9.20). Sin jornada no hay porcentaje: no cuenta. */
export function cuantosAlta(filas: FilaCarga[]): number {
  return filas.filter((f) => !f.ausente && !f.sinJornada && nivelCarga(pctTotal(f)) === 'alta').length
}

/** Alto en px de la mini-barra de la pastilla (2 si no viene hoy, gris): el total saturado al 100 %, sobre 16 px, con un mínimo de 3 para que se vea. */
export function altoMiniBarra(f: FilaCarga): number {
  if (f.ausente) return 2
  return Math.max(3, Math.round((anchoBarra(pctTotal(f), f.sinJornada) * 16) / 100))
}

/** Línea del tooltip con la jornada de hoy: con salida marcada (1.20.0), hasta qué hora y quién; si no, solo con horario
 *  propio y jornada (1.11.0): explica por qué su % es otro. */
export function lineaJornada(f: FilaCarga): string | null {
  if (f.sinJornada || f.horasHoy <= 0) return null
  const horas = formatearHoras(f.horasHoy)
  if (f.salidaHoy) {
    return `Jornada de hoy: ${horas} h (sale a las ${horaCorta(f.salidaHoy)}${f.salidaHoyPor ? `, marcado por ${f.salidaHoyPor}` : ''})`
  }
  if (!f.horarioPropio) return null
  return `Jornada de hoy: ${horas} h (horario propio)`
}

/** Texto pequeño sin jornada: con horario propio es que esa persona libra hoy; con el del taller, que el taller no abre. */
export function textoSinJornada(f: FilaCarga): string {
  return f.horarioPropio ? 'no trabaja hoy' : 'sin jornada hoy'
}

/** Puntos con una cifra decimal y coma (carga por puntos, spec 2026-12-17 §12.1). */
export function formatearPuntos(n: number): string {
  return n.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false })
}

/** «hechos / su 100 % de hoy», solo si el servidor mandó los puntos (rol RENDIMIENTO). */
export function textoPuntos(f: FilaCarga): string | null {
  if (f.puntosHecho == null || f.puntosCien == null) return null
  return `${formatearPuntos(f.puntosHecho)} / ${formatearPuntos(f.puntosCien)}`
}

/** Líneas de la burbuja con los puntos: hecho y estimado, y el 100 % con su origen (su objetivo de hoy, su nivel o la mediana del taller). */
export function lineasPuntos(f: FilaCarga): string[] {
  if (f.puntosHecho == null || f.puntosCien == null) return []
  const cien = formatearPuntos(f.puntosCien)
  const origen = f.objetivoDia != null ? `100 % = su objetivo de hoy: ${cien} puntos`
    : f.usaMediana ? `100 % = la mediana del taller: ${cien} puntos`
    : `100 % = su nivel: ${cien} puntos`
  return [`Puntos: ${formatearPuntos(f.puntosHecho)} hechos + ${formatearPuntos(f.puntosPendiente ?? 0)} estimados`, origen]
}

/** Hoy no viene (spec §12.1 y §17): abajo, aparte, para todos los roles. */
export function separarAusentes(filas: FilaCarga[]): { presentes: FilaCarga[]; ausentes: FilaCarga[] } {
  return { presentes: filas.filter((f) => !f.ausente), ausentes: filas.filter((f) => f.ausente) }
}

/** Hoy no viene (spec §12.1 y §17): lo que su burbuja dice bajo la raya. */
export const LINEAS_AUSENTE = ['El reparto automático de glass no le da nada hoy.', 'Se le puede asignar a mano.']

/** Lo de la derecha de la cabecera de la burbuja (1.20.0): el alcance con sus dos % redondeados («Total 65 % · 37 % hecho»),
 *  o por qué hoy no hay: «no viene hoy», o el texto pequeño de la fila sin jornada. */
export function cabeceraBurbuja(f: FilaCarga, alcance: Alcance): string {
  if (f.ausente) return 'no viene hoy'
  if (f.sinJornada) return textoSinJornada(f)
  return `${alcance === 'pedidos' ? 'Pedidos' : 'Total'} ${Math.round(pctTotal(f))} % · ${Math.round(f.pctHecho)} % hecho`
}

/** Bajo la raya de la burbuja (1.20.0): la jornada de hoy y, solo si el servidor mandó los puntos (RENDIMIENTO), sus dos
 *  líneas. El ausente, lo del reparto de glass; sin jornada, nada. */
export function lineasPie(f: FilaCarga): string[] {
  if (f.ausente) return LINEAS_AUSENTE
  if (f.sinJornada) return []
  const jornada = lineaJornada(f)
  return [...(jornada ? [jornada] : []), ...lineasPuntos(f)]
}

/** Separador de los ausentes, en el panel de carga y en la hoja de técnicos del móvil (en pantalla, en mayúsculas por CSS). */
export const TEXTO_NO_VIENEN_HOY = 'No vienen hoy'

/** Pastilla naranja «Ausente» del panel de carga y de la hoja de técnicos del móvil. */
export const CLASES_PASTILLA_AUSENTE = 'rounded-full bg-[#fde4d3] px-2 text-[10.5px] font-bold whitespace-nowrap text-[#9a3412]'
