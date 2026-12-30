import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderConProviders, SESION_RENDIMIENTO } from '@/test/render'
import { server } from '@/test/server'
import { RendimientoPage } from './RendimientoPage'
import { DATOS_100, PRIMER_DIA } from './dias100/test/datos100'

// El calendario tiene sus propias pruebas.
vi.mock('./dias100/Calendario', () => ({ Calendario: () => null }))

const { abrirPanelCarga } = vi.hoisted(() => ({ abrirPanelCarga: vi.fn() }))
vi.mock('@/shared/lib/panelCarga', async (orig) => ({ ...(await orig<typeof import('@/shared/lib/panelCarga')>()), abrirPanelCarga }))

describe('Rendimiento', () => {
  beforeEach(() => {
    abrirPanelCarga.mockClear()
    server.use(
      http.get('*/api/rendimiento/dias-100', () => HttpResponse.json(DATOS_100)),
      http.get('*/api/rendimiento/tecnicos', () => HttpResponse.json({
        hasta: '2026-12-15', taller: { esteMes: null, mesAnterior: null, estaSemana: null, semanaAnterior: null }, produccion: { puntos: 0, telefonos: 0, puntosExtra: 0, telefonosExtra: 0, puntosApoyo: 0, telefonosApoyo: 0 }, media: null, mejor: null, parametros: null, filas: [],
          equipo: { nivel: null, objetivo: null, esteMes: null, mesAnterior: null, estaSemana: null, semanaAnterior: null, horasExtraMes: 0 }, apoyo: [],
      })),
      http.get('*/api/rendimiento/estimacion', () => HttpResponse.json([])),
      http.get('*/api/rendimiento/puntos-fila', () => HttpResponse.json({ filas: [], reglas: [], registro: [] })),
      http.post('*/api/rendimiento/objetivos/previa', () => HttpResponse.json([])),
      http.get('*/api/rendimiento/objetivos', () => HttpResponse.json({ pesoMedia: 10, pesoMejor: 20, minEquipo: 60, minObjetivo: 20 })),
    )
  })
  it('cuatro pestañas; «Técnicos» por defecto y la elegida en la URL', async () => {
    const user = userEvent.setup()
    renderConProviders(<RendimientoPage />, { sesion: SESION_RENDIMIENTO, ruta: '/estadisticas/rendimiento' })
    // El título dice lo mismo que el menú (la de la 1.15.0 es «Rendimiento del taller»).
    expect(screen.getByRole('heading', { level: 1, name: 'Carga por puntos' })).toBeInTheDocument()
    const tabs = within(screen.getByRole('tablist')).getAllByRole('tab')
    expect(tabs.map((t) => t.textContent)).toEqual(['Técnicos', 'Días al 100 %', 'Puntos', 'Objetivos'])
    expect(screen.getByRole('tab', { name: 'Técnicos' })).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByRole('tab', { name: 'Objetivos' }))
    expect(screen.getByRole('tab', { name: 'Objetivos' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Técnicos' })).toHaveAttribute('aria-selected', 'false')
  })
  it('la pestaña de la URL se respeta', () => {
    renderConProviders(<RendimientoPage />, { sesion: SESION_RENDIMIENTO, ruta: '/estadisticas/rendimiento?pestana=objetivos', patron: '/estadisticas/rendimiento' })
    expect(screen.getByRole('tab', { name: 'Objetivos' })).toHaveAttribute('aria-selected', 'true')
  })
  it('?pestana=estimacion (enlaces viejos) abre «Puntos», con las dos tablas', async () => {
    renderConProviders(<RendimientoPage />, { sesion: SESION_RENDIMIENTO, ruta: '/estadisticas/rendimiento?pestana=estimacion', patron: '/estadisticas/rendimiento' })
    expect(screen.getByRole('tab', { name: 'Puntos' })).toHaveAttribute('aria-selected', 'true')
    expect(await screen.findByRole('table', { name: 'Puntos por fila' })).toBeInTheDocument()
    expect(await screen.findByRole('table', { name: 'Estimación por asignación' })).toBeInTheDocument()
  })
  it('«Días al 100 %»: su pestaña y hasta qué día llegan los datos', async () => {
    const user = userEvent.setup()
    renderConProviders(<RendimientoPage />, { sesion: SESION_RENDIMIENTO, ruta: '/estadisticas/rendimiento' })
    await user.click(screen.getByRole('tab', { name: 'Días al 100 %' }))
    expect(screen.getByRole('tab', { name: 'Días al 100 %' })).toHaveAttribute('aria-selected', 'true')
    expect(await screen.findByRole('table', { name: 'Resumen por técnico' })).toBeInTheDocument()
    expect(screen.getByText('Datos hasta ayer, 28/12')).toBeInTheDocument()
  })
  it('«Días al 100 %» el día que empieza el histórico', async () => {
    server.use(http.get('*/api/rendimiento/dias-100', () => HttpResponse.json(PRIMER_DIA)))
    renderConProviders(<RendimientoPage />, { sesion: SESION_RENDIMIENTO, ruta: '/estadisticas/rendimiento?pestana=dias-100', patron: '/estadisticas/rendimiento' })
    expect(await screen.findByText('Hoy, 29/12/2026, es el primer día')).toBeInTheDocument()
    expect(screen.getByText('Se llenará a partir de mañana')).toBeInTheDocument()
  })
  it('el botón «Carga técnicos» abre el panel flotante', async () => {
    const user = userEvent.setup()
    renderConProviders(<RendimientoPage />, { sesion: SESION_RENDIMIENTO, ruta: '/estadisticas/rendimiento' })
    await user.click(screen.getByRole('button', { name: 'Carga técnicos' }))
    expect(abrirPanelCarga).toHaveBeenCalled()
  })
})
