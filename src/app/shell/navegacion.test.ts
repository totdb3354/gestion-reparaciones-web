import { ChartColumn, Gauge, ScrollText, UserCog, Users } from 'lucide-react'
import { describe, expect, it } from 'vitest'
import { SESION_ADMIN, SESION_RENDIMIENTO, SESION_SUPER, SESION_TEC, SESION_TEC_RENDIMIENTO } from '@/test/render'
import { gruposNav } from './navegacion'

const resumen = (grupos: ReturnType<typeof gruposNav>) => grupos.map((g) => [g.id, g.titulo, g.enlaces.map((e) => e.label)])

describe('grupos de la columna lateral (0.9.14)', () => {
  it('técnico: Reparaciones con Pendientes, Stock solo con «Stock actual» (0.9.16), Clientes › Listado, sin Estadísticas ni Gestión', () => {
    expect(resumen(gruposNav(SESION_TEC))).toEqual([
      ['reparaciones', 'Reparaciones', ['Pendientes']],
      ['stock', 'Stock', ['Stock actual']],
      ['clientes', 'Clientes', ['Listado']],
    ])
  })

  it('supertécnico: Asignaciones y Pendientes en Reparaciones, Stock con Pedidos y Proveedores, sin Gestión', () => {
    const grupos = gruposNav(SESION_SUPER)
    expect(grupos.map((g) => g.id)).toEqual(['reparaciones', 'stock', 'telefonos', 'clientes'])
    expect(grupos[0].enlaces.map((e) => e.label)).toEqual(['Asignaciones', 'Pendientes', 'Historial', 'IMEIs'])
    expect(grupos[1].enlaces.map((e) => e.label)).toEqual(['Stock actual', 'Compras', 'Proveedores'])
    expect(grupos[2].enlaces.map((e) => [e.label, e.to])).toEqual([['Stock de teléfonos', '/telefonos/stock'], ['Pedidos', '/telefonos/pedidos']])
  })

  it('admin: Estadísticas justo antes de Clientes (1.15.0)', () => {
    expect(gruposNav(SESION_ADMIN).map((g) => g.id)).toEqual(['reparaciones', 'stock', 'telefonos', 'estadisticas', 'clientes', 'gestion'])
  })

  it('admin: Gestión al final con Usuarios y Logs', () => {
    const grupos = gruposNav(SESION_ADMIN)
    expect(grupos[0].enlaces.map((e) => e.label)).toEqual(['Asignaciones', 'Historial', 'IMEIs'])
    const gestion = grupos[grupos.length - 1]
    expect([gestion.id, gestion.titulo]).toEqual(['gestion', 'Gestión'])
    expect(gestion.enlaces.map((e) => [e.label, e.to])).toEqual([
      ['Usuarios', '/gestion/usuarios'],
      ['Logs', '/gestion/logs'],
    ])
  })

  it('Rendimiento, Carga por puntos, Listado, Usuarios y Logs llevan sus iconos', () => {
    const enlaces = gruposNav(SESION_RENDIMIENTO).concat(gruposNav(SESION_ADMIN)).flatMap((g) => g.enlaces)
    const de = (label: string) => enlaces.find((e) => e.label === label)
    expect([de('Rendimiento')?.to, de('Rendimiento')?.icono]).toEqual(['/estadisticas', ChartColumn])
    expect([de('Carga por puntos')?.to, de('Carga por puntos')?.icono]).toEqual(['/estadisticas/rendimiento', Gauge])
    expect([de('Listado')?.to, de('Listado')?.icono]).toEqual(['/clientes', Users])
    expect(de('Usuarios')?.icono).toBe(UserCog)
    expect(de('Logs')?.icono).toBe(ScrollText)
  })

  it('Estadísticas con RENDIMIENTO o ADMIN: el admin las dos pestañas, RENDIMIENTO solo la carga por puntos; el supertécnico y el técnico no', () => {
    expect(gruposNav(SESION_SUPER).some((g) => g.id === 'estadisticas')).toBe(false)
    expect(gruposNav(SESION_TEC).some((g) => g.id === 'estadisticas')).toBe(false)
    expect(gruposNav(SESION_ADMIN).some((g) => g.id === 'estadisticas')).toBe(true)
    expect(gruposNav(SESION_ADMIN).find((g) => g.id === 'estadisticas')?.enlaces.map((e) => [e.label, e.to])).toEqual([
      ['Rendimiento', '/estadisticas'],
      ['Carga por puntos', '/estadisticas/rendimiento'],
    ])
    // «Rendimiento» (/estadisticas, con sus pestañas /estadisticas/dia…) no se enciende en la carga por puntos.
    expect(gruposNav(SESION_ADMIN).find((g) => g.id === 'estadisticas')?.enlaces.map((e) => e.excepto)).toEqual([['/estadisticas/rendimiento'], undefined])
    expect(gruposNav(SESION_RENDIMIENTO).find((g) => g.id === 'estadisticas')?.enlaces.map((e) => [e.label, e.to])).toEqual([['Carga por puntos', '/estadisticas/rendimiento']])
    // 1.21.0: sin LOGISTICA ni TECNICO, el grupo Reparaciones se queda sin pestañas y no sale.
    expect(gruposNav(SESION_RENDIMIENTO).map((g) => g.id)).toEqual(['stock', 'estadisticas', 'clientes', 'gestion'])
  })

  it('técnico con RENDIMIENTO: Pendientes del técnico y además Carga por puntos y Gestión › Usuarios', () => {
    const grupos = gruposNav(SESION_TEC_RENDIMIENTO)
    expect(grupos.find((g) => g.id === 'reparaciones')?.enlaces.map((e) => e.label)).toContain('Pendientes')
    expect(grupos.find((g) => g.id === 'estadisticas')?.enlaces.map((e) => e.label)).toEqual(['Carga por puntos'])
    expect(grupos.find((g) => g.id === 'gestion')?.enlaces.map((e) => e.label)).toEqual(['Usuarios'])
  })

  it('RENDIMIENTO sin ADMIN ve Gestión con solo Usuarios', () => {
    const g = gruposNav(SESION_RENDIMIENTO).find((x) => x.id === 'gestion')
    expect(g?.enlaces.map((e) => e.label)).toEqual(['Usuarios'])
  })

  it('sin sesión: sin Gestión y sin números', () => {
    const grupos = gruposNav(null)
    expect(grupos.map((g) => g.id)).toEqual(['stock', 'clientes'])
    expect(grupos.flatMap((g) => g.enlaces).some((e) => e.badge)).toBe(false)
  })
})

