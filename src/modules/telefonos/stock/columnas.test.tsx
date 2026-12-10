import { screen, within } from '@testing-library/react'
import type { MovilStock } from '@/shared/api/client'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { HttpResponse, http } from 'msw'
import { server } from '@/test/server'
import { renderConProviders, SESION_SUPER } from '@/test/render'
import { DataTable } from '@/shared/ui/DataTable'
import { visto } from '../test/fabrica'
import { columnasMoviles, compararTexto } from './columnas'

// Cuatro móviles, en este orden «de siempre»; el 4 no tiene capacidad, color, grado, SKU, caja ni días.
const MOVILES = [
  visto({ imeiSn: '350000000000001', capacidad: '1TB', color: 'Rosa', grado: 'B', sku: 'i13RosaB', ubicacion: 'Caja 10', dias: 0 }),
  visto({ imeiSn: '350000000000002', capacidad: '128GB', color: 'azul', grado: 'A-', sku: 'i13AzulA-', ubicacion: 'Caja 2', dias: 12 }),
  visto({ imeiSn: '350000000000003', capacidad: '256GB', color: 'Blanco', grado: 'A+', sku: 'i13BlancoA+', ubicacion: 'caja 3', dias: 5 }),
  visto({ imeiSn: '350000000000004', capacidad: '', color: undefined, grado: undefined, sku: undefined, ubicacion: undefined, dias: undefined }),
]

function pintar() {
  renderConProviders(<DataTable columns={columnasMoviles(() => {}, { conCapacidad: true })} data={MOVILES} vacio="" ordenacion getRowId={(m) => m.imeiSn} />)
}
/** La última cifra del IMEI de cada fila, en el orden en que se pintan. */
const orden = () => screen.getAllByRole('row').slice(1).map((f) => within(f).getByRole('button', { name: /^Abrir / }).textContent?.slice(-1)).join('')
const pulsar = (columna: string) => userEvent.click(screen.getByRole('button', { name: columna }))

describe('columnas de la tabla de móviles: por qué se ordena cada una (0.9.28, spec «ordenar por columna» §5)', () => {
  it('compararTexto: sin mirar mayúsculas ni acentos y con los números como números', () => {
    expect(['Caja 10', 'caja 3', 'Caja 2', 'Árbol', 'azul'].sort(compararTexto)).toEqual(['Árbol', 'azul', 'Caja 2', 'caja 3', 'Caja 10'])
  })

  it.each([
    ['IMEI', '1234', '4321'],
    ['Cap.', '2314', '1324'],
    ['Color', '2314', '1324'],
    ['Grado', '3214', '1234'],
    ['SKU', '2314', '1324'],
    ['Ubicación', '2314', '1324'],
  ])('%s: primer clic de menor a mayor y segundo al revés, con lo vacío siempre al final', async (columna, asc, desc) => {
    pintar()
    expect(orden()).toBe('1234')
    await pulsar(columna)
    expect(orden()).toBe(asc)
    await pulsar(columna)
    expect(orden()).toBe(desc)
    await pulsar(columna)
    expect(orden()).toBe('1234')
  })

  it('Días: primer clic de mayor a menor (el 0 es un valor, no un vacío) y segundo al revés, con el que no tiene días al final', async () => {
    pintar()
    await pulsar('Días')
    expect(orden()).toBe('2314')
    await pulsar('Días')
    expect(orden()).toBe('1324')
  })

  it('la celda de «Cap.» sigue diciendo «128 GB» y «—»', () => {
    pintar()
    const filas = screen.getAllByRole('row').slice(1)
    expect(within(filas[1]).getAllByRole('cell')[1]).toHaveTextContent('128 GB')
    expect(within(filas[3]).getAllByRole('cell')[1]).toHaveTextContent('—')
  })
})

