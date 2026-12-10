import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/test/server'
import { renderConProviders, SESION_SUPER } from '@/test/render'
import type { EstadoEspejo, IncidenciasLista } from '@/shared/api/client'
import { ESPEJO_AL_DIA, fichaDe, HOY, IMPORTACIONES, LISTA } from '../test/datos'
import { FranjaEspejo } from './FranjaEspejo'
import { IncidenciasPage } from './IncidenciasPage'

function Ubicacion() {
  const l = useLocation()
  return <output data-testid="ubicacion">{l.pathname + l.search}</output>
}

function lista(l: IncidenciasLista = LISTA) {
  server.use(http.get('*/api/incidencias', () => HttpResponse.json(l)))
}

async function abrir(ruta = '/posventa/incidencias') {
  const u = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
  renderConProviders(<><IncidenciasPage /><Ubicacion /></>, { sesion: SESION_SUPER, ruta, patron: '/posventa/incidencias' })
  await screen.findByRole('tab', { name: /Por hacer/ })
  return u
}

const encabezados = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(HOY)
  lista()
})
afterEach(() => vi.useRealTimers())

describe('IncidenciasPage', () => {
  it('abre en «Por hacer › Me toca» con las secciones en orden', async () => {
    await abrir()
    expect(encabezados()).toEqual(['Revisar lo atascado 1', 'Recogidas por pedir 1', 'Ha llegado 1', 'En reparación 2', 'Lista para devolver 3'])
    expect(screen.getByRole('button', { name: 'Me toca' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByPlaceholderText('Buscar por número, cliente, pedido o IMEI')).toBeInTheDocument()
  })

  it('las pestañas llevan sus contadores', async () => {
    await abrir()
    expect(screen.getByRole('tab', { name: /Por hacer/ })).toHaveTextContent(/Por hacer\s*\d/)
    expect(screen.getByRole('tab', { name: /Abiertas/ })).toHaveTextContent('12')
    expect(screen.getByRole('tab', { name: /Finalizadas/ })).toHaveTextContent('4')
    expect(screen.getByRole('tab', { name: 'Tablero' })).toBeInTheDocument()
  })

  it('«Esperando» y «Todo» cambian las filas', async () => {
    const u = await abrir()
    await u.click(screen.getByRole('button', { name: 'Esperando' }))
    expect(screen.queryByText('R2047')).not.toBeInTheDocument()
    expect(screen.getByText('R2049')).toBeInTheDocument()
    expect(screen.getByText('R2053')).toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: 'Todo' }))
    expect(screen.getByText('R2047')).toBeInTheDocument()
    expect(screen.getByText('R2049')).toBeInTheDocument()
  })

  it('el aviso por tarde sale en rojo con su texto', async () => {
    await abrir()
    const texto = screen.getByText('Lleva 4 días sin revisar')
    expect(texto).toHaveClass('text-texto-error')
    expect(texto.closest('td')).toHaveTextContent('7 d')
  })

  it('las finales dicen «Tardó»', async () => {
    const u = await abrir()
    await u.click(screen.getByRole('tab', { name: /Finalizadas/ }))
    expect(within(screen.getByText('R2010').closest('tr') as HTMLElement).getByText(/^Tardó 10 d$/)).toBeInTheDocument()
  })

  it('los chips filtran', async () => {
    const u = await abrir()
    await u.click(screen.getByRole('button', { name: 'Todo' }))
    await u.click(screen.getByRole('button', { name: 'Fuera de garantía' }))
    expect(screen.getByText('R2039')).toBeInTheDocument()
    expect(screen.queryByText('R2047')).not.toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: 'Fuera de garantía' }))
    await u.click(screen.getByRole('button', { name: 'Comprado en la web' }))
    expect(screen.getByText('R2044')).toBeInTheDocument()
    expect(screen.queryByText('R2047')).not.toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: 'Comprado en la web' }))
    await u.click(screen.getByRole('button', { name: 'En el Simulador' }))
    expect(screen.getByText('R2047')).toBeInTheDocument()
    expect(screen.queryByText('R2044')).not.toBeInTheDocument()
  })

  it('la búsqueda en «Abiertas» dice dónde hay más y el enlace cambia de pestaña', async () => {
    const u = await abrir()
    await u.click(screen.getByRole('tab', { name: /Abiertas/ }))
    await u.type(screen.getByPlaceholderText('Buscar por número, cliente, pedido o IMEI'), 'Ejemplo')
    expect(screen.getByText(/Hay más en/)).toHaveTextContent('Hay más en Por hacer (2), Finalizadas (1)')
    await u.click(screen.getByRole('button', { name: 'Finalizadas (1)' }))
    expect(screen.getByRole('tab', { name: /Finalizadas/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('R2000')).toBeInTheDocument()
  })

  it('sin filas: «Nada por aquí.»', async () => {
    const u = await abrir()
    await u.type(screen.getByPlaceholderText('Buscar por número, cliente, pedido o IMEI'), 'zzzz')
    expect(screen.getByText('Nada por aquí.')).toBeInTheDocument()
  })

  it('el tablero tiene 7 columnas y nada arrastrable', async () => {
    const u = await abrir()
    await u.click(screen.getByRole('tab', { name: 'Tablero' }))
    const cols = screen.getAllByRole('heading', { level: 3 })
    expect(cols.map((c) => c.textContent)).toEqual(['Abierta 3', 'Ha llegado 1', 'En reparación 2', 'Esperando pieza 1', 'Esperando al cliente 1', 'Lista para devolver 3', 'Enviada de vuelta 2'])
    expect(document.querySelector('[draggable="true"]')).toBeNull()
    expect(screen.getByText('En la etapa 1 las tarjetas no se arrastran: se abre la ficha para mirar.')).toBeInTheDocument()
    expect(screen.getByText('4 d en este paso')).toHaveClass('text-texto-error')
  })

  it('el tablero pinta los días en el paso que manda el servidor', async () => {
    lista({ ...LISTA, incidencias: LISTA.incidencias.map((r) => (r.numero === 'R2047' ? { ...r, diasEnPaso: 99 } : r)) })
    const u = await abrir()
    await u.click(screen.getByRole('tab', { name: 'Tablero' }))
    expect(screen.getByText('99 d en este paso')).toHaveClass('text-texto-error')
  })

  it('pulsar una fila pone ?inc=', async () => {
    const u = await abrir()
    await u.click(screen.getByText('R2051'))
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('/posventa/incidencias?inc=2051')
    expect(screen.getByText('R2051').closest('tr')).toHaveAttribute('aria-selected', 'true')
  })

  it('pulsar una tarjeta del tablero pone ?inc=', async () => {
    const u = await abrir()
    await u.click(screen.getByRole('tab', { name: 'Tablero' }))
    await u.click(screen.getByText('R2048'))
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('?inc=2048')
  })

  it('la última columna lleva la marca y «se trabaja en la app externa»', async () => {
    await abrir()
    const fila = screen.getByText('R2047').closest('tr') as HTMLElement
    expect(within(fila).getByText('Te toca')).toBeInTheDocument()
    expect(within(fila).getByText('se trabaja en la app externa')).toBeInTheDocument()
  })

  it('el estado de las pestañas se recuerda al volver', async () => {
    const u = await abrir()
    await u.click(screen.getByRole('tab', { name: /Abiertas/ }))
    cleanup()
    await abrir()
    expect(screen.getAllByRole('tab', { name: /Abiertas/ }).some((t) => t.getAttribute('aria-selected') === 'true')).toBe(true)
  })

  it('el error de carga ofrece «Reintentar»', async () => {
    server.use(http.get('*/api/incidencias', () => new HttpResponse(null, { status: 500 })))
    const u = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
    renderConProviders(<IncidenciasPage />, { sesion: SESION_SUPER, ruta: '/posventa/incidencias', patron: '/posventa/incidencias' })
    expect(await screen.findByText('No se pudieron cargar las incidencias.')).toBeInTheDocument()
    lista()
    await u.click(screen.getByRole('button', { name: 'Reintentar' }))
    await waitFor(() => expect(screen.getByRole('tab', { name: /Por hacer/ })).toBeInTheDocument())
  })
})

