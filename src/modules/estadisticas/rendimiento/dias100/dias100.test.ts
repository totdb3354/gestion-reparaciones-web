import { describe, expect, it } from 'vitest'
import type { MesDias100 } from '@/shared/api/client'
import {
  columnas, conDatos, dias, dm, dma, escala, lecturaTramo, masDias, mesAnteriorA, nombreMes, ordenar, siguienteOrden, subtituloAnterior,
  subtituloMes, textoCorte, textoRacha,
} from './dias100'
import { DATOS_100, PRIMER_DIA, TECNICO_A, TECNICO_B, TECNICO_C } from './test/datos100'

const meses = (...tramos: number[]): MesDias100[] =>
  tramos.map((mejorTramo, i) => ({ mes: `2026-${String(13 - tramos.length + i).padStart(2, '0')}`, mejorTramo, desde: '2026-08-03', hasta: '2026-08-28', objetivo: mejorTramo + 1 }))

describe('Días al 100 %: fechas y textos', () => {
  it('fechas cortas, meses y cambio de año', () => {
    expect(dm('2026-12-05')).toBe('05/12')
    expect(dma('2026-12-05')).toBe('05/12/2026')
    expect(nombreMes('2026-12')).toBe('diciembre')
    expect(masDias('2027-01-01', -1)).toBe('2026-12-31')
    expect(mesAnteriorA('2027-01')).toBe('2026-12')
    expect(dias(1)).toBe('1 día')
    expect(dias(0)).toBe('0 días')
  })
  it('debajo de cada mes, hasta dónde llega', () => {
    expect(subtituloMes(DATOS_100)).toBe('hasta el 28/12')
    expect(subtituloMes({ ...DATOS_100, hoy: '2027-01-01', mes: '2027-01', mesActual: '2027-01' })).toBe('empieza hoy')
    expect(subtituloMes(PRIMER_DIA)).toBe('empieza hoy')
    expect(subtituloAnterior(DATOS_100)).toBe('desde el 16/11')
    expect(subtituloAnterior({ ...DATOS_100, desde: '2026-10-05' })).toBe('mes completo')
    expect(subtituloAnterior({ ...DATOS_100, desde: '2026-12-03' })).toBe('sin histórico')
    expect(subtituloAnterior(PRIMER_DIA)).toBe('sin histórico')
  })
  it('debajo de la racha: desde cuándo, cuándo acabó la última o que no hay', () => {
    expect(textoRacha(TECNICO_A)).toBe('desde el 18/12')
    expect(textoRacha(TECNICO_B)).toBe('acabó el 10/12')
    expect(textoRacha(TECNICO_C)).toBe('sin rachas aún')
  })
  it('qué cortó cada racha', () => {
    expect(textoCorte(TECNICO_A.rachas[0])).toBe('Sigue en curso')
    expect(textoCorte(TECNICO_A.rachas[1])).toBe('El 17/12 se quedó en el 87 % y tenía trabajo')
  })
})

describe('Días al 100 %: ordenar', () => {
  const cols = columnas(DATOS_100)
  const nombres = (orden: Parameters<typeof ordenar>[2]) => ordenar(DATOS_100.tecnicos, cols, orden).map((t) => t.nombre.slice(-1)).join('')
  it('las columnas llevan el nombre de los meses', () => {
    expect(cols.map((c) => c.titulo)).toEqual(['Técnico', 'Actual', 'Récord', 'Diciembre', 'Noviembre', 'Media de diciembre', 'Mejor día'])
  })
  it('sin orden, de la A a la Z; quien no tiene datos, siempre al final', () => {
    expect(nombres(null)).toBe('ABC')
    expect(nombres({ col: 'racha', dir: 'asc' })).toBe('BAC')
    expect(nombres({ col: 'racha', dir: 'desc' })).toBe('ABC')
    expect(nombres({ col: 'anterior', dir: 'desc' })).toBe('BAC')
    expect(nombres({ col: 'nombre', dir: 'desc' })).toBe('CBA')
  })
  it('cada clic: de menor a mayor, de mayor a menor y sin orden; otra columna empieza de nuevo', () => {
    expect(siguienteOrden(null, 'mes')).toEqual({ col: 'mes', dir: 'asc' })
    expect(siguienteOrden({ col: 'mes', dir: 'asc' }, 'mes')).toEqual({ col: 'mes', dir: 'desc' })
    expect(siguienteOrden({ col: 'mes', dir: 'desc' }, 'mes')).toBeNull()
    expect(siguienteOrden({ col: 'mes', dir: 'desc' }, 'media')).toEqual({ col: 'media', dir: 'asc' })
  })
  it('sin nada medido no hay datos', () => {
    expect([TECNICO_A, TECNICO_B, TECNICO_C].map(conDatos)).toEqual([true, true, false])
  })
})

describe('Días al 100 %: mejor tramo', () => {
  it('lo que ha hecho mes a mes', () => {
    expect(lecturaTramo(TECNICO_A.meses)).toBe('Ha subido 0,6 puntos desde octubre; la última subida, en noviembre.')
    expect(lecturaTramo(meses(16, 17.8, 17.8, 17.8))).toBe('No cambia desde octubre: lleva 3 meses en 17,8.')
    expect(lecturaTramo(meses(18, 17))).toBe('Ha bajado 1,0 puntos desde noviembre.')
    expect(lecturaTramo(meses(16, 18, 17))).toBe('Ha subido 1,0 puntos desde octubre.')
    expect(lecturaTramo(meses(17, 17))).toBe('Sigue en 17,0 desde noviembre.')
    expect(lecturaTramo(meses(17, 18, 17))).toBe('Vuelve a 17,0, como en octubre.')
  })
  it('con un solo mes no hay nada que comparar', () => {
    expect(lecturaTramo(TECNICO_B.meses)).toBeNull()
  })
  it('la escala deja aire y marcas redondas', () => {
    const e = escala(TECNICO_A.meses)
    expect(e.marcas).toEqual([16, 18, 20])
    expect(e.y(18)).toBe(50)
    expect(e.y(20)).toBe(0)
  })
})
