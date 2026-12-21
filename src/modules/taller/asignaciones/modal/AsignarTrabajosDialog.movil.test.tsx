import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { server } from '@/test/server'
import { simularMovil } from '@/test/movil'
import { renderConRouter, SESION_SUPER } from '@/test/render'
import { AsignarTrabajosDialog } from './AsignarTrabajosDialog'
import { filaCarga, tecnico } from '../../test/fabrica'

beforeEach(() => {
  simularMovil()
  server.use(
    http.get('*/api/tecnicos/activos', () => HttpResponse.json([tecnico({ idTec: 3, nombre: 'Técnico A' }), tecnico({ idTec: 4, nombre: 'Técnico G', esGlass: true })])),
    http.get('*/api/reparaciones/carga-tecnicos', () => HttpResponse.json({ pedidos: [filaCarga({ idTec: 3 })], total: [] })),
    http.get('*/api/clientes', () => HttpResponse.json([])),
    http.get('*/api/telefonos/:imei/modelo', () => HttpResponse.json({ value: '14' })),
    http.get('*/api/telefonos/:imei/cliente', () => HttpResponse.json({ value: '' })),
    http.post('*/api/glass/prediccion', () => HttpResponse.json({ idTec: 4, nombre: 'Técnico G' })),
    http.post('*/api/asignaciones/lote', () => HttpResponse.json({ creadas: [], conflictos: [] })),
  )
})

afterEach(() => { vi.unstubAllGlobals() })

function abrir() {
  const onCerrar = vi.fn()
  renderConRouter([{ path: '/', element: <AsignarTrabajosDialog tabla={[]} onCerrar={onCerrar} onInteraccion={vi.fn()} /> }], { sesion: SESION_SUPER })
  return onCerrar
}

const escribir = async (imei: string) => userEvent.type(screen.getByPlaceholderText('Escanea o escribe el IMEI (15 dígitos)...'), imei)