/** 1.4.0, roles que se suman (spec 2026-12-03 §6.2): el menú es la suma de lo que da cada rol. */
describe('menú por combinación de roles (1.4.0)', () => {
  const base = { idUsu: 9, nombreUsuario: 'persona', rol: 'TECNICO', token: 'jwt', passwordTemporal: false }
  const con = (roles: string[], idTec: number | null) => ({ ...base, roles, idTec })

  it('solo LOGISTICA: lo del supertécnico salvo «Pendientes», sin Gestión', () => {
    const grupos = gruposNav(con(['LOGISTICA'], null))
    expect(grupos.map((g) => g.id)).toEqual(['reparaciones', 'stock', 'telefonos', 'clientes'])
    expect(grupos[0].enlaces.map((e) => e.label)).toEqual(['Asignaciones', 'Historial', 'IMEIs'])
    expect(grupos[1].enlaces.map((e) => e.label)).toEqual(['Stock actual', 'Compras', 'Proveedores'])
  })

  it('TECNICO + LOGISTICA: igual que el supertécnico de antes', () => {
    expect(resumen(gruposNav(con(['TECNICO', 'LOGISTICA'], 3)))).toEqual(resumen(gruposNav(SESION_SUPER)))
  })

  it('ADMIN (con LOGISTICA incluida) + TECNICO: Asignaciones y Pendientes, y Gestión al final', () => {
    const grupos = gruposNav(con(['TECNICO', 'LOGISTICA', 'ADMIN'], 5))
    expect(grupos[0].enlaces.map((e) => e.label)).toEqual(['Asignaciones', 'Pendientes', 'Historial', 'IMEIs'])
    expect(grupos[grupos.length - 1].id).toBe('gestion')
  })

  it('una sesión de la 1.3.1 (solo rol) da el mismo menú que con sus roles traducidos', () => {
    expect(resumen(gruposNav(SESION_ADMIN))).toEqual(resumen(gruposNav(con(['LOGISTICA', 'ADMIN', 'RENDIMIENTO'], null))))
    expect(resumen(gruposNav(SESION_TEC))).toEqual(resumen(gruposNav(con(['TECNICO'], 4))))
  })
})
