import { describe, expect, it } from 'vitest'
import { resumen } from '../test/fabrica'
import {
  agruparPorImei, cabeceraTrabajo, movilDe, ordenarPorActividad, piezasResumen, resumenTipos, textoCopiarTrabajos, textoDesglose, textoPiezas, trabajosDe,
} from './grupoImei'

const rr = (idRep: string, extra = {}) => resumen({ idRep, imei: '111111111111111', modelo: null, cliente: null, ...extra })

describe('grupoImei (calco de GrupoImei)', () => {
  it('cuenta por tipo según el prefijo', () => {
    const [g] = agruparPorImei([rr('R20260630_1'), rr('G20260630_1'), rr('G20260630_2'), rr('P20260630_1')])
    expect(g.countRep).toBe(1)
    expect(g.countGlass).toBe(2)
    expect(g.countPul).toBe(1)
  })
  it('resumen omite los tipos a cero y va en orden Rep · Glass · Pul', () => {
    expect(resumenTipos(agruparPorImei([rr('R20260630_1'), rr('R20260630_2')])[0])).toBe('2 Rep')
    expect(resumenTipos(agruparPorImei([rr('P20260630_1'), rr('R20260630_1'), rr('G20260630_1')])[0])).toBe('1 Rep · 1 Glass · 1 Pul')
    expect(resumenTipos(agruparPorImei([rr('G20260630_1')])[0])).toBe('1 Glass')
  })
  it('modelo, observación y cliente son el primer valor no vacío; fechas mínima de asignación y máxima de fin; incidencias abiertas', () => {
    const [g] = agruparPorImei([
      rr('R1', { modelo: '', fechaAsig: '2026-09-11T07:00:00', fechaFin: '2026-09-11T08:00:00', esIncidencia: true, esResuelto: false, telefonoUpdatedAt: '2026-09-01T00:00:00' }),
      rr('R2', { modelo: '13mini', observacionTelefono: 'rayado', cliente: 'WEB', fechaAsig: '2026-09-10T07:00:00', fechaFin: '2026-09-12T08:00:00', esIncidencia: true, esResuelto: true }),
      rr('P1', { fechaAsig: '2026-09-12T07:00:00', fechaFin: null }),
    ])
    expect(g.imei).toBe('111111111111111')
    expect(g.modelo).toBe('13mini')
    expect(g.observacion).toBe('rayado')
    expect(g.cliente).toBe('WEB')
    expect(g.fechaMasAntigua).toBe('2026-09-10T07:00:00')
    expect(g.fechaMasReciente).toBe('2026-09-12T08:00:00')
    expect(g.incAbiertas).toBe(1)
    expect(g.telefonoUpdatedAt).toBe('2026-09-01T00:00:00')
    expect(g.trabajos).toHaveLength(3)
  })
  it('el cliente del grupo es el actual del teléfono, no el guardado en cada trabajo (0.9.8)', () => {
    const [g] = agruparPorImei([
      rr('R1', { cliente: 'Incidencias A', clienteTelefono: 'WEB' }),
      rr('R2', { cliente: null, clienteTelefono: 'WEB' }),
    ])
    expect(g.cliente).toBe('WEB')
  })
  it('un grupo por IMEI en orden de aparición, y ordenarPorActividad pone la más reciente arriba y las sin fecha al final', () => {
    const grupos = agruparPorImei([
      resumen({ idRep: 'R1', imei: '111111111111111', fechaFin: '2026-09-01T00:00:00' }),
      resumen({ idRep: 'R2', imei: '222222222222222', fechaFin: '2026-09-05T00:00:00' }),
      resumen({ idRep: 'R3', imei: '111111111111111', fechaFin: '2026-09-03T00:00:00' }),
      resumen({ idRep: 'P9', imei: '333333333333333', fechaFin: null }),
    ])
    expect(grupos.map((g) => g.imei)).toEqual(['111111111111111', '222222222222222', '333333333333333'])
    expect(ordenarPorActividad(grupos).map((g) => g.imei)).toEqual(['222222222222222', '111111111111111', '333333333333333'])
  })
  it('1.10.0: cuenta trabajos, no filas: una reparación con dos piezas es «1 Rep»', () => {
    const [g] = agruparPorImei([
      rr('R20261202_3', { tipoComponente: 'lcdi13' }),
      rr('R20261202_3', { tipoComponente: 'bati13' }),
      rr('G20261203_1'),
    ])
    expect(g.countRep).toBe(1)
    expect(g.countGlass).toBe(1)
    expect(resumenTipos(g)).toBe('1 Rep · 1 Glass')
  })
})

