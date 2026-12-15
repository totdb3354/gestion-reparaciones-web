import { describe, expect, it } from 'vitest'
import { glass, resumen } from '../test/fabrica'
import { motivoNoCambiaTipo, puedeCambiarTipo } from './cambioTipo'

describe('motivoNoCambiaTipo (1.7.0): mismos textos y orden que el servidor (CambioTipo.java)', () => {
  it('una reparación o una glass limpias se pueden cambiar', () => {
    expect(motivoNoCambiaTipo(resumen({ idRep: 'A20261214_1' }))).toBeNull()
    expect(motivoNoCambiaTipo(resumen({ idRep: 'AG20261214_1' }))).toBeNull()
  })

  it('cada bloqueo con su texto', () => {
    expect(motivoNoCambiaTipo(resumen({ porCerrar: true }))).toBe('Está «por cerrar»: el técnico ya lo dio por terminado.')
    expect(motivoNoCambiaTipo(resumen({ esSolicitud: 1 }))).toBe('Tiene una solicitud de pieza pendiente. Resuélvela o recházala antes.')
    expect(motivoNoCambiaTipo(resumen({ idRep: 'AG20261214_1', entregadoAt: '2026-12-14T10:12:00' }))).toBe('La glass ya está entregada.')
    expect(motivoNoCambiaTipo(resumen({ idRep: 'A20261214_1', glassAbierta: true }))).toBe('Este móvil ya tiene una glass abierta.')
    expect(motivoNoCambiaTipo(resumen({ idRep: 'AG20261214_1', normalAbierta: true }))).toBe('Este móvil ya tiene una reparación abierta.')
    expect(motivoNoCambiaTipo(resumen({ idRep: 'A20261214_1', idRepAnterior: 'R20261201_3' })))
      .toBe('Viene de una incidencia de R20261201_3: su tipo lo marca el trabajo original.')
  })

  it('cada derivado solo cuenta en su tipo: la entrega y normalAbierta en la glass, glassAbierta en la reparación', () => {
    expect(motivoNoCambiaTipo(resumen({ idRep: 'A20261214_1', entregadoAt: '2026-12-14T10:12:00' }))).toBeNull()
    expect(motivoNoCambiaTipo(resumen({ idRep: 'A20261214_1', normalAbierta: true }))).toBeNull()
    expect(motivoNoCambiaTipo(resumen({ idRep: 'AG20261214_1', glassAbierta: true }))).toBeNull()
  })

  it('con varios gana el primero del orden', () => {
    expect(motivoNoCambiaTipo(resumen({ idRep: 'AG20261214_1', porCerrar: true, esSolicitud: 2, entregadoAt: '2026-12-14T10:12:00' })))
      .toBe('Está «por cerrar»: el técnico ya lo dio por terminado.')
    expect(motivoNoCambiaTipo(resumen({ idRep: 'AG20261214_1', esSolicitud: 2, entregadoAt: '2026-12-14T10:12:00' })))
      .toBe('Tiene una solicitud de pieza pendiente. Resuélvela o recházala antes.')
  })
})

describe('puedeCambiarTipo', () => {
  it('reparación y glass sí; pulido no', () => {
    expect(puedeCambiarTipo(resumen({ idRep: 'A20261214_1' }))).toBe(true)
    expect(puedeCambiarTipo(glass(null))).toBe(true)
    expect(puedeCambiarTipo(resumen({ idRep: 'AP20261214_1' }))).toBe(false)
  })
})
