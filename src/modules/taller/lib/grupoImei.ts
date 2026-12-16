import type { ReparacionResumen } from '@/shared/api/client'
import { formatear } from '@/shared/lib/fechas'
import { TIPO_TRABAJO, tipoDe, type TipoTrabajo } from '@/shared/lib/tipoTrabajo'

/** Calco de GrupoImei: un grupo por IMEI con los trabajos de los tres tipos (R/G/P). */
export type GrupoImei = {
  imei: string
  modelo: string
  /** 0.9.21: la capacidad y el color de NSYS del IMEI (null fuera de NSYS). */
  capacidad: string | null
  color: string | null
  /** 0.9.24: si NSYS dice que es eSIM (false fuera de NSYS). */
  esEsim: boolean
  observacion: string | null
  cliente: string | null
  fechaMasAntigua: string | null
  fechaMasReciente: string | null
  trabajos: ReparacionResumen[]
  incAbiertas: number
  countRep: number
  countGlass: number
  countPul: number
  telefonoUpdatedAt: string | null
}

const primero = (valores: (string | null | undefined)[]) => valores.find((v) => v && v !== '') ?? null

/** 0.9.21: el móvil de los trabajos de un IMEI: el primer modelo, la primera capacidad y el primer color no vacíos (las tres
 *  listas traen lo mismo del IMEI; si una no pudo leer NSYS, vale lo de otra). 0.9.24: es eSIM si lo es en alguno (una lista
 *  que no pudo leer NSYS trae false). */
export function movilDe(trabajos: ReparacionResumen[]): Pick<GrupoImei, 'modelo' | 'capacidad' | 'color' | 'esEsim'> {
  return {
    modelo: primero(trabajos.map((t) => t.modelo)) ?? '',
    capacidad: primero(trabajos.map((t) => t.capacidad)),
    color: primero(trabajos.map((t) => t.color)),
    esEsim: trabajos.some((t) => t.esEsim),
  }
}

function construir(imei: string, trabajos: ReparacionResumen[]): GrupoImei {
  // 1.10.0: el historial de reparaciones trae una fila por pieza; se cuentan los trabajos (ID distintos), no las filas.
  const ids = { REPARACION: new Set<string>(), GLASS: new Set<string>(), PULIDO: new Set<string>() }
  for (const t of trabajos) ids[tipoDe(t.idRep)].add(t.idRep)
  const countRep = ids.REPARACION.size, countGlass = ids.GLASS.size, countPul = ids.PULIDO.size
  const asignaciones = trabajos.map((t) => t.fechaAsig).filter((f): f is string => !!f)
  const fines = trabajos.map((t) => t.fechaFin).filter((f): f is string => !!f)
  return {
    imei,
    ...movilDe(trabajos),
    observacion: primero(trabajos.map((t) => t.observacionTelefono)),
    // La vista IMEIs es por teléfono: su cliente es el actual (el que cambia «Editar cliente»), no el de cada trabajo.
    cliente: primero(trabajos.map((t) => t.clienteTelefono)),
    fechaMasAntigua: asignaciones.length ? asignaciones.reduce((a, b) => (a < b ? a : b)) : null,
    fechaMasReciente: fines.length ? fines.reduce((a, b) => (a > b ? a : b)) : null,
    trabajos,
    incAbiertas: trabajos.filter((t) => t.esIncidencia && !t.esResuelto).length,
    countRep,
    countGlass,
    countPul,
    telefonoUpdatedAt: trabajos[0]?.telefonoUpdatedAt ?? null,
  }
}

/** Agrupa en orden de primera aparición (LinkedHashMap del JavaFX); ordenar después con ordenarPorActividad. */
export function agruparPorImei(trabajos: ReparacionResumen[]): GrupoImei[] {
  const porImei = new Map<string, ReparacionResumen[]>()
  for (const t of trabajos) {
    const lista = porImei.get(t.imei)
    if (lista) lista.push(t)
    else porImei.set(t.imei, [t])
  }
  return [...porImei].map(([imei, lista]) => construir(imei, lista))
}

/** "2 Rep · 1 Glass · 1 Pul", omitiendo los tipos a cero. */
export function resumenTipos(g: GrupoImei): string {
  const partes: string[] = []
  if (g.countRep > 0) partes.push(`${g.countRep} Rep`)
  if (g.countGlass > 0) partes.push(`${g.countGlass} Glass`)
  if (g.countPul > 0) partes.push(`${g.countPul} Pul`)
  return partes.length ? partes.join(' · ') : '0'
}

/** Actividad más reciente arriba, cuente el tipo que cuente; sin fecha al final. */
export function ordenarPorActividad(grupos: GrupoImei[]): GrupoImei[] {
  return [...grupos].sort((a, b) => {
    if (a.fechaMasReciente === b.fechaMasReciente) return 0
    if (a.fechaMasReciente === null) return 1
    if (b.fechaMasReciente === null) return -1
    return a.fechaMasReciente > b.fechaMasReciente ? -1 : 1
  })
}

// ── 1.10.0: componentes usados (spec 2026-12-15-imeis-componentes) ────────────────────────────────────────────────

