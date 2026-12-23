import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import type { RouteObject } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
// eslint-disable-next-line no-restricted-imports -- solo "Descargar CSV" necesita el AppLayout real (TopBar/UserMenu); ver su uso más abajo.
import { AppLayout } from '@/app/shell/AppLayout'
import { server } from '@/test/server'
import { simularMovil } from '@/test/movil'
import { AvisoBreveHost } from '@/shared/ui/AvisoBreve'
import { anchosDeColumnas, simularAnchoDeTabla } from '@/test/columnas'
import { renderConProviders, renderConRouter, SESION_SUPER, SESION_TEC } from '@/test/render'
import * as csv from '@/shared/lib/csv'
import { handlersNotificaciones } from '../notificaciones/test/handlers'
import { glass, normal, resumen } from '../test/fabrica'
import { copiarAlPortapapeles } from '@/shared/ui/copiar'
import { PendientesPage } from './PendientesPage'

vi.mock('@/shared/ui/copiar', () => ({ copiarAlPortapapeles: vi.fn(async () => {}) }))

const filas = [
  resumen({ idRep: 'A20260915_29', imei: '355400000000111', modelo: '14plus', cliente: 'CLIENTE F', nombreTecnicoAsigna: 'Técnico E', urgente: true, fechaAsig: '2026-09-15T08:53:00' }),
  { ...normal(true, null), idRep: 'A20260916_12', imei: '355100000000101', modelo: '14', esChasis: true, cliente: 'AMAZON', fechaAsig: '2026-09-16T07:02:00' },
  resumen({ idRep: 'A20260916_1', imei: '353400000000081', modelo: '15pro', cliente: null, esSolicitud: 2, tiposSolicitud: 'Batería, Pantalla', fechaAsig: '2026-09-16T06:50:00' }),
  resumen({ idRep: 'A20260916_2', imei: '350200000000011', esIncidencia: true, idRepAnterior: 'R20260910_4', porCerrar: true, cliente: null }),
]

beforeEach(() => {
  // <AppLayout/> con supertécnico monta la campana de la barra, que pide sus contadores y los componentes gestionados.
  server.use(...handlersNotificaciones())
  server.use(
    http.get('*/api/reparaciones/asignaciones', () => HttpResponse.json(filas)),
    http.get('*/api/glass/asignaciones', () => HttpResponse.json([])),
    http.get('*/api/pulidos/asignaciones', () => HttpResponse.json([])),
    http.get('*/api/reparaciones/pendientes/contadores', () => HttpResponse.json({ reparaciones: 4, glass: 0, pulidos: 120 })),
  )
})

const abrir = (sesion = SESION_TEC, ruta = '/reparaciones/pendientes') => renderConProviders(<PendientesPage tipo="REPARACION" />, { sesion, ruta })

