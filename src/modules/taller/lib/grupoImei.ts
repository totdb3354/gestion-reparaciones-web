import type { ReparacionResumen } from '@/shared/api/client'
import { tipoDe } from '@/shared/lib/tipoTrabajo'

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