describe('el móvil del grupo (0.9.21)', () => {
  it('modelo, capacidad y color: el primero no vacío de cada uno, aunque vengan de trabajos distintos', () => {
    const trabajos = [
      rr('R1', { modelo: '13', capacidad: null, color: null }),
      rr('G1', { modelo: '13', capacidad: '128GB', color: 'Azul' }),
      rr('P1', { modelo: null, capacidad: '128GB', color: 'Rojo' }),
    ]
    expect(movilDe(trabajos)).toEqual({ modelo: '13', capacidad: '128GB', color: 'Azul', esEsim: false })
    const [g] = agruparPorImei(trabajos)
    expect([g.modelo, g.capacidad, g.color]).toEqual(['13', '128GB', 'Azul'])
    expect(movilDe([rr('R1')])).toEqual({ modelo: '', capacidad: null, color: null, esEsim: false })
  })

  it('0.9.24: es eSIM si lo es en alguno de sus trabajos (una lista que no pudo leer NSYS trae false)', () => {
    const trabajos = [rr('R1', { modelo: '14' }), rr('G1', { modelo: '14', capacidad: '256GB', esEsim: true })]
    expect(movilDe(trabajos).esEsim).toBe(true)
    expect(agruparPorImei(trabajos)[0].esEsim).toBe(true)
    expect(movilDe([rr('R1', { modelo: '14' })]).esEsim).toBe(false)
  })
})

