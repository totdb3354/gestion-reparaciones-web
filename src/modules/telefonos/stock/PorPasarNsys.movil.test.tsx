import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TarjetasPorPasar } from '@/shared/api/client'
import { simularMovil } from '@/test/movil'
import { renderConProviders, SESION_SUPER } from '@/test/render'
import { server } from '@/test/server'
import { filaAlta, filaColor, filaGrado, tarjetas } from '../test/fabrica'
import { PorPasarNsys } from './PorPasarNsys'

const HECHO = { hechoPor: 'Supertécnico 1', hechoEn: '2026-10-25T12:31:00', hechoVolvio: null }

function pintar(t: TarjetasPorPasar, onAbrirImei = vi.fn()) {
  renderConProviders(<PorPasarNsys tarjetas={t} cargando={false} error={false} onAbrirImei={onAbrirImei} />, { sesion: SESION_SUPER })
  return onAbrirImei
}

beforeEach(() => { simularMovil() })
afterEach(() => vi.unstubAllGlobals())

describe('«Por pasar a NSYS» en el móvil', () => {
  it('Color: cada fila en una tarjeta con lo de sus columnas, sin tabla; el IMEI abre el detalle', async () => {
    const abrir = pintar(tarjetas({ color: [filaColor({ tambienGrado: true })] }))
    expect(screen.queryByRole('table', { name: 'Cambio de color' })).not.toBeInTheDocument()
    const t = within(screen.getByRole('region', { name: 'Cambio de color' })).getByRole('article', { name: 'Cambio de color: 350000000000011' })
    for (const texto of ['Modelo: iPhone 13 128GB', 'Color: Blue → (PRODUCT)RED', 'también en «Cambio de grado» (después)', 'Caja: CAJA LISTOS',
      'Poner en NSYS: Apple iPhone 13 128GB (PRODUCT)RED', 'Desde: 24/10/2026 10:12']) expect(t).toHaveTextContent(texto)
    await userEvent.click(within(t).getByRole('button', { name: 'Abrir 350000000000011' }))
    expect(abrir).toHaveBeenCalledWith('350000000000011')
  })

  it('«Hecho» manda la marca; la marcada sale en gris con «deshacer»; «✓ Marcar todo» va a todo el ancho', async () => {
    let cuerpo: unknown = null
    server.use(http.put('*/api/stock-telefonos/por-pasar/hecho', async ({ request }) => { cuerpo = await request.json(); return HttpResponse.json({}) }))
    pintar(tarjetas({ color: [filaColor(), filaColor({ imeiSn: '350000000000012', ...HECHO })] }))
    expect(screen.getByRole('button', { name: '✓ Marcar todo (1)' })).toHaveClass('w-full')
    expect(screen.getByRole('article', { name: 'Cambio de color: 350000000000012' })).toHaveClass('bg-badge-neutro-bg')
    expect(screen.getByRole('button', { name: 'Deshacer Hecho de 350000000000012' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Hecho 350000000000011' }))
    await waitFor(() => expect(cuerpo).toEqual({ tarjeta: 'COLOR', imeis: ['350000000000011'] }))
  })

  it('Grado y No está en NSYS, también en tarjetas; «descartar» abre su ventana', async () => {
    pintar(tarjetas({ grado: [filaGrado()], altas: [filaAlta()] }))
    await userEvent.click(screen.getByRole('button', { name: 'Cambio de grado' }))
    expect(screen.getByRole('article', { name: 'Cambio de grado: 350000000000022' })).toHaveTextContent('Grado: A → A100')
    await userEvent.click(screen.getByRole('button', { name: 'No está en NSYS' }))
    const alta = screen.getByRole('article', { name: 'No está en NSYS: 350000000000088' })
    expect(alta).toHaveTextContent('Técnico: Técnico 2')
    await userEvent.click(within(alta).getByRole('button', { name: 'Descartar 350000000000088' }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })
})
