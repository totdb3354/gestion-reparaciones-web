import { describe, expect, it } from 'vitest'
import { chipAusencia, mesDe, motivoHoy, puedeHoyNoViene, rangoMes, resumenPendiente, semanasDelMes, sumarMes, textoTramo } from './ausencias'

describe('ausencias', () => {
  it('rango del mes para la API', () => {
    expect(rangoMes('2026-12')).toEqual({ desde: '2026-12-01', hasta: '2026-12-31' })
  })

  it('semanas de lunes a domingo, con huecos', () => {
    const s = semanasDelMes('2026-12')          // el 1 es martes
    expect(s[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'])
    expect(s.at(-1)?.[3]).toBe('2026-12-31')    // jueves
  })

  it('etiqueta de la lista: hoy o el próximo tramo', () => {
    expect(chipAusencia({ ausenteHoy: true, ausenciaDesde: '2026-12-18', ausenciaHasta: '2026-12-18' })).toBe('No viene hoy')
    expect(chipAusencia({ ausenteHoy: false, ausenciaDesde: '2026-12-22', ausenciaHasta: '2027-01-05' })).toBe('No viene 22/12 – 05/01')
    expect(chipAusencia({ ausenteHoy: false, ausenciaDesde: '2026-12-22', ausenciaHasta: '2026-12-22' })).toBe('No viene 22/12')
    expect(chipAusencia({ ausenteHoy: false, ausenciaDesde: null, ausenciaHasta: null })).toBeNull()
  })

  it('tramos de la lista «Días marcados»', () => {
    expect(textoTramo({ desde: '2026-12-22', hasta: '2027-01-05', dias: 9 }, '2026-12-18')).toBe('22/12 – 05/01 · 9 días')
    expect(textoTramo({ desde: '2026-12-10', hasta: '2026-12-10', dias: 1 }, '2026-12-18')).toBe('10/12 · 1 día · pasado')
    expect(textoTramo({ desde: '2026-12-18', hasta: '2026-12-18', dias: 1 }, '2026-12-18')).toBe('18/12 · 1 día · hoy')
  })

  it('resumen de lo pendiente', () => {
    expect(resumenPendiente(new Set(['2026-12-22', '2026-12-23']), new Set(['2026-12-17']))).toBe('marcar 2 días · quitar 1')
    expect(resumenPendiente(new Set(['2026-12-22']), new Set())).toBe('marcar 1 día')
    expect(resumenPendiente(new Set(), new Set())).toBe('Sin cambios')
  })

  it('por qué no se puede «Hoy no viene»', () => {
    const base = { ausencias: [], trabajados: [], festivos: [], sinHorario: [], tramos: [], desdeHoy: 0 }
    expect(motivoHoy(base, '2026-12-18')).toBe('Lo marca y lo guarda al momento: sale del reparto de glass de hoy.')
    expect(motivoHoy({ ...base, sinHorario: ['2026-12-18'] }, '2026-12-18')).toBe('Hoy no trabaja según su horario.')
    expect(motivoHoy({ ...base, festivos: ['2026-12-18'] }, '2026-12-18')).toBe('Hoy no trabaja según su horario.')
    expect(motivoHoy({ ...base, ausencias: ['2026-12-18'] }, '2026-12-18')).toBe('Hoy no viene. Para quitarlo, pulsa el 18 y guarda.')
    expect(motivoHoy({ ...base, trabajados: [{ fecha: '2026-12-18', primera: '9:15' }] }, '2026-12-18'))
      .toBe('Hoy ya ha registrado una reparación a las 9:15: sí ha venido.')
  })

  // Más allá del brief: lo que usan el calendario y la ventana.
  it('el botón «Hoy no viene» solo está activo con el primer motivo', () => {
    const base = { ausencias: [], trabajados: [], festivos: [], sinHorario: [], tramos: [], desdeHoy: 0 }
    expect(puedeHoyNoViene(base, '2026-12-18')).toBe(true)
    expect(puedeHoyNoViene({ ...base, ausencias: ['2026-12-18'] }, '2026-12-18')).toBe(false)
    expect(puedeHoyNoViene({ ...base, trabajados: [{ fecha: '2026-12-18', primera: '9:15' }] }, '2026-12-18')).toBe(false)
  })

  it('mes de una fecha y mes siguiente o anterior, cruzando el año', () => {
    expect(mesDe('2026-12-18')).toBe('2026-12')
    expect(sumarMes('2026-12', 1)).toBe('2027-01')
    expect(sumarMes('2027-01', -1)).toBe('2026-12')
    expect(rangoMes('2027-02')).toEqual({ desde: '2027-02-01', hasta: '2027-02-28' })
  })
})
