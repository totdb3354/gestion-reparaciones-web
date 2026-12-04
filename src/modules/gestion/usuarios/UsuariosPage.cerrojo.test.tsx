import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderConProviders, SESION_ADMIN } from '@/test/render'
import { server } from '@/test/server'
import { UsuariosPage } from './UsuariosPage'

/** Mutación de alta sustituida: `mutate` no cambia `isPending`, como pasa entre el clic y la notificación de TanStack Query.
 *  Así el único freno del segundo clic es el cerrojo síncrono de la página. */
const registrar = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false }))
vi.mock('./api', async (importOriginal) => ({ ...(await importOriginal<typeof import('./api')>()), useRegistrar: () => registrar }))

beforeEach(() => {
  registrar.mutate.mockReset()
  server.use(http.get('*/api/usuarios', () => HttpResponse.json([])))
})

describe('UsuariosPage: cerrojo del alta', () => {
  it('dos clics seguidos en "Registrar usuario" registran una sola vez', async () => {
    renderConProviders(<UsuariosPage />, { sesion: SESION_ADMIN, ruta: '/gestion/usuarios' })
    await userEvent.type(screen.getByLabelText('Nombre'), 'Persona C')
    await userEvent.type(screen.getByLabelText('Nombre de usuario'), 'usuario-c')
    await userEvent.click(within(screen.getByRole('group', { name: 'Roles del nuevo usuario' })).getByRole('checkbox', { name: 'Técnico' }))
    const boton = screen.getByRole('button', { name: 'Registrar usuario' })
    fireEvent.click(boton)
    fireEvent.click(boton)
    expect(registrar.mutate).toHaveBeenCalledTimes(1)
  })
})
