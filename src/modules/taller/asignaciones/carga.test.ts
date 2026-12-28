import { describe, expect, it } from 'vitest'
import type { CargaTecnicosRespuesta } from '@/shared/api/client'
import { desglose, filaCarga } from '../test/fabrica'
import { altoMiniBarra, anchoBarra, cuantosAlta, formatearPct, formatearPuntos, lineasPuntos, textoPuntos, lineaJornada, nivelCarga, ordenarPorCarga, pctTotal, separarAusentes, textoDesglose, textoSinJornada, textoTramo } from './carga'

describe('pctTotal y nivelCarga', () => {
  it('el total del día es lo hecho más lo pendiente y puede pasar de 100', () => {
    expect(pctTotal(filaCarga({ pctHecho: 70, pctPendiente: 45 }))).toBe(115)
  })

  it('los tres niveles son 90 y 70 (calco de colorNivelVivo)', () => {
    expect(nivelCarga(90)).toBe('alta')
    expect(nivelCarga(89.9)).toBe('media')
    expect(nivelCarga(70)).toBe('media')
    expect(nivelCarga(69.9)).toBe('baja')
  })

  it('la barra se satura al 100 aunque la cifra se pase, y sin jornada no pinta nada', () => {
    expect(anchoBarra(115, false)).toBe(100)
    expect(anchoBarra(42.5, false)).toBe(42.5)
    expect(anchoBarra(0, true)).toBe(0)
    expect(formatearPct(42.5)).toBe('43%')
  })
})

describe('ordenarPorCarga', () => {
  const filas: CargaTecnicosRespuesta['pedidos'] = [
    filaCarga({ idTec: 1, nombre: 'Técnico A', pctHecho: 10, pctPendiente: 10 }),
    filaCarga({ idTec: 2, nombre: 'Técnico C', pctHecho: 50, pctPendiente: 45 }),
    filaCarga({ idTec: 3, nombre: 'Técnico B', pctHecho: 30, pctPendiente: 25 }),
  ]

  it('ordena de mayor a menor carga del día', () => {
    expect(ordenarPorCarga(filas).map((f) => f.nombre)).toEqual(['Técnico C', 'Técnico B', 'Técnico A'])
  })

  it('a igualdad de carga desempata por nombre, así la lista no baila entre refrescos', () => {
    const empatadas = filas.map((f) => ({ ...f, pctHecho: 0, pctPendiente: 0 }))
    expect(ordenarPorCarga(empatadas).map((f) => f.nombre)).toEqual(['Técnico A', 'Técnico B', 'Técnico C'])
  })

  it('no toca la lista recibida', () => {
    const copia = [...filas]
    ordenarPorCarga(filas)
    expect(filas).toEqual(copia)
  })
})

describe('textoTramo y textoDesglose', () => {
  it('el tramo omite los ceros y une con punto medio', () => {
    expect(textoTramo(desglose({ normales: 3, chasis: 1, enEsperaPieza: 2 }))).toBe('3 normales · 1 chasis · 2 en espera de pieza')
    expect(textoTramo(desglose({ porCerrar: 4, glass: 5 }))).toBe('4 por cerrar · 5 glass')
    expect(textoTramo(desglose())).toBe('')
  })

  it('los dos tramos se unen con raya, y el vacío se omite', () => {
    const fila = filaCarga({ pendiente: desglose({ normales: 3 }), hecho: desglose({ glass: 1 }) })
    expect(textoDesglose(fila, 'pedidos')).toBe('Pendiente: 3 normales — Hecho hoy: 1 glass')
    expect(textoDesglose(filaCarga({ hecho: desglose({ glass: 1 }) }), 'total')).toBe('Hecho hoy: 1 glass')
  })

  it('sin nada en ninguno de los dos tramos, el texto depende del alcance', () => {
    expect(textoDesglose(filaCarga({}), 'pedidos')).toBe('sin carga de cliente')
    expect(textoDesglose(filaCarga({}), 'total')).toBe('sin carga')
  })
})

describe('pastilla del panel (0.9.20)', () => {
  it('cuantosAlta cuenta los de 90 % o más, sin los que no tienen jornada', () => {
    expect(
      cuantosAlta([
        filaCarga({ idTec: 1, pctHecho: 40, pctPendiente: 50 }), // 90
        filaCarga({ idTec: 2, pctPendiente: 89 }),
        filaCarga({ idTec: 3, pctHecho: 80, pctPendiente: 60 }), // 140
        filaCarga({ idTec: 4, pctPendiente: 95, sinJornada: true }),
      ]),
    ).toBe(2)
  })

  it('altoMiniBarra: proporcional sobre 16 px, saturado y con mínimo de 3', () => {
    expect(altoMiniBarra(filaCarga({ pctHecho: 25, pctPendiente: 25 }))).toBe(8)
    expect(altoMiniBarra(filaCarga({ pctHecho: 100, pctPendiente: 60 }))).toBe(16)
    expect(altoMiniBarra(filaCarga())).toBe(3)
    expect(altoMiniBarra(filaCarga({ pctPendiente: 80, sinJornada: true }))).toBe(3)
  })
})