describe('ficha y comprobación', () => {
  beforeEach(() => {
    server.use(
      http.get('*/api/incidencias/importaciones', () => HttpResponse.json(IMPORTACIONES)),
      http.get('*/api/incidencias/:id', ({ params }) => HttpResponse.json(fichaDe(Number(params.id)))),
    )
  })

  it('con ?inc=2051 sale la ficha y «Cerrar» quita inc', async () => {
    const u = await abrir('/posventa/incidencias?inc=2051')
    expect(await screen.findByRole('button', { name: 'Cerrar' })).toBeInTheDocument()
    expect(screen.getAllByText('R2051').length).toBeGreaterThan(1)
    await u.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(screen.getByTestId('ubicacion')).toHaveTextContent(/^\/posventa\/incidencias$/)
    expect(screen.queryByRole('button', { name: 'Cerrar' })).not.toBeInTheDocument()
  })

  it('«Comprobación» cierra la ficha y muestra la comprobación', async () => {
    const u = await abrir('/posventa/incidencias?inc=2051')
    await screen.findByRole('button', { name: 'Cerrar' })
    await u.click(screen.getByRole('button', { name: 'Comprobación' }))
    expect(await screen.findByRole('complementary', { name: 'Comprobación del espejo' })).toBeInTheDocument()
    expect(screen.getByTestId('ubicacion')).not.toHaveTextContent('inc=')
    expect(screen.getAllByRole('button', { name: 'Cerrar' })).toHaveLength(1)
  })

  it('el ejemplo numérico de la comprobación abre esa ficha y cierra la comprobación', async () => {
    const u = await abrir()
    await u.click(screen.getByRole('button', { name: 'Comprobación' }))
    await u.click(await screen.findByRole('link', { name: 'R1990' }))
    expect(screen.getByTestId('ubicacion')).toHaveTextContent('inc=1990')
    await waitFor(() => expect(screen.queryByRole('complementary', { name: 'Comprobación del espejo' })).not.toBeInTheDocument())
    expect(await screen.findByText('R1990', { selector: 'h2, h2 *' })).toBeInTheDocument()
  })
})

