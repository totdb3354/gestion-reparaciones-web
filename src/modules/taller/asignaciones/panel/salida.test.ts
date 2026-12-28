import { describe, expect, it } from 'vitest'
import type { VistaSalidas } from '@/shared/api/client'
import { elFechas, fechaLarga, fechas, formatearHoras, hastaPorDefecto, horas, lineasResumen, opcionesHora, planear, textoDias, textoGuardado } from './salida'

// Lunes 28/12/2026. De lunes a viernes de 8:30 a 14:30; el miércoles de 15:00 a 21:00; no viene el 31/12; festivo el 01/01.
const VISTA: VistaSalidas = {
  hoy: '2026-12-28',
  entradaHoy: '08:30',
  salidaNormalHoy: '14:30',
  dias: [
    { fecha: '2026-12-28', entrada: '08:30', salidaNormal: '14:30' },
    { fecha: '2026-12-29', entrada: '08:30', salidaNormal: '14:30' },
    { fecha: '2026-12-30', entrada: '15:00', salidaNormal: '21:00' },
    { fecha: '2027-01-04', entrada: '08:30', salidaNormal: '14:30' },
    { fecha: '2027-01-05', entrada: '08:30', salidaNormal: '14:30' },
  ],
  marcadas: [{ fecha: '2026-12-29', salida: '18:00', por: 'Responsable' }],
  saltados: [],
}

