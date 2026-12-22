import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderConRouter, SESION_ADMIN, SESION_RENDIMIENTO, SESION_SUPER, SESION_TEC } from '@/test/render'
import { RequiereAdmin, RequiereAdminORendimiento } from './rutas'

/** Como en router.tsx: Usuarios también para RENDIMIENTO (carga por puntos, spec 2026-12-17 §9.2); Logs, solo ADMIN. */
const rutas = [
  { element: <RequiereAdminORendimiento />, children: [{ path: '/gestion/usuarios', element: <p>USUARIOS</p> }] },
  { element: <RequiereAdmin />, children: [{ path: '/gestion/logs', element: <p>LOGS</p> }] },
  { path: '/reparaciones', element: <p>INICIO POR ROL</p> },
]

/** Usuarios (antes "Gestionar técnicos") y "Ver logs" son solo del ADMIN (MainController :826-832; el servidor responde 403 al resto). */
describe('RequiereAdmin', () => {
  it('el ADMIN entra en /gestion/usuarios y en /gestion/logs sin aviso', async () => {
    const usuarios = renderConRouter(rutas, { sesion: SESION_ADMIN, ruta: '/gestion/usuarios' })
    expect(await screen.findByText('USUARIOS')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Error' })).not.toBeInTheDocument()
    usuarios.unmount()

    renderConRouter(rutas, { sesion: SESION_ADMIN, ruta: '/gestion/logs' })
    expect(await screen.findByText('LOGS')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Error' })).not.toBeInTheDocument()
  })
  it.each([
    ['TECNICO', SESION_TEC, '/gestion/usuarios'],
    ['SUPERTECNICO', SESION_SUPER, '/gestion/logs'],
  ])('%s por URL recibe el aviso genérico de permisos y sale a /reparaciones', async (_rol, sesion, ruta) => {
    const { router } = renderConRouter(rutas, { sesion, ruta })
    expect(await screen.findByRole('dialog', { name: 'Error' })).toHaveTextContent('No tienes permisos para realizar esta acción.')
    expect(router.state.location.pathname).toBe('/reparaciones')
    expect(screen.queryByText('USUARIOS')).not.toBeInTheDocument()
    expect(screen.queryByText('LOGS')).not.toBeInTheDocument()
  })
  it('RENDIMIENTO entra en Usuarios pero no en Logs', async () => {
    const usuarios = renderConRouter(rutas, { sesion: SESION_RENDIMIENTO, ruta: '/gestion/usuarios' })
    expect(await screen.findByText('USUARIOS')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Error' })).not.toBeInTheDocument()
    usuarios.unmount()

    const { router } = renderConRouter(rutas, { sesion: SESION_RENDIMIENTO, ruta: '/gestion/logs' })
    expect(await screen.findByRole('dialog', { name: 'Error' })).toHaveTextContent('No tienes permisos para realizar esta acción.')
    expect(router.state.location.pathname).toBe('/reparaciones')
    expect(screen.queryByText('LOGS')).not.toBeInTheDocument()
  })
})