describe('franja del espejo', () => {
  const con = (e: Partial<EstadoEspejo>) => lista({ ...LISTA, espejo: { ...ESPEJO_AL_DIA, ...e } })

  it('al día', async () => {
    await abrir()
    expect(screen.getByRole('status', { name: 'Estado del espejo' })).toHaveTextContent(
      'Copia de solo lectura de la app externa · datos del 10/12 a las 02:00 · Las incidencias se siguen trabajando en la app externa.')
  })

  it('sin la copia de hoy', async () => {
    con({ faltaCopiaDeHoy: true, fechaDatos: '2026-12-09T01:00:00' })
    await abrir()
    expect(screen.getByRole('status', { name: 'Estado del espejo' })).toHaveTextContent('La copia de hoy no ha llegado: lo que ves es del 09/12 a las 02:00 · Las incidencias se siguen trabajando en la app externa.')
  })

  it('rechazada', async () => {
    con({ ultimoResultado: 'RECHAZADO', ultimoMotivo: 'trae 1.204 incidencias frente a 2.143', fechaDatos: '2026-12-09T01:00:00' })
    await abrir()
    expect(screen.getByRole('status', { name: 'Estado del espejo' })).toHaveTextContent('La copia del 10/12 no se aplicó (trae 1.204 incidencias frente a 2.143). Lo que ves es del 09/12 a las 02:00.')
  })

  it('en modo prueba', async () => {
    con({ modoPrueba: true })
    await abrir()
    expect(screen.getByRole('status', { name: 'Estado del espejo' })).toHaveTextContent('Copia de solo lectura de la app externa · datos del 10/12 a las 02:00 · Las incidencias se siguen trabajando en la app externa. Ojo: la app externa está en modo prueba (números PR…)')
  })

  it('rechazada y en modo prueba: las dos frases', async () => {
    con({ ultimoResultado: 'RECHAZADO', ultimoMotivo: 'trae 1.204 incidencias frente a 2.143', fechaDatos: '2026-12-09T01:00:00', modoPrueba: true })
    await abrir()
    expect(screen.getByRole('status', { name: 'Estado del espejo' })).toHaveTextContent(
      'La copia del 10/12 no se aplicó (trae 1.204 incidencias frente a 2.143). Lo que ves es del 09/12 a las 02:00. Ojo: la app externa está en modo prueba (números PR…)')
  })

  it('sin la copia de hoy y en modo prueba: las dos frases', async () => {
    con({ faltaCopiaDeHoy: true, fechaDatos: '2026-12-09T01:00:00', modoPrueba: true })
    await abrir()
    expect(screen.getByRole('status', { name: 'Estado del espejo' })).toHaveTextContent(
      'La copia de hoy no ha llegado: lo que ves es del 09/12 a las 02:00 · Las incidencias se siguen trabajando en la app externa. Ojo: la app externa está en modo prueba (números PR…)')
  })

  it('con error de importación: rojo, con el motivo y de cuándo son los datos', async () => {
    con({ ultimoResultado: 'ERROR', ultimoMotivo: 'java.io.IOException: Drive respondió 500', ultimoFichero: 'incidencias-2026-12-10.db', fechaDatos: '2026-12-09T01:00:00' })
    await abrir()
    const franja = screen.getByRole('status', { name: 'Estado del espejo' })
    expect(franja).toHaveTextContent('La copia del 10/12 no se pudo aplicar (java.io.IOException: Drive respondió 500). Lo que ves es del 09/12 a las 02:00.')
    expect(franja.className).toContain('text-texto-error')
  })

  it('con error y en modo prueba: las dos frases', async () => {
    con({ ultimoResultado: 'ERROR', ultimoMotivo: 'fallo', ultimoFichero: 'incidencias-2026-12-10.db', fechaDatos: '2026-12-09T01:00:00', modoPrueba: true })
    await abrir()
    expect(screen.getByRole('status', { name: 'Estado del espejo' })).toHaveTextContent(
      'La copia del 10/12 no se pudo aplicar (fallo). Lo que ves es del 09/12 a las 02:00. Ojo: la app externa está en modo prueba (números PR…)')
  })

  it('activo pero sin ningún dato todavía: la primera copia llega esta noche', async () => {
    con({ activo: true, fechaDatos: null, ultimoResultado: null, ultimoFichero: null, faltaCopiaDeHoy: true })
    await abrir()
    const franja = screen.getByRole('status', { name: 'Estado del espejo' })
    expect(franja).toHaveTextContent('Aún no hay datos del espejo: la primera copia llegará esta noche.')
    expect(franja).not.toHaveTextContent('del  ·')
  })

  it('espejo inactivo y sin datos', async () => {
    con({ activo: false, fechaDatos: null })
    await abrir()
    expect(screen.getByRole('status', { name: 'Estado del espejo' })).toHaveTextContent('El espejo de incidencias no está activo en este entorno.')
  })

  it('«Comprobación» avisa al padre', async () => {
    const alComprobar = vi.fn()
    const u = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
    render(<FranjaEspejo espejo={ESPEJO_AL_DIA} onComprobacion={alComprobar} />)
    await act(async () => { await u.click(screen.getByRole('button', { name: 'Comprobación' })) })
    expect(alComprobar).toHaveBeenCalled()
  })
})
