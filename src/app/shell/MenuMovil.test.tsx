import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { handlersNotificaciones } from '@/modules/taller/notificaciones/test/handlers'
import type { Sesion } from '@/shared/session/storage'
import { renderConProviders, SESION_ADMIN, SESION_TEC } from '@/test/render'
import { server } from '@/test/server'
import { AppLayout } from './AppLayout'
import { CLAVE_GRUPOS_PLEGADOS } from './preferencias'

const abrir = () => userEvent.click(screen.getByRole('button', { name: 'Abrir el menú' }))
const menu = () => within(screen.getByRole('navigation', { name: 'Menú' }))
/** El layout real con una ruta hija comodín: al navegar desde el menú, el layout (y su barra) sigue montado. */
const montar = (sesion: Sesion, ruta: string) => renderConProviders(<div />, { sesion, ruta, layout: <AppLayout />, patron: '*' })

describe('menú del móvil (1.6.0)', () => {
  it('el ☰ abre el menú con los grupos y enlaces del rol, los mismos que la columna', async () => {
    montar(SESION_TEC, '/clientes')
    expect(screen.queryByRole('navigation', { name: 'Menú' })).toBeNull()
    await abrir()
    expect(menu().getAllByRole('link').map((l) => l.textContent)).toEqual(['Pendientes', 'Stock actual', 'Listado'])
    expect(menu().getByRole('link', { name: 'Listado' })).toHaveAttribute('aria-current', 'page')
    // La columna sigue en la página (en el móvil la oculta el CSS).
    expect(screen.getByRole('navigation', { name: 'Sub-navegación', hidden: true })).toBeInTheDocument()
  })

  it('al tocar un enlace navega y el menú se cierra', async () => {
    server.use(...handlersNotificaciones()) // el ADMIN incluye LOGISTICA: tiene campana (como en TopBar.test.tsx)
    montar(SESION_ADMIN, '/clientes')
    await abrir()
    await userEvent.click(menu().getByRole('link', { name: 'Usuarios' }))
    expect(screen.queryByRole('navigation', { name: 'Menú' })).toBeNull()
    await abrir()
    expect(menu().getByRole('link', { name: 'Usuarios' })).toHaveAttribute('aria-current', 'page')
  })

  it('se cierra con la ✕ y con Escape', async () => {
    montar(SESION_TEC, '/clientes')
    await abrir()
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar el menú' }))
    expect(screen.queryByRole('navigation', { name: 'Menú' })).toBeNull()
    await abrir()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('navigation', { name: 'Menú' })).toBeNull()
  })

  it('los grupos plegados son la misma preferencia que en la columna', async () => {
    localStorage.setItem(CLAVE_GRUPOS_PLEGADOS, JSON.stringify(['stock']))
    montar(SESION_TEC, '/clientes')
    await abrir()
    expect(menu().queryByRole('link', { name: 'Stock actual' })).toBeNull()
    expect(menu().getByRole('link', { name: /Pendientes/ })).toBeInTheDocument()
    await userEvent.click(menu().getByRole('button', { name: /^Reparaciones/ }))
    expect(menu().queryByRole('link', { name: /Pendientes/ })).toBeNull()
    expect(JSON.parse(localStorage.getItem(CLAVE_GRUPOS_PLEGADOS) ?? '[]')).toEqual(['stock', 'reparaciones'])
  })
})
