import { describe, expect, it } from 'vitest'
import { agrupados, detalleEdicion } from '../test/fabrica'
import { estadoInicial, hayCambiosSinGuardar, pantallaRotaAlTerminar, planGuardarCambios, reducir, type DatosEditar, type DatosNuevo } from './estado'

const nuevo = (modo: 'nuevo' | 'glass', pantallaRota?: DatosNuevo['pantallaRota']): DatosNuevo => ({
  modo, idAsignacion: modo === 'glass' ? 'AG20261221_1' : 'A20261221_1', imei: '355400000000222', agrupados: agrupados(),
  solicitudes: [], incidencia: null, modeloTelefono: '13', pantallaRota,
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

  it('«Terminar» solo lleva marca en glass y si cambió respecto a la guardada', () => {
    const g = estadoInicial(nuevo('glass'))
    expect(pantallaRotaAlTerminar(g)).toBeNull()
    expect(pantallaRotaAlTerminar(reducir(g, { tipo: 'MARCAR_PANTALLA_ROTA', valor: 'ABRIR' }))).toEqual({ valor: 'ABRIR' })
    expect(pantallaRotaAlTerminar(estadoInicial(nuevo('nuevo')))).toBeNull()
  })

  it('en glass parte de la marca ya guardada en la asignación: sin tocarla no se manda nada', () => {
    const g = estadoInicial(nuevo('glass', 'ABRIR'))
    expect(g.pantallaRota).toBe('ABRIR')
    expect(g.pantallaRotaOriginal).toBe('ABRIR')
    expect(pantallaRotaAlTerminar(g)).toBeNull()
    expect(estadoInicial(nuevo('glass', null)).pantallaRota).toBeNull()
    expect(estadoInicial(nuevo('glass')).pantallaRotaOriginal).toBeNull()
    // En reparación el dato no se usa aunque llegue.
    expect(estadoInicial(nuevo('nuevo', 'ABRIR')).pantallaRota).toBeNull()
  })

  it('quitar la marca guardada manda { valor: null }; cambiarla manda la nueva', () => {
    const g = estadoInicial(nuevo('glass', 'GLASS'))
    expect(pantallaRotaAlTerminar(reducir(g, { tipo: 'MARCAR_PANTALLA_ROTA', valor: 'GLASS' }))).toEqual({ valor: null })
    expect(pantallaRotaAlTerminar(reducir(g, { tipo: 'MARCAR_PANTALLA_ROTA', valor: 'ABRIR' }))).toEqual({ valor: 'ABRIR' })
  })

  it('tras PANTALLA_ROTA_GUARDADA ya no hay PATCH; quitarla después sí manda null', () => {
    const g = reducir(estadoInicial(nuevo('glass')), { tipo: 'MARCAR_PANTALLA_ROTA', valor: 'ABRIR' })
    const guardada = reducir(g, { tipo: 'PANTALLA_ROTA_GUARDADA', valor: 'ABRIR' })
    expect(guardada.pantallaRotaOriginal).toBe('ABRIR')
    expect(guardada.pantallaRota).toBe('ABRIR')
    expect(guardada.revision).toBe(g.revision) // no es un cambio de datos: no reprograma el borrador
    expect(pantallaRotaAlTerminar(guardada)).toBeNull()
    expect(pantallaRotaAlTerminar(reducir(guardada, { tipo: 'MARCAR_PANTALLA_ROTA', valor: 'ABRIR' }))).toEqual({ valor: null })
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
