import { describe, expect, it } from 'vitest'
import { agrupados, detalleEdicion } from '../test/fabrica'
import { estadoInicial, reducir, type AccionFormulario, type DatosEditar, type DatosNuevo, type EstadoFormulario } from './estado'
import { lineasAbiertasIniciales } from './lineasAbiertas'

const datosNuevo = (parcial: Partial<DatosNuevo> = {}): DatosNuevo => ({
  modo: 'nuevo', idAsignacion: 'A20260916_1', imei: '355400000000111', agrupados: agrupados(), solicitudes: [], incidencia: null,
  modeloTelefono: null, ...parcial,
})
const datosEditar = (parcial: Partial<DatosEditar> = {}): DatosEditar => ({
  modo: 'editar', idRep: 'R20260916_5', detalle: detalleEdicion(), agrupados: agrupados(), yaReparados: [], accionesYaReparadas: [],
  ...parcial,
})
const aplicar = (e: EstadoFormulario, ...acciones: AccionFormulario[]) => acciones.reduce(reducir, e)
const con13 = () => reducir(estadoInicial(datosNuevo()), { tipo: 'CAMBIAR_MODELO', modelo: '13' })

describe('lineasAbiertasIniciales (móvil)', () => {
  it('flujo nuevo sin tocar: ninguna abierta', () => {
    expect([...lineasAbiertasIniciales(con13())]).toEqual([])
  })
  it('con una elección, una observación o una solicitud local sin guardar: esa abierta', () => {
    const e = aplicar(
      con13(),
      { tipo: 'ELEGIR', prefijo: 'bat', eleccion: 'nueva' },
      { tipo: 'PONER_OBSERVACION', prefijo: 'cam', texto: 'Mancha en la lente' },
    )
    expect([...lineasAbiertasIniciales(e)].sort()).toEqual(['bat', 'cam'])
  })
  it('con una solicitud de agotado local sin guardar (agotado puesto): esa abierta', () => {
    const e = con13()
    const conAgotado = { ...e, filas: e.filas.map((f) => (f.prefijo === 'lcd' ? { ...f, agotado: { descripcion: 'Falta stock', registrado: false } } : f)) }
    expect([...lineasAbiertasIniciales(conAgotado)]).toEqual(['lcd'])
  })
  it('una fila guardada sale cerrada', () => {
    const e = aplicar(con13(), { tipo: 'ELEGIR', prefijo: 'bat', eleccion: 'nueva' })
    const guardada = { ...e, filas: e.filas.map((f) => (f.prefijo === 'bat' ? { ...f, guardada: { idRep: 'R1', fecha: '15/12 17:40' } } : f)) }
    expect(lineasAbiertasIniciales(guardada).has('bat')).toBe(false)
  })
  it('editar: la fila editada abierta', () => {
    const e = estadoInicial(datosEditar())
    const editada = e.filas.find((f) => f.rol === 'editada')
    expect(editada).toBeDefined()
    expect([...lineasAbiertasIniciales(e)]).toEqual([editada!.prefijo])
  })
})
