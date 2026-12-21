import { describe, expect, it } from 'vitest'
import { visto } from '../test/fabrica'
import { CRITERIOS_MOVILES, ordenarComoTabla, ordenDeColumna } from './ordenMoviles'

const a = visto({ imeiSn: '350000000000003', dias: 2, ubicacion: 'Caja 10' })
const b = visto({ imeiSn: '350000000000001', dias: null, ubicacion: 'Caja 2' })
const c = visto({ imeiSn: '350000000000002', dias: 9, ubicacion: null })
const imeis = (xs: { imeiSn: string }[]) => xs.map((m) => m.imeiSn)

describe('ordenarComoTabla (el orden de la tabla de móviles, para las tarjetas del móvil)', () => {
  it('sin orden, o con una columna que no existe, tal cual', () => {
    expect(imeis(ordenarComoTabla([a, b, c], []))).toEqual([a.imeiSn, b.imeiSn, c.imeiSn])
    expect(imeis(ordenarComoTabla([a, b, c], [{ id: 'nada', desc: false }]))).toEqual([a.imeiSn, b.imeiSn, c.imeiSn])
  })

  it('por IMEI, en los dos sentidos', () => {
    expect(imeis(ordenarComoTabla([a, b, c], [{ id: 'imei', desc: false }]))).toEqual([b.imeiSn, c.imeiSn, a.imeiSn])
    expect(imeis(ordenarComoTabla([a, b, c], [{ id: 'imei', desc: true }]))).toEqual([a.imeiSn, c.imeiSn, b.imeiSn])
  })

  it('por días: lo vacío va al final en los dos sentidos', () => {
    expect(imeis(ordenarComoTabla([a, b, c], [{ id: 'dias', desc: true }]))).toEqual([c.imeiSn, a.imeiSn, b.imeiSn])
    expect(imeis(ordenarComoTabla([a, b, c], [{ id: 'dias', desc: false }]))).toEqual([a.imeiSn, c.imeiSn, b.imeiSn])
  })

  it('por ubicación: los números como números y sin ubicación al final', () => {
    expect(imeis(ordenarComoTabla([a, b, c], [{ id: 'ubicacion', desc: false }]))).toEqual([b.imeiSn, a.imeiSn, c.imeiSn])
  })

  it('ordenDeColumna: con el primer sentido de la columna (Días, de mayor a menor); vacío, el orden de siempre', () => {
    expect(CRITERIOS_MOVILES.dias.descPrimero).toBe(true)
    expect(ordenDeColumna('dias')).toEqual([{ id: 'dias', desc: true }])
    expect(ordenDeColumna('imei')).toEqual([{ id: 'imei', desc: false }])
    expect(ordenDeColumna('')).toEqual([])
  })
})