describe('componentes del grupo (1.10.0)', () => {
  // Fechas en UTC (como las manda el servidor); a las 09:00 UTC sigue siendo el mismo día en Madrid.
  const g14 = () => agruparPorImei([
    rr('G20261211_2', { fechaAsig: '2026-12-11T09:00:00', nombreTecnico: 'Técnico C' }),
    rr('R20261209_1', { fechaAsig: '2026-12-09T09:00:00', nombreTecnico: 'Técnico A', tipoComponente: 'lcdi14pro', esReutilizado: true }),
    rr('R20261128_7', { fechaAsig: '2026-11-28T09:00:00', nombreTecnico: 'Técnico B', tipoComponente: 'lcdi14pro' }),
  ])[0]

  it('trabajosDe junta las filas de una reparación y ordena por asignación (sin fecha al final)', () => {
    const [g] = agruparPorImei([
      rr('P1', { fechaAsig: null, nombreTecnico: 'Técnico D' }),
      rr('R2', { fechaAsig: '2026-12-10T09:00:00', tipoComponente: 'lcdi15', nombreTecnico: 'Técnico A' }),
      rr('R2', { fechaAsig: '2026-12-10T09:00:00', tipoComponente: 'bati15', nombreTecnico: 'Técnico A', esIncidencia: true, esResuelto: false }),
      rr('G1', { fechaAsig: '2026-12-01T09:00:00', nombreTecnico: 'Técnico C' }),
    ])
    const ts = trabajosDe(g)
    expect(ts.map((t) => t.idRep)).toEqual(['G1', 'R2', 'P1'])
    expect(ts[1]).toEqual({
      idRep: 'R2', tipo: 'REPARACION', fechaAsig: '2026-12-10T09:00:00', tecnico: 'Técnico A', incidenciaAbierta: true,
      piezas: [{ tipo: 'lcdi15', reutilizada: false, nota: null }, { tipo: 'bati15', reutilizada: false, nota: null }],
    })
    expect(ts[0].piezas).toEqual([])
  })

  it('piezasResumen: repetidas con «×N», la reutilizada aparte, en orden de asignación', () => {
    const [g] = agruparPorImei([
      rr('R2', { fechaAsig: '2026-12-02T09:00:00', tipoComponente: 'bati13' }),
      rr('R1', { fechaAsig: '2026-12-01T09:00:00', tipoComponente: 'bati13' }),
      rr('R3', { fechaAsig: '2026-12-03T09:00:00', tipoComponente: 'bati13', esReutilizado: true }),
    ])
    expect(piezasResumen(g)).toEqual([
      { tipo: 'bati13', reutilizada: false, veces: 2 },
      { tipo: 'bati13', reutilizada: true, veces: 1 },
    ])
    expect(textoPiezas(g)).toBe('bati13 ×2, bati13 (reut.)')
    expect(textoPiezas(g14())).toBe('lcdi14pro, lcdi14pro (reut.)')
  })

  it('textoPiezas: «sin piezas» si hay reparaciones sin ninguna; vacío si no hay reparaciones', () => {
    expect(textoPiezas(agruparPorImei([rr('R1'), rr('P1')])[0])).toBe('sin piezas')
    expect(textoPiezas(agruparPorImei([rr('G1'), rr('P1')])[0])).toBe('')
  })

  it('textoDesglose: un bloque por trabajo, con piezas solo en las reparaciones', () => {
    expect(textoDesglose(g14())).toBe([
      'Reparación · 28/11/2026 · Técnico B',
      '   lcdi14pro',
      'Reparación · 09/12/2026 · Técnico A',
      '   lcdi14pro (reutilizada)',
      'Glass · 11/12/2026 · Técnico C',
    ].join('\n'))
  })

  it('textoDesglose: incidencia abierta, «otro» con su descripción y reparación sin piezas', () => {
    const [g] = agruparPorImei([
      rr('R1', { fechaAsig: '2026-12-04T09:00:00', nombreTecnico: 'Técnico A', tipoComponente: 'otroi13mini', observaciones: 'tornillos inferiores' }),
      rr('R2', { fechaAsig: '2026-12-05T09:00:00', nombreTecnico: 'Técnico B', tipoComponente: 'bati13mini', observaciones: 'nota que no se enseña' }),
      rr('R3', { fechaAsig: '2026-12-06T09:00:00', nombreTecnico: 'Técnico A', esIncidencia: true, esResuelto: false }),
    ])
    expect(textoDesglose(g)).toBe([
      'Reparación · 04/12/2026 · Técnico A',
      '   otroi13mini — «tornillos inferiores»',
      'Reparación · 05/12/2026 · Técnico B',
      '   bati13mini',
      'Reparación · 06/12/2026 · Técnico A · incidencia abierta',
      '   sin piezas',
    ].join('\n'))
  })

  it('textoCopiarTrabajos: recuento y, si hay segunda línea, « — » y las piezas', () => {
    expect(textoCopiarTrabajos(g14())).toBe('2 Rep · 1 Glass — lcdi14pro, lcdi14pro (reut.)')
    expect(textoCopiarTrabajos(agruparPorImei([rr('R1')])[0])).toBe('1 Rep — sin piezas')
    expect(textoCopiarTrabajos(agruparPorImei([rr('G1')])[0])).toBe('1 Glass')
  })

  it('las piezas solo se cuentan en reparaciones: una fila de Glass con tipoComponente se ignora', () => {
    const [g] = agruparPorImei([
      rr('R1', { fechaAsig: '2026-12-01T09:00:00', tipoComponente: 'lcdi15' }),
      rr('G1', { fechaAsig: '2026-12-02T09:00:00', tipoComponente: 'lcdi15' }),
    ])
    expect(piezasResumen(g)).toEqual([{ tipo: 'lcdi15', reutilizada: false, veces: 1 }])
    expect(textoPiezas(g)).toBe('lcdi15')
    expect(trabajosDe(g).find((t) => t.idRep === 'G1')?.piezas).toEqual([])
  })

  it('cabeceraTrabajo sin técnico no deja « · » colgando', () => {
    const [g] = agruparPorImei([rr('G1', { fechaAsig: '2026-12-05T09:00:00', nombreTecnico: '' })])
    expect(cabeceraTrabajo(trabajosDe(g)[0])).toBe('Glass · 05/12/2026')
  })
})