describe('«Asignar trabajos» en el móvil, por pasos', () => {
  it('meter un IMEI abre su detalle; «← Lista» vuelve; tocar la fila lo reabre', async () => {
    abrir()
    await escribir('111111111111111')
    expect(await screen.findByTestId('imei-en-curso')).toHaveTextContent('111111111111111')
    expect(screen.queryByPlaceholderText('Escanea o escribe el IMEI (15 dígitos)...')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: '← Lista' }))
    expect(screen.queryByTestId('imei-en-curso')).toBeNull()
    expect(screen.getByText(/Pendiente de asignar \(1\)/)).toBeInTheDocument()
    await userEvent.click(screen.getByText('111111111111111'))
    expect(await screen.findByTestId('imei-en-curso')).toHaveTextContent('111111111111111')
  })

  it('«Asignar →» con otra roja abre la siguiente; sin rojas vuelve a la lista con «Guardar (N)»', async () => {
    abrir()
    // Pegar dos IMEIs (más de 15 cifras) los deja en rojo sin abrir ninguno (como en el escritorio); tocar uno lo abre.
    await userEvent.click(screen.getByPlaceholderText('Escanea o escribe el IMEI (15 dígitos)...'))
    await userEvent.paste('111111111111111 222222222222222')
    expect(await screen.findByText(/Pendiente de asignar \(2\)/)).toBeInTheDocument()
    await userEvent.click(screen.getByText('111111111111111'))
    await userEvent.click(await screen.findByLabelText(/^Técnico A/))
    const primero = screen.getByTestId('imei-en-curso').textContent
    await waitFor(() => expect(screen.getByRole('button', { name: 'Asignar →' })).toBeEnabled())
    await userEvent.click(screen.getByRole('button', { name: 'Asignar →' }))
    await waitFor(() => expect(screen.getByTestId('imei-en-curso').textContent).not.toBe(primero))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Asignar →' })).toBeEnabled())
    await userEvent.click(screen.getByRole('button', { name: 'Asignar →' }))
    expect(await screen.findByRole('button', { name: 'Guardar (2)' })).toBeInTheDocument()
    expect(screen.queryByTestId('imei-en-curso')).toBeNull()
  })

  it('tras «← Lista» y un IMEI nuevo, «Asignar →» abre la siguiente roja aunque fuera la que se dejó con «← Lista»', async () => {
    abrir()
    await userEvent.click(screen.getByPlaceholderText('Escanea o escribe el IMEI (15 dígitos)...'))
    await userEvent.paste('111111111111111 222222222222222')
    await screen.findByText(/Pendiente de asignar \(2\)/)
    await userEvent.click(screen.getByText('222222222222222'))
    expect(await screen.findByTestId('imei-en-curso')).toHaveTextContent('222222222222222')
    await userEvent.click(screen.getByRole('button', { name: '← Lista' }))
    await escribir('333333333333333')
    expect(await screen.findByTestId('imei-en-curso')).toHaveTextContent('333333333333333')
    await userEvent.click(await screen.findByLabelText(/^Técnico A/))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Asignar →' })).toBeEnabled())
    await userEvent.click(screen.getByRole('button', { name: 'Asignar →' }))
    expect(await screen.findByTestId('imei-en-curso')).toHaveTextContent('222222222222222')
  })

  it('en Pulido, cambiar de pestaña y volver deja la lista (no reabre el detalle)', async () => {
    abrir()
    await userEvent.click(screen.getByRole('button', { name: /^Pulido/ }))
    await escribir('333333333333333')
    await userEvent.click(screen.getByText('333333333333333'))
    await screen.findByTestId('imei-pulido')
    await userEvent.click(screen.getByRole('button', { name: /^Reparación/ }))
    await userEvent.click(screen.getByRole('button', { name: /^Pulido/ }))
    expect(screen.queryByTestId('imei-pulido')).toBeNull()
    expect(screen.getByText('333333333333333')).toBeInTheDocument()
  })

  it('la barra de abajo de la lista lleva data-barra-inferior y el comentario del pulido 16 px', async () => {
    abrir()
    expect(screen.getByRole('button', { name: /^Guardar \(/ }).closest('[data-barra-inferior]')).not.toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /^Pulido/ }))
    await escribir('333333333333333')
    await userEvent.click(screen.getByText('333333333333333'))
    expect(await screen.findByRole('textbox', { name: 'Comentario del pulido' })).toHaveClass('max-md:text-base')
  })

  it('en Pulido, escanear NO abre el detalle; tocar la fila sí', async () => {
    abrir()
    await userEvent.click(screen.getByRole('button', { name: /^Pulido/ }))
    await escribir('333333333333333')
    expect(screen.queryByTestId('imei-pulido')).toBeNull()
    await userEvent.click(screen.getByText('333333333333333'))
    expect(await screen.findByTestId('imei-pulido')).toHaveTextContent('333333333333333')
    await userEvent.click(screen.getByRole('button', { name: '← Lista' }))
    expect(screen.queryByTestId('imei-pulido')).toBeNull()
  })

  it('en el detalle no sale la barra de «Guardar»; en la lista sí', async () => {
    abrir()
    await escribir('111111111111111')
    await screen.findByTestId('imei-en-curso')
    expect(screen.queryByRole('button', { name: /^Guardar \(/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: '← Lista' }))
    expect(screen.getByRole('button', { name: /^Guardar \(/ })).toBeInTheDocument()
  })

  it('Atrás en el detalle vuelve a la lista sin preguntar «Descartar»; en la lista sí pregunta', async () => {
    const { router } = renderConRouter(
      [{ path: '/lista', element: <p>lista</p> }, { path: '/asignar', element: <AsignarTrabajosDialog tabla={[]} onCerrar={vi.fn()} onInteraccion={vi.fn()} /> }],
      { sesion: SESION_SUPER, ruta: '/lista' },
    )
    await act(async () => { await router.navigate('/asignar') })
    await userEvent.type(await screen.findByPlaceholderText('Escanea o escribe el IMEI (15 dígitos)...'), '111111111111111')
    await screen.findByTestId('imei-en-curso')
    // Ni un instante: el «Descartar» no debe montarse aunque sea en un solo commit (el reset del bloqueo va en una transición).
    let descartarVisto = false
    const vigia = new MutationObserver(() => { if (document.body.textContent?.includes('Se descartarán')) descartarVisto = true })
    vigia.observe(document.body, { childList: true, subtree: true, characterData: true })
    await act(async () => { await router.navigate(-1) })
    await waitFor(() => expect(screen.queryByTestId('imei-en-curso')).toBeNull())
    await act(async () => { await new Promise((r) => setTimeout(r, 50)) })
    vigia.disconnect()
    expect(descartarVisto).toBe(false)
    expect(screen.queryByText(/Se descartarán/)).toBeNull()
    expect(router.state.location.pathname).toBe('/asignar')
    expect(screen.getByText(/Pendiente de asignar \(1\)/)).toBeInTheDocument()
    await act(async () => { await router.navigate(-1) })
    expect(await screen.findByText('Se descartarán los 1 IMEIs escaneados.')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/asignar')
  })
})