describe('salida del día', () => {
  it('horas con la media hora de comida si pasa de 6 h', () => {
    expect(horas('08:30', '18:00')).toBe(9)
    expect(horas('08:30', '14:30')).toBe(6)
    expect(horas('08:30', '12:30')).toBe(4)
    expect(formatearHoras(4.5)).toBe('4,5')
    expect(formatearHoras(9)).toBe('9')
    expect(formatearHoras(0.5)).toBe('0,5')
    expect(formatearHoras(horas('08:15', '18:00'))).toBe('9,25')
    expect(formatearHoras(horas('08:15', '09:00'))).toBe('0,75')
  })

  it('opciones cada 30 min desde la entrada + 30 hasta las 21:00, con su salida marcada', () => {
    const o = opcionesHora('08:30', '14:30')
    expect(o[0]).toMatchObject({ valor: '09:00', etiqueta: '9:00 · 0,5 h', etiquetaBoton: '9:00' })
    expect(o.at(-1)).toMatchObject({ valor: '21:00', etiqueta: '21:00 · 12 h', etiquetaBoton: '21:00' })
    expect(o).toHaveLength(25)
    expect(o.find((x) => x.valor === '14:30')?.etiqueta).toBe('14:30 · su salida')
    expect(o.find((x) => x.valor === '18:00')?.etiqueta).toBe('18:00 · 9 h')
  })

  it('opciones con un horario a y cuarto: siguen en punto y y media, y su salida entra en su sitio', () => {
    const o = opcionesHora('08:15', '14:15')
    const valores = o.map((x) => x.valor)
    expect(o[0]).toMatchObject({ valor: '09:00', etiquetaBoton: '9:00' })
    expect(valores.at(-1)).toBe('21:00')
    expect(valores.slice(valores.indexOf('14:00'), valores.indexOf('14:30') + 1)).toEqual(['14:00', '14:15', '14:30'])
    expect(o.filter((x) => x.etiqueta.includes('su salida'))).toEqual([
      { valor: '14:15', etiqueta: '14:15 · su salida', etiquetaBoton: '14:15' },
    ])
    expect(valores.filter((v) => !/:(00|30)$/.test(v))).toEqual(['14:15'])
    expect(o).toHaveLength(26)
  })

  it('la salida ya marcada hoy entra en su sitio, con sus horas, si no cae en la lista', () => {
    const o = opcionesHora('08:30', '14:30', '12:15')
    const i = o.findIndex((x) => x.valor === '12:15')
    expect(o.slice(i - 1, i + 2).map((x) => x.valor)).toEqual(['12:00', '12:15', '12:30'])
    expect(o[i]).toEqual({ valor: '12:15', etiqueta: '12:15 · 3,75 h', etiquetaBoton: '12:15' })
    expect(o).toHaveLength(26)
    expect(opcionesHora('08:30', '14:30', '18:00')).toEqual(opcionesHora('08:30', '14:30'))
    expect(opcionesHora('08:30', '14:30', null)).toEqual(opcionesHora('08:30', '14:30'))
    // La marcada y la elegida, las dos.
    expect(opcionesHora('08:30', '14:30', '12:15', '16:45').map((x) => x.valor)).toEqual(expect.arrayContaining(['12:15', '16:45']))
  })

  it('solo hoy: pone hoy; su salida normal no pone nada', () => {
    expect(planear(VISTA, '18:00', null)).toEqual({ poner: ['2026-12-28'], quitar: [], saltados: [] })
    expect(planear(VISTA, '14:30', null)).toEqual({ poner: [], quitar: [], saltados: [] })
  })

  it('hasta un día: salta lo que no cuadra, no repite lo que ya está y la normal quita lo marcado', () => {
    expect(planear(VISTA, '13:00', '2027-01-04')).toEqual({
      poner: ['2026-12-28', '2026-12-29', '2027-01-04'], quitar: [], saltados: [{ fecha: '2026-12-30', entrada: '15:00' }],
    })
    expect(planear(VISTA, '18:00', '2026-12-29').poner).toEqual(['2026-12-28'])
    expect(planear(VISTA, '14:30', '2026-12-29')).toEqual({ poner: [], quitar: ['2026-12-29'], saltados: [] })
  })

  it('una salida igual a la entrada de ese día lo salta', () => {
    expect(planear(VISTA, '15:00', '2026-12-30')).toEqual({
      poner: ['2026-12-28', '2026-12-29'], quitar: [], saltados: [{ fecha: '2026-12-30', entrada: '15:00' }],
    })
  })

  it('en un rango, el día cuya salida normal es la elegida no se pone (y se quita si estaba marcado)', () => {
    expect(planear(VISTA, '21:00', '2027-01-04')).toEqual({
      poner: ['2026-12-28', '2026-12-29', '2027-01-04'], quitar: [], saltados: [],
    })
    const marcado = { ...VISTA, marcadas: [{ fecha: '2026-12-30', salida: '19:00', por: null }] }
    expect(planear(marcado, '21:00', '2027-01-04')).toEqual({
      poner: ['2026-12-28', '2026-12-29', '2027-01-04'], quitar: ['2026-12-30'], saltados: [],
    })
  })

  it('«Hasta el…» viene en el último laborable de esta semana', () => {
    expect(hastaPorDefecto(VISTA)).toBe('2026-12-30')
    expect(hastaPorDefecto({ ...VISTA, dias: VISTA.dias.slice(0, 1) })).toBeNull()
    expect(hastaPorDefecto({ ...VISTA, dias: [VISTA.dias[0], VISTA.dias[3]] })).toBe('2027-01-04')
  })

  // Las franjas dan igual aquí: solo cuentan las fechas.
  const con = (hoy: string, ...fechas: string[]): VistaSalidas =>
    ({ ...VISTA, hoy, dias: fechas.map((fecha) => ({ fecha, entrada: '08:30', salidaNormal: '14:30' })) })

  it('«Hasta el…» un viernes viene en el último laborable de la semana siguiente, no en el final de la lista', () => {
    expect(hastaPorDefecto(con('2027-01-15', '2027-01-15', '2027-01-18', '2027-01-19', '2027-01-20', '2027-01-21',
      '2027-01-22', '2027-01-25', '2027-01-29', '2027-02-01', '2027-02-15'))).toBe('2027-01-22')
  })

  it('«Hasta el…» con el viernes festivo viene en el último laborable de esa semana', () => {
    expect(hastaPorDefecto(con('2027-01-11', '2027-01-11', '2027-01-12', '2027-01-14', '2027-01-18', '2027-01-22')))
      .toBe('2027-01-14')
    expect(hastaPorDefecto(con('2027-01-08', '2027-01-08', '2027-01-11', '2027-01-14', '2027-01-18', '2027-01-22')))
      .toBe('2027-01-14')
  })

  it('«Hasta el…» sin días esta semana ni la siguiente viene en el próximo laborable', () => {
    expect(hastaPorDefecto(con('2027-01-15', '2027-01-15', '2027-01-25', '2027-01-26', '2027-02-01'))).toBe('2027-01-25')
  })

  it('resumen y fechas', () => {
    expect(fechaLarga('2026-12-30')).toBe('mié 30/12')
    expect(lineasResumen(planear(VISTA, '13:00', '2027-01-04'), '13:00')).toEqual([
      'Se marcarán 3 días hasta las 13:00: 28/12, 29/12, 04/01.',
      'No se marca el 30/12: entra a las 15:00.',
    ])
    expect(lineasResumen(planear(VISTA, '14:30', '2026-12-29'), '14:30')).toEqual(['Vuelve a su salida normal: 29/12.'])
    expect(lineasResumen(planear(VISTA, '14:30', null), '14:30')).toEqual(['No cambia nada.'])
  })

  it('hasta 7 fechas se nombran; desde 8, cuántas y de cuál a cuál', () => {
    const f = [11, 12, 13, 14, 15, 18, 19, 20].map((d) => `2027-01-${d}`)
    expect(fechas(f.slice(0, 7))).toBe('11/01, 12/01, 13/01, 14/01, 15/01, 18/01, 19/01')
    expect(elFechas(f.slice(0, 2))).toBe('el 11/01, 12/01')
    expect(fechas(f)).toBe('8 días, del 11/01 al 20/01')
    expect(elFechas(f)).toBe('8 días, del 11/01 al 20/01')
    expect(textoDias(f)).toBe('8 días, del 11/01 al 20/01')
    const p = { poner: f, quitar: f, saltados: f.map((fecha) => ({ fecha, entrada: '15:00' })) }
    expect(lineasResumen(p, '13:00')).toEqual([
      'Se marcarán 8 días laborables, del 11/01 al 20/01, hasta las 13:00.',
      'Vuelven a su salida normal: 8 días, del 11/01 al 20/01.',
      'No se marcan 8 días laborables, del 11/01 al 20/01: entra a esa hora o más tarde.',
    ])
    expect(textoGuardado(p, '13:00'))
      .toBe('Guardado: 8 días laborables, del 11/01 al 20/01, hasta las 13:00; vuelve a su salida normal 8 días, del 11/01 al 20/01')
  })
})
