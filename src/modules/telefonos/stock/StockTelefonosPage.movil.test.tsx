import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { Route, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { simularMovil } from '@/test/movil'
import { renderConProviders, SESION_SUPER } from '@/test/render'
import { server } from '@/test/server'
import { estadoNsys, movil } from '../test/fabrica'
import { estadoStockTelefonos } from './estado'
import { StockTelefonosPage } from './StockTelefonosPage'

// El stock de StockTelefonosPage.test.tsx: iPhone 13 128GB con 001 (Azul A) y 003 (Rosa n/a), 256GB con 006; 002 y 007 de pedido,
// 004 que no cuenta (Azul B 128GB) y 008 reservado; iPhone 14 con 005.
const STOCK = [
  movil({ imeiSn: '350000000000001', color: 'Azul', grado: 'A', ubicacion: 'Caja · Listos', sku: 'i13128AzulA', dias: 2 }),
  movil({ imeiSn: '350000000000002', color: 'Azul', grado: 'A-', bateriaNueva: true, ubicacion: 'Caja · Glass', estado: 'DE_PEDIDO', sku: 'i13128AzulA-100', dias: 30 }),
  movil({ imeiSn: '350000000000003', color: 'Rosa', grado: 'n/a', ubicacion: 'En revisión', sku: null, dias: 4 }),
  movil({ imeiSn: '350000000000004', color: 'Azul', grado: 'B', ubicacion: 'Esperando pieza', estado: 'NO_CUENTA', sku: 'i13128AzulB', dias: 9 }),
  movil({ imeiSn: '350000000000005', modelo: '14', modeloMaestro: '14', ubicacion: 'Caja · Listos', sku: 'i14128AzulA', dias: 3 }),
  movil({ imeiSn: '350000000000006', capacidad: '256GB', color: 'Rosa', grado: 'B', ubicacion: 'Caja · Listos', sku: 'i13256RosaB', dias: 1 }),
  movil({ imeiSn: '350000000000007', capacidad: '512GB', ubicacion: 'Caja · Listos', estado: 'DE_PEDIDO', sku: 'i13512AzulA', dias: 50 }),
  movil({ imeiSn: '350000000000008', color: 'Azul', grado: 'n/a', ubicacion: 'Caja 7', estado: 'DE_PEDIDO', sku: 'i13128AzulNA', dias: 11,
    reserva: { pedido: '10482', cliente: 'Cliente Uno', canal: 'PARTICULARES', desde: '2026-10-16T09:14:00', aviso: null } }),
]

let giro: ReturnType<typeof simularMovil>
beforeEach(() => {
  giro = simularMovil()
  server.use(
    http.get('*/api/stock-telefonos', () => HttpResponse.json(STOCK)),
    http.get('*/api/stock-telefonos/estado', () => HttpResponse.json(estadoNsys())),
  )
})
afterEach(() => vi.unstubAllGlobals())

function DetalleFalso() {
  const desde = (useLocation().state as { desde?: string } | null)?.desde
  return <p>Detalle del IMEI{desde ? ` desde ${desde}` : ''}</p>
}
const abrir = () => renderConProviders(<StockTelefonosPage />, {
  sesion: SESION_SUPER, ruta: '/telefonos/stock',
  rutas: <Route path="/reparaciones/imeis/:imei" element={<DetalleFalso />} />,
})
// `hidden: true`: con la hoja «Filtros» abierta, Radix marca el resto de la página con aria-hidden.
const tarjetas = () => screen.getAllByRole('article', { name: /^Móvil /, hidden: true }).map((t) => t.getAttribute('aria-label')?.slice(6))

describe('Stock de teléfonos en el móvil', () => {
  it('paso Modelos: la lista y los interruptores, sin la tabla; «Pegar varios»', async () => {
    abrir()
    expect(await screen.findByRole('button', { name: 'iPhone 13: 3 en stock' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Modelos' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Tabla de móviles' })).not.toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Ver también lo que no cuenta como stock' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Pegar varios' })).toBeInTheDocument()
  })

  it('tocar un modelo pasa a su paso con «Todas» y las tarjetas en el orden de la tabla; «← Modelos» vuelve sin perder lo elegido', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13: 3 en stock' }))
    expect(screen.getByRole('heading', { level: 2, name: 'iPhone 13' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Todas: 3' })).toHaveAttribute('aria-pressed', 'true')
    expect(tarjetas()).toEqual(['350000000000006', '350000000000001', '350000000000003'])
    expect(screen.getByRole('article', { name: 'Móvil 350000000000006' })).toHaveTextContent('256 GB')
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
    await user.click(screen.getByRole('button', { name: '← Modelos' }))
    expect(screen.getByRole('button', { name: 'iPhone 13: 3 en stock' })).toHaveAttribute('aria-pressed', 'true')
    // Al volver no se sube arriba: se queda el modelo elegido a la vista (ListaModelos), no `block: 'start'`.
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest' })
    expect(scroll).not.toHaveBeenCalledWith({ block: 'start' })
    scroll.mockRestore()
    expect(estadoStockTelefonos.get().pasoMovil).toBe('modelos')
  })

  it('tocar una capacidad abre esa pestaña; una casilla de la tabla color × grado filtra y volver a tocarla lo quita', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13 128GB: 2' }))
    expect(screen.getByRole('button', { name: '128 GB: 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(tarjetas()).toEqual(['350000000000001', '350000000000003'])
    const casilla = within(screen.getByRole('table', { name: 'Color y grado' })).getByRole('button', { name: 'Azul A: 1' })
    await user.click(casilla)
    expect(tarjetas()).toEqual(['350000000000001'])
    await user.click(within(screen.getByRole('table', { name: 'Color y grado' })).getByRole('button', { name: 'Azul A: 1' }))
    expect(tarjetas()).toEqual(['350000000000001', '350000000000003'])
  })

  it('la hoja «Filtros» cambia los mismos filtros, enseña los interruptores y ordena las tarjetas', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13 128GB: 2' }))
    await user.click(screen.getByRole('button', { name: 'Filtros' }))
    const hoja = screen.getByRole('dialog', { name: 'Filtros' })
    await user.click(within(hoja).getByRole('button', { name: 'Rosa (1)' }))
    expect(tarjetas()).toEqual(['350000000000003'])
    await user.click(within(hoja).getByRole('button', { name: 'Rosa (1)' }))
    await user.selectOptions(within(hoja).getByRole('combobox', { name: 'Ordenar por' }), 'Días en stock')
    expect(tarjetas()).toEqual(['350000000000003', '350000000000001'])
    await user.click(within(hoja).getByRole('switch', { name: 'Ver también lo que no cuenta como stock' }))
    expect(estadoStockTelefonos.get().verNoCuenta).toBe(true)
    await user.click(within(hoja).getByRole('button', { name: /^Ver \d+ móvil/ }))
    expect(screen.queryByRole('dialog', { name: 'Filtros' })).not.toBeInTheDocument()
    expect(tarjetas()).toContain('350000000000004')
  })

  it('tocar una tarjeta abre el IMEI desde el stock', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13: 3 en stock' }))
    await user.click(screen.getByRole('button', { name: 'Abrir 350000000000001' }))
    expect(await screen.findByText('Detalle del IMEI desde /telefonos/stock')).toBeInTheDocument()
  })

  it('al pasar a escritorio (girar o ensanchar) sale la tabla, con lo elegido', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13 128GB: 2' }))
    act(() => giro.cambiar(false))
    expect(screen.getByRole('region', { name: 'Tabla de móviles' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '128 GB: 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('article', { name: /^Móvil / })).not.toBeInTheDocument()
  })
})
