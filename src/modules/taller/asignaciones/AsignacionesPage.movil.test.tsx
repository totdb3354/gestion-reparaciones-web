import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/test/server'
import { simularMovil } from '@/test/movil'
import { renderConProviders, SESION_SUPER } from '@/test/render'
import { resumen, tecnico } from '../test/fabrica'
import { AsignacionesPage } from './AsignacionesPage'

const reparacion = resumen({ idRep: 'A20260916_1', imei: '000000000000001', cliente: null, idTec: 4, nombreTecnico: 'Técnico A' })
const pulido = resumen({ idRep: 'AP20260916_3', imei: '000000000000003', cliente: 'CLIENTE A', idTec: 4, nombreTecnico: 'Técnico A' })

let ancho: ReturnType<typeof simularMovil>
beforeEach(() => {
  ancho = simularMovil()
  server.use(
    http.get('*/api/reparaciones/asignaciones', () => HttpResponse.json([reparacion])),
    http.get('*/api/glass/asignaciones', () => HttpResponse.json([])),
    http.get('*/api/pulidos/asignaciones', () => HttpResponse.json([pulido])),
    http.get('*/api/tecnicos/activos', () => HttpResponse.json([tecnico({ idTec: 4, nombre: 'Técnico A' }), tecnico({ idTec: 5, nombre: 'Técnico B' })])),
    http.get('*/api/clientes/activos', () => HttpResponse.json([])),
    http.get('*/api/reparaciones/carga-tecnicos', () => HttpResponse.json({ pedidos: [], total: [] })),
  )
})
afterEach(() => vi.unstubAllGlobals())

const abrir = () => renderConProviders(<AsignacionesPage />, { sesion: SESION_SUPER, ruta: '/reparaciones/asignaciones' })

describe('Asignaciones en el móvil', () => {
  it('pinta tarjetas y no la tabla; botones de la cabecera', async () => {
    abrir()
    expect(await screen.findByRole('article', { name: 'Asignación A20260916_1' })).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
    for (const n of ['Asignar', 'Filtros', 'Técnicos de glass', 'Carga']) expect(screen.getByRole('button', { name: n })).toHaveClass('h-11')
  })

  it('reasigna desde la tarjeta con el aviso «Deshacer»', async () => {
    let cuerpo: unknown = null
    server.use(http.patch('*/api/reparaciones/asignaciones/:id', async ({ request }) => { cuerpo = await request.json(); return HttpResponse.json({}) }))
    abrir()
    await userEvent.click(await screen.findByRole('button', { name: 'Técnico de A20260916_1: Técnico A' }))
    await userEvent.click(await screen.findByRole('button', { name: /Técnico B/ }))
    expect(await screen.findByText('A20260916_1 reasignada a Técnico B')).toBeInTheDocument()
    expect(cuerpo).toMatchObject({ idTec: 5 })
  })

  it('el «⋯» de un pulido ofrece «Editar modelo» y no urgente; «Borrar asignación» pide confirmación', async () => {
    abrir()
    const t = await screen.findByRole('article', { name: 'Asignación AP20260916_3' })
    await userEvent.click(within(t).getByRole('button', { name: 'Más acciones' }))
    expect(screen.getByRole('button', { name: 'Editar modelo' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Marcar urgente' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Borrar asignación' }))
    expect(await screen.findByRole('dialog', { name: 'Borrar asignación AP20260916_3' })).toHaveTextContent('Borrar asignación AP20260916_3')
  })

  it('el «⋯» pone la pantalla rota con el aviso «Deshacer», como el menú del escritorio', async () => {
    const cuerpos: unknown[] = []
    server.use(http.put('*/api/reparaciones/asignaciones/:idRep/pantalla-rota', async ({ request }) => { cuerpos.push(await request.json()); return new HttpResponse(null, { status: 204 }) }))
    abrir()
    const t = await screen.findByRole('article', { name: 'Asignación A20260916_1' })
    await userEvent.click(within(t).getByRole('button', { name: 'Más acciones' }))
    await userEvent.click(screen.getByRole('button', { name: 'Pantalla rota en glass' }))
    expect(await screen.findByText('IMEI 000000000000001: pantalla rota en glass')).toBeInTheDocument()
    expect(cuerpos).toEqual([{ tipo: 'GLASS' }])
  })

  it('«Filtros» cuenta los puestos y filtra las tarjetas', async () => {
    abrir()
    await screen.findByRole('article', { name: 'Asignación A20260916_1' })
    await userEvent.click(screen.getByRole('button', { name: 'Filtros' }))
    await userEvent.click(screen.getByRole('button', { name: 'Pulido' }))
    await userEvent.click(screen.getByRole('button', { name: 'Ver 1 asignación' }))
    expect(screen.getByRole('button', { name: 'Filtros (1)' })).toBeInTheDocument()
    expect(screen.queryByRole('article', { name: 'Asignación A20260916_1' })).toBeNull()
  })

  it('la hoja de filtros no reaparece sola al volver al móvil tras pasar a escritorio', async () => {
    abrir()
    await screen.findByRole('article', { name: 'Asignación A20260916_1' })
    await userEvent.click(screen.getByRole('button', { name: 'Filtros' }))
    expect(screen.getByRole('button', { name: 'Ver 2 asignaciones' })).toBeInTheDocument()
    act(() => ancho.cambiar(false))
    act(() => ancho.cambiar(true))
    await screen.findByRole('article', { name: 'Asignación A20260916_1' })
    expect(screen.queryByRole('button', { name: /^Ver \d+ asignaci/ })).toBeNull()
  })
})