/** Una pieza de una reparación: su tipo de componente, si fue reutilizada y, en las «otro…», la descripción que guarda el
 *  formulario en las observaciones de la pieza (en las demás, null). */
export type PiezaTrabajo = { tipo: string; reutilizada: boolean; nota: string | null }

/** Un trabajo del grupo: las filas de pieza de una misma reparación, juntas. */
export type TrabajoDesglose = {
  idRep: string
  tipo: TipoTrabajo
  fechaAsig: string | null
  tecnico: string
  incidenciaAbierta: boolean
  piezas: PiezaTrabajo[]
}

/** Una pieza de la segunda línea de la celda: las iguales (mismo tipo y misma marca de reutilizada) juntas. */
export type PiezaResumen = { tipo: string; reutilizada: boolean; veces: number }

/** Los trabajos del grupo en orden de asignación (sin fecha al final; a igualdad, en el orden en que llegan). */
export function trabajosDe(g: GrupoImei): TrabajoDesglose[] {
  const porId = new Map<string, TrabajoDesglose>()
  for (const t of g.trabajos) {
    let trabajo = porId.get(t.idRep)
    if (!trabajo) {
      trabajo = { idRep: t.idRep, tipo: tipoDe(t.idRep), fechaAsig: t.fechaAsig ?? null, tecnico: t.nombreTecnico ?? '', incidenciaAbierta: false, piezas: [] }
      porId.set(t.idRep, trabajo)
    }
    if (t.esIncidencia && !t.esResuelto) trabajo.incidenciaAbierta = true
    if (t.tipoComponente && trabajo.tipo === 'REPARACION') {
      const esOtro = t.tipoComponente.toLowerCase().startsWith('otro')
      trabajo.piezas.push({ tipo: t.tipoComponente, reutilizada: t.esReutilizado, nota: esOtro && t.observaciones ? t.observaciones : null })
    }
  }
  return [...porId.values()].sort((a, b) => {
    if (a.fechaAsig === b.fechaAsig) return 0
    if (a.fechaAsig === null) return 1
    if (b.fechaAsig === null) return -1
    return a.fechaAsig < b.fechaAsig ? -1 : 1
  })
}

/** Las piezas de todas las reparaciones del grupo, en orden de asignación, con las iguales juntas. */
export function piezasResumen(g: GrupoImei): PiezaResumen[] {
  const lista: PiezaResumen[] = []
  for (const t of trabajosDe(g)) {
    for (const p of t.piezas) {
      const ya = lista.find((x) => x.tipo === p.tipo && x.reutilizada === p.reutilizada)
      if (ya) ya.veces++
      else lista.push({ tipo: p.tipo, reutilizada: p.reutilizada, veces: 1 })
    }
  }
  return lista
}

/** «lcdi14pro», «bati13 ×2», «lcdi14pro (reut.)». */
export function textoPieza(p: PiezaResumen): string {
  return `${p.tipo}${p.veces > 1 ? ` ×${p.veces}` : ''}${p.reutilizada ? ' (reut.)' : ''}`
}

/** La segunda línea en texto: '' si el grupo no tiene reparaciones; «sin piezas» si las tiene y ninguna lleva piezas. */
export function textoPiezas(g: GrupoImei): string {
  if (g.countRep === 0) return ''
  const piezas = piezasResumen(g)
  return piezas.length ? piezas.map(textoPieza).join(', ') : 'sin piezas'
}

/** «Reparación · 10/12/2026 · Técnico A» (+ « · incidencia abierta»). */
export function cabeceraTrabajo(t: TrabajoDesglose): string {
  const fecha = formatear(t.fechaAsig, 'dd/MM/yyyy') || '—'
  const base = [TIPO_TRABAJO[t.tipo].etiqueta, fecha, t.tecnico].filter(Boolean).join(' · ')
  return `${base}${t.incidenciaAbierta ? ' · incidencia abierta' : ''}`
}

/** Las piezas de una reparación: «lcdi13, bati13 (reutilizada)», «otroi13mini — «tornillos»»; sin piezas, «sin piezas». */
export function piezasTrabajo(t: TrabajoDesglose): string {
  if (t.piezas.length === 0) return 'sin piezas'
  return t.piezas.map((p) => `${p.tipo}${p.reutilizada ? ' (reutilizada)' : ''}${p.nota ? ` — «${p.nota}»` : ''}`).join(', ')
}

/** El desglose en texto (ventana «Trabajos de …» y su «Copiar»): un bloque por trabajo; las piezas, sangradas, solo en reparaciones. */
export function textoDesglose(g: GrupoImei): string {
  return trabajosDe(g)
    .map((t) => (t.tipo === 'REPARACION' ? `${cabeceraTrabajo(t)}\n   ${piezasTrabajo(t)}` : cabeceraTrabajo(t)))
    .join('\n')
}

/** «Copiar celda» de Trabajos: lo que se ve, en una línea. */
export function textoCopiarTrabajos(g: GrupoImei): string {
  const piezas = textoPiezas(g)
  return piezas ? `${resumenTipos(g)} — ${piezas}` : resumenTipos(g)
}
