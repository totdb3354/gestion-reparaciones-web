import { describe, expect, it } from 'vitest'
import { resumen } from '../test/fabrica'
import { opcionesHistorial } from './opcionesHistorial'

const claves = (o: { clave: string }[]) => o.map((x) => x.clave)
const CERRADA = '2026-09-11T10:00:00'

describe('opcionesHistorial (las mismas que el clic derecho del Historial y del detalle de IMEIs)', () => {
  it('reparación cerrada, con permisos: Editar, Borrar, Corregir cliente y Añadir incidencia', () => {
    expect(opcionesHistorial(resumen({ idRep: 'R20260910_1', fechaFin: CERRADA }), true, true))
      .toEqual([
        { clave: 'editar', texto: 'Editar', grupo: 'trabajo' }, { clave: 'borrar', texto: 'Borrar', grupo: 'trabajo' },
        { clave: 'corregirCliente', texto: 'Corregir cliente', grupo: 'trabajo' }, { clave: 'anadirIncidencia', texto: 'Añadir incidencia', grupo: 'incidencia' },
      ])
  })

  it('glass se edita; pulido no', () => {
    expect(claves(opcionesHistorial(resumen({ idRep: 'G20260912_1' }), true, false))).toEqual(['editar', 'borrar', 'anadirIncidencia'])
    expect(claves(opcionesHistorial(resumen({ idRep: 'P20260913_1' }), true, false))).toEqual(['borrar', 'anadirIncidencia'])
  })

  it('incidencia abierta: Cancelar incidencia; resuelta: ninguna de las dos', () => {
    expect(claves(opcionesHistorial(resumen({ idRep: 'R1', esIncidencia: true }), true, false))).toEqual(['editar', 'borrar', 'cancelarIncidencia'])
    expect(claves(opcionesHistorial(resumen({ idRep: 'R1', esIncidencia: true, esResuelto: true }), true, false))).toEqual(['editar', 'borrar'])
  })

  it('sin permisos de edición: solo Corregir cliente, y solo con el trabajo cerrado', () => {
    expect(claves(opcionesHistorial(resumen({ idRep: 'R1', fechaFin: CERRADA }), false, true))).toEqual(['corregirCliente'])
    expect(claves(opcionesHistorial(resumen({ idRep: 'R1', fechaFin: null }), false, true))).toEqual([])
    expect(claves(opcionesHistorial(resumen({ idRep: 'R1', fechaFin: CERRADA }), false, false))).toEqual([])
  })
})