describe('1.2.0: la etiqueta de reservado solo en «Pedidos realizados»', () => {
  const RES = { pedido: '10482', cliente: 'Cliente Uno', canal: 'PARTICULARES', desde: '2026-12-02T09:14:00', aviso: null }
  const pintarUno = (estado: string) => renderConProviders(<DataTable columns={columnasMoviles(() => {})} vacio=""
    data={[visto({ imeiSn: '350000000000045', ubicacion: 'Caja 7', estado, reserva: RES })]} getRowId={(m) => m.imeiSn} />)
  it('de pedido (el bot lo descontó): «RESERVADO · …» en lugar de «NO CUENTA»', () => {
    pintarUno('DE_PEDIDO')
    expect(screen.getByText('RESERVADO · Cliente Uno · 10482')).toBeInTheDocument()
    expect(screen.queryByText(/NO CUENTA/)).not.toBeInTheDocument()
  })
  it('aún en stock: sin etiqueta, como cualquier otro', () => {
    pintarUno('STOCK')
    expect(screen.queryByText(/RESERVADO/)).not.toBeInTheDocument()
  })
  it('en una caja que no cuenta: «NO CUENTA · …» de siempre, sin etiqueta', () => {
    pintarUno('NO_CUENTA')
    expect(screen.queryByText(/RESERVADO/)).not.toBeInTheDocument()
    expect(screen.getByText(/NO CUENTA/)).toBeInTheDocument()
  })
})

describe('1.2.0: RESERVADO coge el color del aviso de su reserva', () => {
  const RES = { pedido: '10482', cliente: 'Cliente Uno', canal: 'PARTICULARES', desde: '2026-12-02T09:14:00' }
  const AV: NonNullable<NonNullable<MovilStock['reserva']>['aviso']> = { nivel: 'OK', motivo: null, sim: null, na: false, ms: false, dato: null }
  const etiqueta = (aviso: NonNullable<NonNullable<MovilStock['reserva']>['aviso']> | null) => {
    renderConProviders(<DataTable columns={columnasMoviles(() => {})} vacio=""
      data={[visto({ imeiSn: '350000000000045', ubicacion: 'Caja 7', estado: 'DE_PEDIDO', reserva: { ...RES, aviso } })]} getRowId={(m) => m.imeiSn} />)
    return screen.getByText('RESERVADO · Cliente Uno · 10482')
  }
  it('n/a: ámbar, y el title dice por qué', () => {
    const e = etiqueta({ ...AV, na: true })
    expect(e.className).toContain('text-form-agotado-text')
    expect(e.title).toContain('grado n/a: NSYS no le da grado')
  })
  it('MAL por color: naranja', () => {
    expect(etiqueta({ ...AV, nivel: 'MAL', motivo: 'COLOR' }).className).toContain('text-[#B45309]')
  })
  it('MAL por modelo: rojo', () => {
    expect(etiqueta({ ...AV, nivel: 'MAL', motivo: 'MODELO' }).className).toContain('text-[#B42318]')
  })
  it('sin aviso: azul de siempre', () => {
    const e = etiqueta(null)
    expect(e.className).toContain('text-[#1565C0]')
    expect(e.title).not.toContain('n/a')
  })
})

describe('columna IMEI: marca de incidencia (1.6.0)', () => {
  it('la pastilla va fuera del botón del IMEI, lleva a la incidencia y su clic no abre la fila', async () => {
    server.use(http.get('*/api/incidencias/imeis-abiertos', () => HttpResponse.json([{ imei: '350000000000002', idInc: 9, numero: 'R2051', estado: 'llegada' }])))
    const abrir = vi.fn()
    renderConProviders(<DataTable columns={columnasMoviles(abrir)} data={MOVILES} vacio="" getRowId={(m) => m.imeiSn} />, { sesion: SESION_SUPER })
    const enlace = await screen.findByRole('link', { name: 'Incidencia R2051' })
    expect(enlace).toHaveAttribute('href', '/posventa/incidencias?inc=9')
    expect(enlace.closest('button')).toBeNull()
    expect(within(enlace.closest('tr')!).getByRole('button', { name: 'Abrir 350000000000002' })).toBeInTheDocument()
    await userEvent.click(enlace)
    expect(abrir).not.toHaveBeenCalled()
  })
})