describe('jornada propia en el panel (1.11.0)', () => {
  it('la línea de jornada solo sale con horario propio y jornada hoy', () => {
    expect(lineaJornada(filaCarga({ horarioPropio: true, horasHoy: 6 }))).toBe('Jornada de hoy: 6 h (horario propio)')
    expect(lineaJornada(filaCarga({ horarioPropio: true, horasHoy: 6.5 }))).toBe('Jornada de hoy: 6,5 h (horario propio)')
    expect(lineaJornada(filaCarga({ horarioPropio: false, horasHoy: 9 }))).toBeNull()
    expect(lineaJornada(filaCarga({ horarioPropio: true, horasHoy: 0, sinJornada: true }))).toBeNull()
  })
  it('con salida marcada, la jornada dice hasta qué hora y quién (también con el horario del taller)', () => {
    expect(lineaJornada(filaCarga({ horarioPropio: true, horasHoy: 9, salidaHoy: '18:00', salidaHoyPor: 'Responsable' })))
      .toBe('Jornada de hoy: 9 h (sale a las 18:00, marcado por Responsable)')
    expect(lineaJornada(filaCarga({ horarioPropio: false, horasHoy: 4, salidaHoy: '12:30', salidaHoyPor: null })))
      .toBe('Jornada de hoy: 4 h (sale a las 12:30)')
  })
  it('las horas salen exactas en cuartos de hora y la hora sin cero delante', () => {
    expect(lineaJornada(filaCarga({ horasHoy: 9.25, salidaHoy: '18:15' }))).toBe('Jornada de hoy: 9,25 h (sale a las 18:15)')
    expect(lineaJornada(filaCarga({ horasHoy: 1, salidaHoy: '09:30' }))).toBe('Jornada de hoy: 1 h (sale a las 9:30)')
    expect(lineaJornada(filaCarga({ horarioPropio: true, horasHoy: 5.75 }))).toBe('Jornada de hoy: 5,75 h (horario propio)')
  })
  it('sin jornada: «no trabaja hoy» con horario propio; «sin jornada hoy» con el del taller', () => {
    expect(textoSinJornada(filaCarga({ sinJornada: true, horarioPropio: true, horasHoy: 0 }))).toBe('no trabaja hoy')
    expect(textoSinJornada(filaCarga({ sinJornada: true, horarioPropio: false, horasHoy: 0 }))).toBe('sin jornada hoy')
  })
})

describe('puntos (solo con RENDIMIENTO)', () => {
  it('formatea con una cifra decimal y coma', () => {
    expect(formatearPuntos(10.84)).toBe('10,8')
    expect(formatearPuntos(17)).toBe('17,0')
  })
  it('sin puntos no hay texto ni líneas', () => {
    expect(textoPuntos(filaCarga())).toBeNull()
    expect(lineasPuntos(filaCarga())).toEqual([])
  })
  it('hechos / su 100 % de hoy, y la burbuja con la estimación y de dónde sale el 100 %', () => {
    const f = filaCarga({ puntosHecho: 10.84, puntosPendiente: 3.1, puntosCien: 19.12, objetivoDia: 19.12, usaMediana: false })
    expect(textoPuntos(f)).toBe('10,8 / 19,1')
    expect(lineasPuntos(f)).toEqual(['Puntos: 10,8 hechos + 3,1 estimados', '100 % = su objetivo de hoy: 19,1 puntos'])
    expect(lineasPuntos({ ...f, puntosCien: 17.5, objetivoDia: null })).toEqual([
      'Puntos: 10,8 hechos + 3,1 estimados', '100 % = su nivel: 17,5 puntos',
    ])
    expect(lineasPuntos({ ...f, puntosCien: 17.5, objetivoDia: null, usaMediana: true })).toEqual([
      'Puntos: 10,8 hechos + 3,1 estimados', '100 % = la mediana del taller: 17,5 puntos',
    ])
  })
})

describe('separarAusentes', () => {
  it('los ausentes van aparte y los presentes siguen ordenados por carga', () => {
    const filas = [filaCarga({ idTec: 1, pctHecho: 10 }), filaCarga({ idTec: 2, ausente: true }), filaCarga({ idTec: 3, pctHecho: 80 })]
    const { presentes, ausentes } = separarAusentes(ordenarPorCarga(filas))
    expect(presentes.map((f) => f.idTec)).toEqual(ordenarPorCarga(filas).filter((f) => !f.ausente).map((f) => f.idTec))
    expect(ausentes.map((f) => f.idTec)).toEqual([2])
  })

  it('los ausentes no cuentan en el 90 %+ aunque llegaran con carga', () => {
    expect(cuantosAlta([filaCarga({ idTec: 1, pctHecho: 95, ausente: true })])).toBe(0)
  })
})
