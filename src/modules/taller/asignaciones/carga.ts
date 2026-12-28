import type { DesgloseCarga, FilaCarga } from '@/shared/api/client'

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

/** "3 normales · 1 chasis · 2 en espera de pieza"; los ceros no se nombran, y un tramo vacío es "". */
export function textoTramo(d: DesgloseCarga): string {
  return ETIQUETAS.filter(([clave]) => d[clave] > 0)
    .map(([clave, etiqueta]) => `${d[clave]} ${etiqueta}`)
    .join(' · ')
}

/** Tooltip de la fila: los dos tramos unidos con raya, omitiendo el que esté vacío. Sin ninguno de los dos, el
 *  texto depende del alcance, porque "sin carga" a secas sería mentira estando en Pedidos (puede tener trabajo
 *  que no es de cliente). */
export function textoDesglose(f: FilaCarga, alcance: Alcance): string {
  const pendiente = textoTramo(f.pendiente)
  const hecho = textoTramo(f.hecho)
  const tramos: string[] = []
  if (pendiente !== '') tramos.push(`Pendiente: ${pendiente}`)
  if (hecho !== '') tramos.push(`Hecho hoy: ${hecho}`)
  if (tramos.length === 0) return alcance === 'pedidos' ? 'sin carga de cliente' : 'sin carga'
  return tramos.join(' — ')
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

/** Línea del tooltip con la jornada de hoy, solo con horario propio y jornada (1.11.0): explica por qué su % es otro. */
export function lineaJornada(f: FilaCarga): string | null {
  if (!f.horarioPropio || f.sinJornada || f.horasHoy <= 0) return null
  const horas = Number.isInteger(f.horasHoy) ? `${f.horasHoy}` : f.horasHoy.toFixed(1).replace('.', ',')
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

/** Separador de los ausentes, en el panel de carga y en la hoja de técnicos del móvil (en pantalla, en mayúsculas por CSS). */
export const TEXTO_NO_VIENEN_HOY = 'No vienen hoy'

/** Pastilla naranja «Ausente» del panel de carga y de la hoja de técnicos del móvil. */
export const CLASES_PASTILLA_AUSENTE = 'rounded-full bg-[#fde4d3] px-2 text-[10.5px] font-bold whitespace-nowrap text-[#9a3412]'

export const TOOLTIP_AUSENTE = 'No viene hoy.\nEl reparto automático de glass no le da nada hoy.\nSe le puede asignar a mano.'
