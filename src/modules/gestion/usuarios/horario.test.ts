import { describe, expect, it } from 'vitest'
import type { PeriodoHorario } from '@/shared/api/client'
import {
  HORARIO_TALLER, diaAntes, diasDeApi, diasParaApi, errorHorario, etiquetaHorario, fmtFecha, fmtHoras, horasDia, horasSemana,
  periodoEn, resumenDias, type DiasEditor,
} from './horario'

const M = { entrada: '08:30', salida: '14:30' }
const MANANA: DiasEditor = [M, M, M, M, M, null, null]

describe('horario (1.11.0)', () => {
  it('horas del día: salida − entrada, y media hora menos si pasa de 6 h', () => {
    expect(horasDia({ entrada: '08:30', salida: '18:00' })).toBe(9)
    expect(horasDia({ entrada: '08:30', salida: '17:00' })).toBe(8)
    expect(horasDia({ entrada: '08:30', salida: '14:30' })).toBe(6)
    expect(horasDia({ entrada: '08:00', salida: '15:00' })).toBe(6.5)
    expect(horasDia({ entrada: '14:30', salida: '08:30' })).toBe(0)
    expect(horasDia(null)).toBe(0)
    expect(horasSemana(HORARIO_TALLER)).toBe(40)
    expect(horasSemana(MANANA)).toBe(30)
    expect(fmtHoras(6)).toBe('6 h')
    expect(fmtHoras(36.5)).toBe('36,5 h')
  })
  it('etiqueta: días seguidos con la misma franja → «L–V 8:30–14:30»; si no, horas de la semana', () => {
    expect(etiquetaHorario(MANANA)).toBe('L–V 8:30–14:30')
    expect(etiquetaHorario([null, null, M, null, null, null, null])).toBe('X 8:30–14:30')
    expect(etiquetaHorario([M, null, M, null, null, null, null])).toBe('Horario propio · 12 h')
  })
  it('resumen por franjas seguidas', () => {
    const X = { entrada: '08:30', salida: '13:00' }
    expect(resumenDias([M, M, X, M, M, null, null])).toBe('L–M 8:30–14:30 · X 8:30–13:00 · J–V 8:30–14:30')
  })
  it('fechas', () => {
    expect(fmtFecha('2026-09-01')).toBe('01/09/2026')
    expect(diaAntes('2026-11-01')).toBe('2026-10-31')
    expect(diaAntes('2027-01-01')).toBe('2026-12-31')
  })
  it('de la API y a la API', () => {
    const api = [{ dia: 1, entrada: '08:30', salida: '14:30' }, { dia: 5, entrada: '08:30', salida: '14:30' }]
    const d = diasDeApi(api)
    expect(d).toEqual([M, null, null, null, M, null, null])
    expect(diasParaApi(d)).toEqual(api)
    expect(diasDeApi(null)).toEqual([null, null, null, null, null, null, null])
  })
  it('el periodo de una fecha: el de «desde» más reciente que no la pase', () => {
    const ps: PeriodoHorario[] = [
      { desde: '2026-11-01', hasta: null, taller: true, dias: [] },
      { desde: '2026-09-01', hasta: '2026-10-31', taller: false, dias: [] },
    ]
    expect(periodoEn(ps, '2026-08-31')).toBeNull()
    expect(periodoEn(ps, '2026-09-01')?.desde).toBe('2026-09-01')
    expect(periodoEn(ps, '2026-12-15')?.desde).toBe('2026-11-01')
  })
  it('errores del editor', () => {
    expect(errorHorario({ desde: '', propio: false, dias: HORARIO_TALLER })).toBe('Pon desde qué día vale.')
    expect(errorHorario({ desde: '2026-12-15', propio: false, dias: [] })).toBeNull()
    expect(errorHorario({ desde: '2026-12-15', propio: true, dias: [null, null, null, null, null, null, null] }))
      .toBe('Marca al menos un día de trabajo, o elige «Como el taller».')
    expect(errorHorario({ desde: '2026-12-15', propio: true, dias: [M, { entrada: '14:30', salida: '08:00' }, null, null, null, null, null] }))
      .toBe('La salida tiene que ser posterior a la entrada: Martes.')
    expect(errorHorario({ desde: '2026-12-15', propio: true, dias: MANANA })).toBeNull()
  })
})
