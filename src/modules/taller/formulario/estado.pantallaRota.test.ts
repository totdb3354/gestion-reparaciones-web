import { describe, expect, it } from 'vitest'
import { agrupados, detalleEdicion } from '../test/fabrica'
import { estadoInicial, hayCambiosSinGuardar, pantallaRotaAlTerminar, planGuardarCambios, reducir, type DatosEditar, type DatosNuevo } from './estado'

const nuevo = (modo: 'nuevo' | 'glass'): DatosNuevo => ({
  modo, idAsignacion: modo === 'glass' ? 'AG20261221_1' : 'A20261221_1', imei: '355400000000222', agrupados: agrupados(),
  solicitudes: [], incidencia: null, modeloTelefono: '13',
})
const editar = (idRep: string, pantallaRota?: DatosEditar['pantallaRota']): DatosEditar => ({
  modo: 'editar', idRep, detalle: detalleEdicion(), agrupados: agrupados(), yaReparados: [], accionesYaReparadas: [], pantallaRota,
})

describe('Pantalla rota · estado', () => {
  it('solo es visible en glass y en la edición de una G con su asignación', () => {
    expect(estadoInicial(nuevo('glass')).pantallaRotaVisible).toBe(true)
    expect(estadoInicial(nuevo('nuevo')).pantallaRotaVisible).toBe(false)
    expect(estadoInicial(editar('G20261221_4', { pantallaRota: 'ABRIR', editable: true, idTecCargado: 12 })).pantallaRotaVisible).toBe(true)
    expect(estadoInicial(editar('G20261221_4', { pantallaRota: null, editable: false, idTecCargado: null })).pantallaRotaVisible).toBe(false)
    expect(estadoInicial(editar('R20261221_4')).pantallaRotaVisible).toBe(false)
  })

  it('marcar, cambiar y quitar con el mismo botón; sube revision', () => {
    const e0 = estadoInicial(nuevo('glass'))
    const e1 = reducir(e0, { tipo: 'MARCAR_PANTALLA_ROTA', valor: 'GLASS' })
    expect(e1.pantallaRota).toBe('GLASS')
    expect(e1.revision).toBe(e0.revision + 1)
    const e2 = reducir(e1, { tipo: 'MARCAR_PANTALLA_ROTA', valor: 'ABRIR' })
    expect(e2.pantallaRota).toBe('ABRIR')
    expect(reducir(e2, { tipo: 'MARCAR_PANTALLA_ROTA', valor: 'ABRIR' }).pantallaRota).toBeNull()
  })

  it('no se puede marcar donde no es visible ni mientras se guarda', () => {
    const rep = estadoInicial(nuevo('nuevo'))
    expect(reducir(rep, { tipo: 'MARCAR_PANTALLA_ROTA', valor: 'GLASS' })).toBe(rep)
    const g = estadoInicial(nuevo('glass'))
    const guardando = { ...g, guardado: { ...g.guardado, enCurso: true } }
    expect(reducir(guardando, { tipo: 'MARCAR_PANTALLA_ROTA', valor: 'GLASS' })).toBe(guardando)
  })

  it('«Terminar» solo lleva marca en glass y si hay una', () => {
    const g = estadoInicial(nuevo('glass'))
    expect(pantallaRotaAlTerminar(g)).toBeNull()
    expect(pantallaRotaAlTerminar(reducir(g, { tipo: 'MARCAR_PANTALLA_ROTA', valor: 'ABRIR' }))).toBe('ABRIR')
  })

  it('en la edición, cambiar la marca es un cambio: enseña «Guardar cambios», pregunta al salir y va en el plan', () => {
    const e0 = estadoInicial(editar('G20261221_4', { pantallaRota: 'ABRIR', editable: true, idTecCargado: 12 }))
    expect(e0.pantallaRota).toBe('ABRIR')
    expect(hayCambiosSinGuardar(e0)).toBe(false)
    expect(planGuardarCambios(e0).pantallaRota).toBeNull()
    const e1 = reducir(e0, { tipo: 'MARCAR_PANTALLA_ROTA', valor: 'ABRIR' }) // quitar
    expect(hayCambiosSinGuardar(e1)).toBe(true)
    expect(planGuardarCambios(e1).pantallaRota).toEqual({ valor: null })
    const e2 = reducir(e1, { tipo: 'MARCAR_PANTALLA_ROTA', valor: 'ABRIR' }) // vuelve a la original
    expect(hayCambiosSinGuardar(e2)).toBe(false)
  })
})
