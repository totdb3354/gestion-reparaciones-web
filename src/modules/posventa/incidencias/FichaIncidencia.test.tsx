import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/test/server'
import { renderConProviders, SESION_SUPER } from '@/test/render'
import { fichaDe, HOY, LISTA } from '../test/datos'
import { FichaIncidencia } from './FichaIncidencia'

function abrir(id: number, onCerrar = vi.fn(), resumen: Record<string, unknown> = {}) {
  server.use(
    http.get('*/api/incidencias', () => HttpResponse.json(LISTA)),
    http.get('*/api/incidencias/:id', ({ params }) => HttpResponse.json((() => { const f = fichaDe(Number(params.id)); return { ...f, resumen: { ...f.resumen, ...resumen } } })())),
  )
  renderConProviders(<FichaIncidencia id={id} onCerrar={onCerrar} />, { sesion: SESION_SUPER, ruta: '/posventa/incidencias' })
  return { onCerrar, u: userEvent.setup() }
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(HOY)
})
afterEach(() => { cleanup(); vi.useRealTimers(); localStorage.clear() })

describe('FichaIncidencia', () => {
  it('R2051: de dónde viene el móvil (con enlace), técnico del ERP y lo que sabe el ERP', async () => {
    abrir(2051)
    expect(await screen.findByText('R2051')).toBeInTheDocument()
    expect(screen.getAllByText('Ha llegado').length).toBeGreaterThan(0)
    expect(screen.getByText('Copia de solo lectura. Esta incidencia se trabaja en la app externa (datos del 10/12 a las 02:00).')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'De dónde viene este móvil' })).toBeInTheDocument()
    const enlaces = screen.getAllByRole('link', { name: 'R2000' })
    expect(enlaces[0]).toHaveAttribute('href', expect.stringContaining('inc=2000'))
    expect(screen.getByText('técnico del ERP')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'R0901' })).toHaveAttribute('href', '/reparaciones/imeis/350000000012345')
    expect(screen.getByText('Es la primera vez.')).toBeInTheDocument()
  })

  it('R2051: avisos de la cabecera (sin venta, garantía) y los cinco pasos', async () => {
    abrir(2051)
    await screen.findByText('R2051')
    expect(screen.queryByText('Sin venta')).not.toBeInTheDocument()
    const pasos = screen.getByRole('heading', { name: 'El recorrido' }).parentElement as HTMLElement
    for (const p of ['Abierta', 'En camino', 'Ha llegado', 'Solución', 'De vuelta']) expect(within(pasos).getByText(p)).toBeInTheDocument()
    expect(within(pasos).getByText('20/11/2026')).toBeInTheDocument()
  })

  it('R2039: «Ya vino 2 veces», «Excel antiguo» y «sin emparejar»', async () => {
    abrir(2039)
    expect(await screen.findByText('Ya vino 2 veces')).toBeInTheDocument()
    expect(screen.getByText('Excel antiguo')).toBeInTheDocument()
    expect(screen.getByText('sin emparejar')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'R1620' })).toHaveAttribute('href', expect.stringContaining('inc=1620'))
    expect(screen.getByText('Fuera de garantía')).toBeInTheDocument()
    // «Becario» es una persona sin emparejar: el texto tal cual
    expect(screen.getByText(/Becario/)).toBeInTheDocument()
  })

  it('«Sin venta» sale con pedido PROF (sin mirar mayúsculas ni espacios) o en blanco', async () => {
    for (const pedido of ['PROF', 'prof', ' Prof ', '  ', '', null]) {
      cleanup()
      abrir(2051, vi.fn(), { pedido })
      await screen.findByText('R2051')
      expect(await screen.findByText('Sin venta')).toBeInTheDocument()
    }
  })

  it('«Fuera de garantía» sale en la cabecera', async () => {
    abrir(2051, vi.fn(), { fueraDeGarantia: true })
    await screen.findByText('R2051')
    expect(await screen.findByText('Fuera de garantía')).toBeInTheDocument()
  })

  it('R2044: «taller externo»', async () => {
    abrir(2044)
    await screen.findByText('R2044')
    expect(screen.getAllByText('taller externo').length).toBeGreaterThan(0)
  })

  it('las notas se despliegan', async () => {
    const { u } = abrir(2051)
    await screen.findByText('R2051')
    expect(screen.queryByText('La placa tiene humedad. Propongo reemplazo.')).not.toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: 'Notas (2)' }))
    expect(screen.getByText('La placa tiene humedad. Propongo reemplazo.')).toBeInTheDocument()
  })

  it('el historial agrupa por fecha y quién, en frases', async () => {
    const { u } = abrir(2047)
    await screen.findByText('R2047')
    const resumen = screen.getByText('Historial (3 cambios)')
    await u.click(resumen)
    const grupos = screen.getAllByTestId('momento')
    expect(grupos).toHaveLength(2)
    const mismo = grupos.find((g) => g.textContent?.includes('Logística 2')) as HTMLElement
    expect(mismo.textContent).toContain('Estado: Abierta → Ha llegado')
    expect(mismo.textContent).toContain('Caja: C0042')
    expect(screen.getByText('La crea.')).toBeInTheDocument()
  })

  it('R1990: «Importada del Excel (…)» y «Sin revisar»', async () => {
    const { u } = abrir(1990)
    await screen.findByText('R1990')
    expect(screen.getAllByText('Sin revisar').length).toBeGreaterThan(1)
    await u.click(screen.getByText(/Historial \(1 cambio/))
    expect(screen.getByText('Importada del Excel (datos del 19/11).')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Del Excel' })).toBeInTheDocument()
    expect(screen.getByText('no está en el stock de NSYS')).toBeInTheDocument()
    expect(screen.getByText('sin reparaciones en el taller')).toBeInTheDocument()
  })

  it('«Ver en grande» se recuerda', async () => {
    const { u } = abrir(2051)
    await screen.findByText('R2051')
    await u.click(screen.getByRole('button', { name: 'Ver en grande' }))
    expect(screen.getByRole('button', { name: 'Ver en panel' })).toBeInTheDocument()
    expect(localStorage.getItem('incidencias.fichaGrande')).toBe('1')
    cleanup()
    abrir(2051)
    expect(await screen.findByRole('button', { name: 'Ver en panel' })).toBeInTheDocument()
  })

  it('Escape y «Cerrar» cierran', async () => {
    const { u, onCerrar } = abrir(2051)
    await screen.findByText('R2051')
    await u.keyboard('{Escape}')
    expect(onCerrar).toHaveBeenCalledTimes(1)
    await u.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(onCerrar).toHaveBeenCalledTimes(2)
  })

  it('un 404 de la ficha dice «Esa incidencia no existe.»', async () => {
    server.use(
      http.get('*/api/incidencias', () => HttpResponse.json(LISTA)),
      http.get('*/api/incidencias/:id', () => new HttpResponse(null, { status: 404 })),
    )
    renderConProviders(<FichaIncidencia id={9999} onCerrar={vi.fn()} />, { sesion: SESION_SUPER, ruta: '/posventa/incidencias' })
    expect(await screen.findByText('Esa incidencia no existe.')).toBeInTheDocument()
  })
})
