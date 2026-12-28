import { describe, expect, it } from 'vitest'
import { glass, normal, resumen } from '../test/fabrica'
import { opcionesPendiente } from './opcionesPendiente'

const ENTREGADO = '2026-12-13T10:00:00'

describe('opcionesPendiente (las mismas que el clic derecho de Mis pendientes)', () => {
  it('reparación normal sin glass: solo «Marcar por cerrar», y «Quitar» si ya está marcada', () => {
    expect(opcionesPendiente(resumen(), false, 7)).toEqual([{ clave: 'porCerrar', texto: 'Marcar por cerrar' }])
    expect(opcionesPendiente(resumen({ porCerrar: true }), false, 7)).toEqual([{ clave: 'porCerrar', texto: 'Quitar por cerrar' }])
  })

  it('reparación con glass abierta sin entregar: «Entregar a» al técnico de la glass', () => {
    expect(opcionesPendiente(normal(true, null), false, 7)).toEqual([
      { clave: 'porCerrar', texto: 'Marcar por cerrar' },
      { clave: 'entrega', texto: 'Entregar a Técnico H' },
    ])
  })

  it('reparación con glass entregada por mí: «Deshacer entrega»', () => {
    expect(opcionesPendiente(normal(true, ENTREGADO), false, 7)).toEqual([
      { clave: 'porCerrar', texto: 'Marcar por cerrar' },
      { clave: 'entrega', texto: 'Deshacer entrega' },
    ])
  })

  it('reparación con glass entregada por otro: sin «Deshacer entrega» (solo por cerrar)', () => {
    expect(opcionesPendiente(normal(true, ENTREGADO), false, 99)).toEqual([
      { clave: 'porCerrar', texto: 'Marcar por cerrar' },
    ])
  })

  it('fila de glass entregada por mí: «Deshacer llegada», y nada más', () => {
    expect(opcionesPendiente(glass(ENTREGADO), true, 7)).toEqual([
      { clave: 'deshacerLlegada', texto: 'Deshacer llegada' },
    ])
  })

  it('fila de glass entregada por otro: sin «Deshacer llegada»', () => {
    expect(opcionesPendiente(glass(ENTREGADO), true, 99)).toEqual([])
  })

  it('fila de glass con la normal abierta y sin llegada: «Marcar que llegó»', () => {
    const rep = resumen({ idRep: 'AG20260828_3', normalAbierta: true, normalTecnicoNombre: 'Técnico A' })
    expect(opcionesPendiente(rep, true, 7)).toEqual([{ clave: 'llegada', texto: 'Marcar que llegó' }])
  })

  it('fila de glass sin la normal abierta: no ofrece «Marcar que llegó»', () => {
    expect(opcionesPendiente(glass(null), true, 7)).toEqual([])
  })

  it('la pestaña de glass nunca ofrece «por cerrar», ni siquiera con la marca puesta', () => {
    expect(opcionesPendiente(glass(null), true, 7)).toEqual([])
    expect(opcionesPendiente(resumen({ idRep: 'AG20260828_3', porCerrar: true }), true, 7)).toEqual([])
  })

  describe('pantalla rota (solo el técnico de glass, en su AG abierta de la pestaña Glass)', () => {
    const ag = (pantallaRota: 'GLASS' | 'ABRIR' | null) => resumen({ idRep: 'AG20260828_3', idTec: 7, pantallaRota })

    it('sin marca: «Pantalla rota en glass» y «Pantalla rota al abrir»', () => {
      expect(opcionesPendiente(ag(null), true, 7)).toEqual([
        { clave: 'pantallaGlass', texto: 'Pantalla rota en glass' },
        { clave: 'pantallaAbrir', texto: 'Pantalla rota al abrir' },
      ])
    })

    it('con GLASS: «Cambiar a rota al abrir» y «Quitar pantalla rota»', () => {
      expect(opcionesPendiente(ag('GLASS'), true, 7)).toEqual([
        { clave: 'pantallaAbrir', texto: 'Cambiar a rota al abrir' },
        { clave: 'quitarPantalla', texto: 'Quitar pantalla rota' },
      ])
    })

    it('con ABRIR: «Cambiar a rota en glass» y «Quitar pantalla rota»', () => {
      expect(opcionesPendiente(ag('ABRIR'), true, 7)).toEqual([
        { clave: 'pantallaGlass', texto: 'Cambiar a rota en glass' },
        { clave: 'quitarPantalla', texto: 'Quitar pantalla rota' },
      ])
    })

    it('van detrás de las demás opciones (p. ej. «Deshacer llegada»)', () => {
      const rep = resumen({ idRep: 'AG20260828_3', idTec: 7, entregadoAt: '2026-12-13T10:00:00', entregadoPor: 7 })
      expect(opcionesPendiente(rep, true, 7).map((o) => o.clave)).toEqual(['deshacerLlegada', 'pantallaGlass', 'pantallaAbrir'])
    })

    it('no salen en la pestaña Reparaciones, ni en la AG de otro técnico, ni sin sesión', () => {
      expect(opcionesPendiente(ag(null), false, 7).map((o) => o.clave)).not.toContain('pantallaGlass')
      expect(opcionesPendiente(ag(null), true, 99)).toEqual([])
      expect(opcionesPendiente(ag(null), true, null)).toEqual([])
      expect(opcionesPendiente(resumen({ idRep: 'A20260828_3', idTec: 7 }), true, 7)).toEqual([])
    })
  })
})
