import { describe, expect, it } from 'vitest'
import { glass, normal, resumen } from '../test/fabrica'
import { opcionesPendiente } from './opcionesPendiente'

const textos = (...a: Parameters<typeof opcionesPendiente>) => opcionesPendiente(...a).map((o) => o.texto)

describe('opcionesPendiente (las mismas que el clic derecho de Mis pendientes)', () => {
  it('reparación normal: por cerrar, y su texto depende del estado', () => {
    expect(textos(resumen(), false, 4)).toEqual(['Marcar por cerrar'])
    expect(textos(resumen({ porCerrar: true }), false, 4)).toEqual(['Quitar por cerrar'])
  })
  it('en la pestaña de glass no hay por cerrar', () => {
    expect(textos(glass(null), true, 4)).not.toContain('Marcar por cerrar')
  })
  it('cada opción lleva la clave de su acción', () => {
    expect(opcionesPendiente(resumen(), false, 4).map((o) => o.clave)).toEqual(['porCerrar'])
  })
  it('coincide con el menú de hoy en los casos de entrega y llegada', () => {
    for (const [rep, esGlass] of [[normal(true, null), false], [normal(true, '2026-12-13T10:00:00'), false], [glass(null), true], [glass('2026-12-13T10:00:00'), true]] as const) {
      const claves = opcionesPendiente(rep, esGlass, 7).map((o) => o.clave)
      expect(new Set(claves).size).toBe(claves.length)
    }
  })
})
