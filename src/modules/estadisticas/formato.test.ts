import { describe, expect, it } from 'vitest'
import { kpi, periodo } from './test/datos'
import { avisoPeriodo, fechaLarga, fmt, fmtPct, haceCuanto, losMismos, ritmo, telefonosConExtra } from './formato'

describe('formato de Estadísticas (1.15.0)', () => {
  it('números en castellano y guion para lo que no hay', () => {
    expect(fmt(15.14)).toBe('15,1')
    expect(fmt(1.5, 2)).toBe('1,50')
    expect(fmt(null)).toBe('–')
    expect(fmt(Number.NaN)).toBe('–')
    expect(fmtPct(33.3)).toBe('+33 %')
    expect(fmtPct(-27)).toBe('−27 %')
  })
  it('lo que redondea a cero no lleva signo y el menos es uno solo', () => {
    expect(fmt(-0.04)).toBe('0,0')
    expect(fmt(-1.5)).toBe('−1,5')
    expect(fmtPct(-0.3)).toBe('0 %')
    expect(fmtPct(0.3)).toBe('0 %')
  })
  it('el ritmo lleva guion por debajo del volumen mínimo', () => {
    expect(ritmo(kpi({ jornadas: 1.5, puntosPorJornada: 15 }), 2)).toBe('–')
    expect(ritmo(kpi({ jornadas: 2, puntosPorJornada: 15 }), 2)).toBe('15,0')
  })
  it('teléfonos con los de horas extra entre paréntesis', () => {
    expect(telefonosConExtra(kpi({ telefonosTotal: 34, telefonosExtra: 5 }))).toBe('34 (5)')
    expect(telefonosConExtra(kpi({ telefonosTotal: 34, telefonosExtra: 0 }))).toBe('34')
  })
  it('fechas y días de la semana', () => {
    expect(fechaLarga('2026-12-15')).toBe('martes 15 de diciembre')
    expect(losMismos('2026-12-15', 7)).toBe('los 7 martes anteriores')
    expect(losMismos('2026-12-15', 1, '12:40')).toBe('el martes anterior hasta las 12:40')
    expect(haceCuanto('2026-12-14', '2026-12-15')).toBe('ayer')
    expect(haceCuanto('2026-12-11', '2026-12-15')).toBe('hace 4 días')
  })
  it('aviso de festivo, en curso o incompleto', () => {
    expect(avisoPeriodo(periodo({ festivos: [{ fecha: '2026-12-08', nombre: 'Inmaculada Concepcion' }], laborables: 4 })))
      .toBe('Este periodo incluye un festivo (martes 8 de diciembre, Inmaculada Concepcion): 4 días laborables.')
    expect(avisoPeriodo(periodo({ enCurso: true, tipo: 'semana' }))).toBe('Este periodo está en curso.')
    expect(avisoPeriodo(periodo({ enCurso: true, tipo: 'ult6m' }))).toBeNull()
    expect(avisoPeriodo(periodo({ enCurso: true, tipo: 'ult7' }))).toBeNull()
    expect(avisoPeriodo(periodo({}))).toBeNull()
  })
})