describe('PendientesPage (ficha docs/paridad/pendientes.md)', () => {
  it('título, contador, toggles con sufijo y columnas del TableView', async () => {
    abrir()
    expect(await screen.findByRole('heading', { name: 'Mis asignaciones pendientes' })).toBeInTheDocument()
    // findByText en vez de getByText: el título es estático y aparece en el primer render (síncrono), antes de
    // que resuelva el GET mockeado del que depende el contador — con getByText la aserción es una carrera que
    // pierde siempre (comprobado: waitFor resuelve el heading de forma síncrona, dentro del mismo tick).
    expect(await screen.findByText('4 pendientes')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Reparaciones (4)' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Glass (0)' })).toHaveAttribute('href', '/reparaciones/pendientes/glass')
    expect(screen.getByRole('link', { name: 'Pulidos (99+)' })).toBeInTheDocument()
    const cabeceras = screen.getAllByRole('columnheader').map((c) => c.textContent)
    expect(cabeceras).toEqual(['Id Asignación', 'Tipo', 'IMEI', 'Modelo', 'Fecha asignación', 'Comentario', 'Cliente', 'Asignado por', 'Estado', ''])
    expect(screen.getByText('iPhone 14 Plus')).toBeInTheDocument()
    expect(screen.getByText('15/09/2026 10:53')).toBeInTheDocument()
  })
  it('orden urgente → con cliente → resto; borde por solicitud e incidencia; badges de estado', async () => {
    abrir()
    await screen.findByText('A20260915_29')
    const ids = screen.getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('cell')[0].textContent)
    expect(ids).toEqual(['A20260915_29', 'A20260916_12', 'A20260916_1', 'A20260916_2'])
    expect(screen.getByRole('row', { name: /A20260916_1 / })).toHaveClass('border-l-fila-solicitud-brd')
    expect(screen.getByRole('row', { name: /A20260916_2 / })).toHaveClass('border-l-fila-incidencia-brd')
    expect(screen.getByText('Urgente')).toHaveClass('bg-urgente-bg')
    expect(screen.getByText('Solicitud')).toBeInTheDocument()
    expect(screen.getByText('2 piezas')).toBeInTheDocument()
    // Los tipos de la solicitud bajo el badge se cortan con "…" dentro del ancho de la celda (Label del JavaFX).
    expect(screen.getByText('2 piezas')).toHaveClass('max-w-full', 'truncate')
    expect(screen.getByText('2 piezas').parentElement).toHaveClass('max-w-full')
    expect(screen.getByText('Por cerrar')).toBeInTheDocument()
    expect(screen.getByText('Incidencia')).toBeInTheDocument()
    expect(screen.getByText('Chasis')).toBeInTheDocument()
    expect(screen.getByText('Glass: Técnico H')).toHaveClass('bg-tipo-glass-bg')
  })
  it('el botón "Añadir reparación" abre la ruta del formulario de su asignación y la lista sigue montada', async () => {
    const rutas: RouteObject[] = [
      { path: '/reparaciones/pendientes', element: <PendientesPage tipo="REPARACION" />, children: [{ path: 'reparar/:idAsignacion', element: <p>FORMULARIO ABIERTO</p> }] },
    ]
    const { router } = renderConRouter(rutas, { sesion: SESION_TEC, ruta: '/reparaciones/pendientes' })
    const botones = await screen.findAllByRole('button', { name: 'Añadir reparación' })
    expect(botones).toHaveLength(4)
    expect(botones[0]).toBeEnabled()
    await userEvent.click(botones[0])
    expect(router.state.location.pathname).toBe('/reparaciones/pendientes/reparar/A20260915_29')
    expect(await screen.findByText('FORMULARIO ABIERTO')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Mis asignaciones pendientes' })).toBeInTheDocument()
  })
  it('"Añadir glass" navega a /reparaciones/pendientes/glass/reparar/<id>, la lista sigue montada y no se pinta si ocultarAnadirGlass', async () => {
    const bloqueada = { ...glass(null), idRep: 'AG20260916_1', imei: '351111111111111', normalAbierta: true, normalTecnicoNombre: 'Técnico J' }
    const libre = { ...glass(null), idRep: 'AG20260916_2', imei: '352222222222222' }
    server.use(http.get('*/api/glass/asignaciones', () => HttpResponse.json([bloqueada, libre])))
    const { router } = renderConRouter(
      [{ path: '/reparaciones/pendientes/glass', element: <PendientesPage tipo="GLASS" />, children: [{ path: 'reparar/:idAsignacion', element: <p>FORMULARIO GLASS</p> }] }],
      { sesion: SESION_TEC, ruta: '/reparaciones/pendientes/glass' },
    )
    await screen.findByText('AG20260916_2')
    expect(within(screen.getByRole('row', { name: /AG20260916_1/ })).queryByRole('button', { name: 'Añadir glass' })).not.toBeInTheDocument()
    const boton = within(screen.getByRole('row', { name: /AG20260916_2/ })).getByRole('button', { name: 'Añadir glass' })
    expect(boton).toBeEnabled()
    expect(boton.parentElement).not.toHaveAttribute('title')
    await userEvent.click(boton)
    expect(router.state.location.pathname).toBe('/reparaciones/pendientes/glass/reparar/AG20260916_2')
    expect(await screen.findByText('FORMULARIO GLASS')).toBeInTheDocument()
    expect(screen.getByText('AG20260916_2')).toBeInTheDocument()
  })
  it('una asignación con solicitud pendiente conserva la franja naranja, el badge "Solicitud" y el SKU bajo el estado', async () => {
    server.use(http.get('*/api/reparaciones/asignaciones', () => HttpResponse.json([
      resumen({ idRep: 'A20260916_7', imei: '355400000000222', esSolicitud: 1, estadoSolicitud: 'PENDIENTE', tipoSolicitud: 'bati14', tiposSolicitud: 'bati14' }),
    ])))
    abrir()
    const fila = await screen.findByRole('row', { name: /A20260916_7 / })
    expect(fila).toHaveClass('border-l-8', 'border-l-fila-solicitud-brd')
    expect(within(fila).getByText('Solicitud')).toHaveClass('bg-fila-solicitud-bg', 'text-fila-solicitud-brd')
    expect(within(fila).getByText('bati14')).toBeInTheDocument()
  })
  it('filtro Tipo: casillas, etiqueta "Todas"/"N filtros" y filtrado', async () => {
    abrir()
    await screen.findByText('A20260915_29')
    await userEvent.click(screen.getByRole('button', { name: 'Tipo' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Solicitudes pieza' }))
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: 'Solicitudes pieza' })).toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(2)
    expect(screen.getByText('1 pendiente')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Solicitudes pieza' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Incidencias' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Asignaciones' }))
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: 'Todas' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    expect(screen.getByRole('button', { name: 'Tipo' })).toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(5)
  })
  it('filtro IMEI: solo los de 15 dígitos filtran', async () => {
    abrir()
    await screen.findByText('A20260915_29')
    const campo = screen.getByPlaceholderText('Filtrar por IMEI')
    await userEvent.type(campo, '3554')
    expect(screen.getAllByRole('row')).toHaveLength(5)
    await userEvent.type(campo, '00000000111')
    expect(screen.getAllByRole('row')).toHaveLength(2)
    expect(campo).toHaveValue('355400000000111, ')
  })
  it('menú contextual: copiar, por cerrar y "Entregar a" según la fila; PATCH por-cerrar y entrega-glass', async () => {
    let bodyPorCerrar: unknown = null
    let bodyEntrega: unknown = null
    server.use(
      http.patch('*/api/reparaciones/asignaciones/A20260916_2/por-cerrar', async ({ request }) => { bodyPorCerrar = await request.json(); return new HttpResponse(null, { status: 204 }) }),
      http.patch('*/api/reparaciones/asignaciones/A20260916_12/entrega-glass', async ({ request }) => { bodyEntrega = await request.json(); return new HttpResponse(null, { status: 204 }) }),
    )
    abrir()
    await screen.findByText('A20260915_29')
    await userEvent.pointer({ keys: '[MouseRight]', target: screen.getByText('A20260916_12') })
    expect((await screen.findAllByRole('menuitem')).map((m) => m.textContent)).toEqual(['📋  Copiar celda', 'Marcar por cerrar', 'Entregar a Técnico H'])
    await userEvent.click(screen.getByRole('menuitem', { name: 'Entregar a Técnico H' }))
    await waitFor(() => expect(bodyEntrega).toEqual({ entregado: true }))
    await userEvent.pointer({ keys: '[MouseRight]', target: screen.getByText('A20260916_2') })
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Quitar por cerrar' }))
    await waitFor(() => expect(bodyPorCerrar).toEqual({ porCerrar: false }))
  })
  it('"Entregar a" entrega también si el servidor no manda la clave glassEntregadoAt (sin entrega → entregar, como `getGlassEntregadoAt() == null`)', async () => {
    const sinClave: Record<string, unknown> = {
      ...normal(true, null), idRep: 'A20260101_5', imei: '350000000000045', nombreTecnico: 'Técnico A', nombreTecnicoAsigna: 'Técnico C', cliente: 'CLIENTE A', glassTecnicoNombre: 'Técnico B',
    }
    delete sinClave.glassEntregadoAt
    let body: unknown = null
    server.use(
      http.get('*/api/reparaciones/asignaciones', () => HttpResponse.json([sinClave])),
      http.patch('*/api/reparaciones/asignaciones/A20260101_5/entrega-glass', async ({ request }) => { body = await request.json(); return new HttpResponse(null, { status: 204 }) }),
    )
    abrir()
    await userEvent.pointer({ keys: '[MouseRight]', target: await screen.findByText('A20260101_5') })
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Entregar a Técnico B' }))
    await waitFor(() => expect(body).toEqual({ entregado: true }))
  })
  it('pestaña Glass: "Marcar que llegó" y "Deshacer llegada" disparan su PATCH/DELETE; botón oculto y placeholder', async () => {
    const bloqueada = { ...glass(null), idRep: 'AG20260916_1', imei: '351111111111111', normalAbierta: true, normalTecnicoNombre: 'Técnico J' }
    // entregadoPor: 4 = idTec de SESION_TEC (con la que se monta esta página): opcionDeshacerLlegada solo ofrece
    // "Deshacer llegada" a quien firmó la entrega (ver entregaGlass.ts).
    const entregada = { ...glass('2026-09-16T08:00:00'), idRep: 'AG20260916_2', imei: '352222222222222', entregadoPor: 4, normalAbierta: true }
    let llegadaLlamada = false
    let deshacerLlamada = false
    server.use(
      http.get('*/api/glass/asignaciones', () => HttpResponse.json([bloqueada, entregada])),
      http.patch('*/api/reparaciones/asignaciones/AG20260916_1/llegada', () => { llegadaLlamada = true; return new HttpResponse(null, { status: 204 }) }),
      http.delete('*/api/reparaciones/asignaciones/AG20260916_2/llegada', () => { deshacerLlamada = true; return new HttpResponse(null, { status: 204 }) }),
    )
    const { unmount } = renderConProviders(<PendientesPage tipo="GLASS" />, { sesion: SESION_TEC, ruta: '/reparaciones/pendientes/glass' })
    await screen.findByText('AG20260916_1')
    expect(screen.getByText('Rep: Técnico J')).toHaveClass('bg-tipo-reparacion-bg')
    // "Añadir glass" se oculta con normalAbierta y sin entregadoAt (bloqueada); "entregada" también tiene normalAbierta,
    // pero ya tiene entregadoAt registrado, así que el botón vuelve: la glass llegó.
    expect(within(screen.getByRole('row', { name: /AG20260916_1/ })).queryByRole('button', { name: 'Añadir glass' })).not.toBeInTheDocument()
    expect(within(screen.getByRole('row', { name: /AG20260916_2/ })).getByRole('button', { name: 'Añadir glass' })).toBeInTheDocument()
    await userEvent.pointer({ keys: '[MouseRight]', target: screen.getByText('AG20260916_1') })
    expect((await screen.findAllByRole('menuitem')).map((m) => m.textContent)).toEqual(['📋  Copiar celda', 'Marcar que llegó', 'Pantalla rota en glass', 'Pantalla rota al abrir'])
    await userEvent.click(screen.getByRole('menuitem', { name: 'Marcar que llegó' }))
    await waitFor(() => expect(llegadaLlamada).toBe(true))
    await userEvent.pointer({ keys: '[MouseRight]', target: screen.getByText('AG20260916_2') })
    expect((await screen.findAllByRole('menuitem')).map((m) => m.textContent)).toEqual(['📋  Copiar celda', 'Deshacer llegada', 'Pantalla rota en glass', 'Pantalla rota al abrir'])
    await userEvent.click(screen.getByRole('menuitem', { name: 'Deshacer llegada' }))
    await waitFor(() => expect(deshacerLlamada).toBe(true))
    unmount()
    server.use(http.get('*/api/glass/asignaciones', () => HttpResponse.json([])))
    renderConProviders(<PendientesPage tipo="GLASS" />, { sesion: SESION_TEC, ruta: '/reparaciones/pendientes/glass' })
    expect(await screen.findByText('No tienes asignaciones pendientes')).toBeInTheDocument()
  })
  it('pestaña Glass: el técnico marca, cambia y quita la pantalla rota de su AG; la etiqueta sale en la fila', async () => {
    const sinMarca = { ...glass(null), idRep: 'AG20260916_1', imei: '351111111111111' }
    const conMarca = { ...glass(null), idRep: 'AG20260916_2', imei: '352222222222222', pantallaRota: 'GLASS' as const }
    const cuerpos: Record<string, unknown> = {}
    server.use(
      http.get('*/api/glass/asignaciones', () => HttpResponse.json([sinMarca, conMarca])),
      http.put('*/api/reparaciones/asignaciones/:idRep/pantalla-rota', async ({ params, request }) => {
        cuerpos[String(params.idRep)] = await request.json()
        return new HttpResponse(null, { status: 204 })
      }),
    )
    renderConProviders(<PendientesPage tipo="GLASS" />, { sesion: SESION_TEC, ruta: '/reparaciones/pendientes/glass' })
    await screen.findByText('AG20260916_1')
    expect(within(screen.getByRole('row', { name: /AG20260916_2/ })).getByText('Pantalla rota · en glass')).toBeInTheDocument()
    expect(within(screen.getByRole('row', { name: /AG20260916_1/ })).queryByText(/Pantalla rota/)).not.toBeInTheDocument()
    await userEvent.pointer({ keys: '[MouseRight]', target: screen.getByText('AG20260916_1') })
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Pantalla rota al abrir' }))
    await waitFor(() => expect(cuerpos).toEqual({ AG20260916_1: { tipo: 'ABRIR' } }))
    await userEvent.pointer({ keys: '[MouseRight]', target: screen.getByText('AG20260916_2') })
    expect((await screen.findAllByRole('menuitem')).map((m) => m.textContent)).toEqual(['📋  Copiar celda', 'Cambiar a rota al abrir', 'Quitar pantalla rota'])
    await userEvent.click(screen.getByRole('menuitem', { name: 'Quitar pantalla rota' }))
    await waitFor(() => expect(cuerpos).toEqual({ AG20260916_1: { tipo: 'ABRIR' }, AG20260916_2: { tipo: null } }))
  })
  it('la papelera solo la ve el supertécnico y borra la asignación o cancela la incidencia de la que viene', async () => {
    let borrada: string | null = null
    server.use(
      http.get('*/api/reparaciones/asignaciones', ({ request }) => { expect(new URL(request.url).searchParams.get('tecnico')).toBe('3'); return HttpResponse.json(filas) }),
      http.delete('*/api/reparaciones/asignaciones/A20260915_29', () => { borrada = 'asig'; return new HttpResponse(null, { status: 204 }) }),
      http.delete('*/api/reparacion-componentes/:idRep/incidencia', ({ params }) => { borrada = `inc:${params.idRep}`; return new HttpResponse(null, { status: 204 }) }),
    )
    abrir(SESION_SUPER)
    await screen.findByText('A20260915_29')
    expect(screen.getAllByRole('columnheader')).toHaveLength(11)
    await userEvent.click(screen.getAllByRole('button', { name: 'Borrar asignación' })[0])
    const dlg = screen.getByRole('dialog', { name: 'Borrar asignación A20260915_29' })
    expect(within(dlg).getByText('El técnico dejará de verla en su lista de pendientes.')).toBeInTheDocument()
    await userEvent.click(within(dlg).getByRole('button', { name: 'Borrar asignación' }))
    await waitFor(() => expect(borrada).toBe('asig'))
    await userEvent.click(screen.getAllByRole('button', { name: 'Borrar asignación' })[3])
    expect(screen.getByText('El técnico dejará de verla en su lista de pendientes y la incidencia se marcará como no activa en la tabla principal.')).toBeInTheDocument()
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Borrar asignación' }))
    await waitFor(() => expect(borrada).toBe('inc:R20260910_4'))
  })
  it('una incidencia sin trabajo anterior borra solo esa asignación, y el diálogo no promete más', async () => {
    let borrada: unknown = null
    server.use(
      http.get('*/api/reparaciones/asignaciones', () => HttpResponse.json([{ ...filas[3], idRepAnterior: null }])),
      http.delete('*/api/reparaciones/asignaciones/:idAsig', ({ params }) => { borrada = params.idAsig; return new HttpResponse(null, { status: 204 }) }),
    )
    abrir(SESION_SUPER)
    await screen.findByText('A20260916_2')
    await userEvent.click(screen.getByRole('button', { name: 'Borrar asignación' }))
    const dlg = screen.getByRole('dialog', { name: 'Borrar asignación A20260916_2' })
    expect(within(dlg).getByText('El técnico dejará de verla en su lista de pendientes.')).toBeInTheDocument()
    await userEvent.click(within(dlg).getByRole('button', { name: 'Borrar asignación' }))
    await waitFor(() => expect(borrada).toBe('A20260916_2'))
  })
  it('un técnico no ve la papelera', async () => {
    abrir()
    await screen.findByText('A20260915_29')
    expect(screen.queryByRole('button', { name: 'Borrar asignación' })).not.toBeInTheDocument()
  })
  it('"Descargar CSV" exporta las filas visibles con las cabeceras del técnico', async () => {
    const descargar = vi.spyOn(csv, 'descargarCsv').mockResolvedValue(undefined)
    // "Descargar CSV" vive en el menú de usuario de AppLayout (TopBar), así que aquí hace falta el layout real,
    // no solo la página: renderConProviders monta PendientesPage como ruta hija de <AppLayout/> (opción `layout`).
    renderConProviders(<PendientesPage tipo="REPARACION" />, { sesion: SESION_TEC, ruta: '/reparaciones/pendientes', layout: <AppLayout /> })
    await screen.findByText('A20260915_29')
    await userEvent.click(screen.getByRole('button', { name: /Hola,/ }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Descargar CSV' }))
    expect(descargar).toHaveBeenCalledTimes(1)
    const [base, cabeceras, filasCsv] = descargar.mock.calls[0]
    expect(base).toBe('mis_pendientes')
    expect(cabeceras).toEqual(['ID Reparación', 'IMEI', 'Fecha asig.', 'Fecha fin', 'Componente', 'Observaciones', 'Incidencia', 'Resuelto', 'ID Rep. anterior'])
    expect(filasCsv[0]).toEqual(['A20260915_29', '="355400000000111"', '15/09/2026 10:53', '', '', '', 'No', 'No', ''])
    descargar.mockRestore()
  })
  it('"Descargar CSV" del supertécnico añade la columna Técnico', async () => {
    const descargar = vi.spyOn(csv, 'descargarCsv').mockResolvedValue(undefined)
    renderConProviders(<PendientesPage tipo="REPARACION" />, { sesion: SESION_SUPER, ruta: '/reparaciones/pendientes', layout: <AppLayout /> })
    await screen.findByText('A20260915_29')
    await userEvent.click(screen.getByRole('button', { name: /Hola,/ }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Descargar CSV' }))
    expect(descargar).toHaveBeenCalledTimes(1)
    const [, cabeceras, filasCsv] = descargar.mock.calls[0]
    expect(cabeceras).toEqual(['ID Reparación', 'IMEI', 'Técnico', 'Fecha asig.', 'Fecha fin', 'Componente', 'Observaciones', 'Incidencia', 'Resuelto', 'ID Rep. anterior'])
    expect(filasCsv[0]).toEqual(['A20260915_29', '="355400000000111"', 'Técnico A', '15/09/2026 10:53', '', '', '', 'No', 'No', ''])
    descargar.mockRestore()
  })

  it('tras «Entregar a» y «Marcar que llegó» sale el aviso breve con lo que pasó con el «Abrir»', async () => {
    server.use(
      http.patch('*/api/reparaciones/asignaciones/A20260916_12/entrega-glass', () =>
        HttpResponse.json({ abrir: 'CREADO', idRepAbrir: 'R20260916_99', tecnicoAbrir: 'Técnico A', idRepBorrado: null })),
    )
    const { unmount } = renderConProviders(<><PendientesPage tipo="REPARACION" /><AvisoBreveHost /></>, { sesion: SESION_TEC, ruta: '/reparaciones/pendientes' })
    await screen.findByText('A20260915_29')
    await userEvent.pointer({ keys: '[MouseRight]', target: screen.getByText('A20260916_12') })
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Entregar a Técnico H' }))
    expect(await screen.findByTestId('aviso-breve')).toHaveTextContent('Entregado a Técnico H · Abierto')
    unmount()

    const bloqueada = { ...glass(null), idRep: 'AG20260916_1', imei: '351111111111111', normalAbierta: true, normalTecnicoNombre: 'Técnico J' }
    server.use(
      http.get('*/api/glass/asignaciones', () => HttpResponse.json([bloqueada])),
      http.patch('*/api/reparaciones/asignaciones/AG20260916_1/llegada', () =>
        HttpResponse.json({ abrir: 'CREADO', idRepAbrir: 'R20260916_98', tecnicoAbrir: 'Técnico J', idRepBorrado: null })),
    )
    renderConProviders(<><PendientesPage tipo="GLASS" /><AvisoBreveHost /></>, { sesion: SESION_TEC, ruta: '/reparaciones/pendientes/glass' })
    await userEvent.pointer({ keys: '[MouseRight]', target: await screen.findByText('AG20260916_1') })
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Marcar que llegó' }))
    expect(await screen.findByTestId('aviso-breve')).toHaveTextContent('Llegada registrada · Abierto (Técnico J)')
  })

  it('«Deshacer entrega» y «Deshacer llegada» avisan de si el «Abrir» se borró', async () => {
    // idTec 4 = SESION_TEC: solo quien firmó la entrega puede deshacerla.
    const entregada = { ...normal(true, '2026-09-16T08:00:00'), idRep: 'A20260916_12', glassEntregadoPor: 4 }
    server.use(
      http.get('*/api/reparaciones/asignaciones', () => HttpResponse.json([entregada])),
      http.patch('*/api/reparaciones/asignaciones/A20260916_12/entrega-glass', () =>
        HttpResponse.json({ abrir: null, idRepAbrir: null, tecnicoAbrir: null, idRepBorrado: 'R20260916_99' })),
    )
    const { unmount } = renderConProviders(<><PendientesPage tipo="REPARACION" /><AvisoBreveHost /></>, { sesion: SESION_TEC, ruta: '/reparaciones/pendientes' })
    await userEvent.pointer({ keys: '[MouseRight]', target: await screen.findByText('A20260916_12') })
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Deshacer entrega' }))
    expect(await screen.findByTestId('aviso-breve')).toHaveTextContent('Entrega deshecha · «Abrir» borrado')
    unmount()

    const llegada = { ...glass('2026-09-16T08:00:00'), idRep: 'AG20260916_2', imei: '352222222222222', entregadoPor: 4, normalAbierta: true }
    server.use(
      http.get('*/api/glass/asignaciones', () => HttpResponse.json([llegada])),
      http.delete('*/api/reparaciones/asignaciones/AG20260916_2/llegada', () =>
        HttpResponse.json({ abrir: null, idRepAbrir: null, tecnicoAbrir: null, idRepBorrado: null })),
    )
    renderConProviders(<><PendientesPage tipo="GLASS" /><AvisoBreveHost /></>, { sesion: SESION_TEC, ruta: '/reparaciones/pendientes/glass' })
    await userEvent.pointer({ keys: '[MouseRight]', target: await screen.findByText('AG20260916_2') })
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Deshacer llegada' }))
    const aviso = await screen.findByTestId('aviso-breve')
    expect(aviso).toHaveTextContent('Llegada deshecha')
    expect(aviso).not.toHaveTextContent('borrado')
  })

  it('contra un servidor antiguo (204 sin cuerpo) no sale aviso breve', async () => {
    server.use(
      http.patch('*/api/reparaciones/asignaciones/A20260916_12/entrega-glass', () => new HttpResponse(null, { status: 204 })),
    )
    renderConProviders(<><PendientesPage tipo="REPARACION" /><AvisoBreveHost /></>, { sesion: SESION_TEC, ruta: '/reparaciones/pendientes' })
    await userEvent.pointer({ keys: '[MouseRight]', target: await screen.findByText('A20260916_12') })
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Entregar a Técnico H' }))
    await new Promise((r) => setTimeout(r, 300))
    expect(screen.queryByTestId('aviso-breve')).not.toBeInTheDocument()
  })
})

describe('PendientesPage: tabla fluida (adaptación a web)', () => {
  it('sin columna de relleno; Id, Tipo, IMEI, Fecha, Estado, la acción y la papelera fijas, y las de texto se reparten el sobrante', async () => {
    // 1775 px: 735 para las fijas y 1040 para Modelo, Comentario, Cliente y Asignado por, el doble de sus mínimos (520: 200·90·110·120)
    simularAnchoDeTabla(1775)
    const { container } = abrir(SESION_SUPER)
    await screen.findByText('A20260915_29')
    expect(container.querySelector('[data-relleno]')).toBeNull()
    expect(anchosDeColumnas(container)).toEqual([90, 90, 130, 400, 130, 180, 220, 240, 100, 150, 45])
  })
})

describe('PendientesPage: Modelo con la descripción completa (0.9.21)', () => {
  it('la columna Modelo lleva la capacidad y el color de NSYS', async () => {
    server.use(http.get('*/api/reparaciones/asignaciones', () => HttpResponse.json([
      resumen({ idRep: 'A20261022_1', imei: '350000000000001', modelo: '13', capacidad: '128GB', color: 'Azul', nombreTecnico: 'Técnico 2' }),
    ])))
    abrir()
    expect(await screen.findByText('iPhone 13 128GB Azul')).toBeInTheDocument()
  })
})

describe('PendientesPage en el móvil (1.9.0)', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('pinta tarjetas y no la tabla', async () => {
    simularMovil()
    abrir()
    expect(await screen.findByRole('article', { name: 'Asignación A20260915_29' })).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('«⋯» abre la hoja con Copiar IMEI y las opciones del menú; «Marcar por cerrar» manda el PATCH', async () => {
    simularMovil()
    const pedidos: string[] = []
    server.use(http.patch('*/api/reparaciones/asignaciones/:id/por-cerrar', ({ params }) => { pedidos.push(String(params.id)); return new HttpResponse(null, { status: 204 }) }))
    abrir()
    const tarjeta = await screen.findByRole('article', { name: 'Asignación A20260915_29' })
    await userEvent.click(within(tarjeta).getByRole('button', { name: 'Más acciones' }))
    const hoja = screen.getByRole('dialog', { name: '355400000000111' })
    expect(within(hoja).getByRole('button', { name: 'Copiar IMEI' })).toBeInTheDocument()
    expect(within(hoja).queryByRole('button', { name: 'Borrar asignación' })).toBeNull()
    await userEvent.click(within(hoja).getByRole('button', { name: 'Marcar por cerrar' }))
    await waitFor(() => expect(pedidos).toEqual(['A20260915_29']))
  })

  it('«Copiar IMEI» de la hoja copia el IMEI y avisa', async () => {
    simularMovil()
    renderConProviders(<><PendientesPage tipo="REPARACION" /><AvisoBreveHost /></>, { sesion: SESION_TEC, ruta: '/reparaciones/pendientes' })
    const tarjeta = await screen.findByRole('article', { name: 'Asignación A20260915_29' })
    await userEvent.click(within(tarjeta).getByRole('button', { name: 'Más acciones' }))
    await userEvent.click(screen.getByRole('button', { name: 'Copiar IMEI' }))
    expect(copiarAlPortapapeles).toHaveBeenCalledWith('355400000000111')
    expect(await screen.findByTestId('aviso-breve')).toHaveTextContent('IMEI 355400000000111 copiado')
  })

  it('al cerrar la hoja el foco vuelve al «⋯» que la abrió', async () => {
    simularMovil()
    abrir()
    const tarjeta = await screen.findByRole('article', { name: 'Asignación A20260915_29' })
    const mas = within(tarjeta).getByRole('button', { name: 'Más acciones' })
    await userEvent.click(mas)
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(mas).toHaveFocus())
  })

  it('el supertécnico tiene «Borrar asignación», que pide la confirmación de siempre', async () => {
    simularMovil()
    abrir(SESION_SUPER)
    const tarjeta = await screen.findByRole('article', { name: 'Asignación A20260915_29' })
    await userEvent.click(within(tarjeta).getByRole('button', { name: 'Más acciones' }))
    await userEvent.click(screen.getByRole('button', { name: 'Borrar asignación' }))
    expect(await screen.findByText('Borrar asignación A20260915_29')).toBeInTheDocument()
  })
})

describe('PendientesPage: aviso «Sin actualizar» en el pie (spec 2026-12-17)', () => {
  it('si falla el refresco de su lista, la etiqueta del pie pasa a ámbar con la hora de la última carga buena', async () => {
    const { queryClient } = abrir()
    const etiqueta = await screen.findByRole('button', { name: /^Actualizado \d\d:\d\d$/ })
    const hora = etiqueta.textContent!.slice(-5)
    server.use(http.get('*/api/reparaciones/asignaciones', () => HttpResponse.text('boom', { status: 503 })))
    // Lo que harían el sondeo, el foco o un aviso en directo.
    await queryClient.refetchQueries()
    expect(await screen.findByRole('button', { name: `Sin actualizar desde ${hora} · pulsa para reintentar` })).toBeInTheDocument()
  })
})
