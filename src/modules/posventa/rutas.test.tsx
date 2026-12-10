import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { LifeBuoy } from 'lucide-react'
import { describe, expect, it } from 'vitest'
import { server } from '@/test/server'
import { renderConRouter, renderConProviders, SESION_ADMIN, SESION_SUPER, SESION_TEC } from '@/test/render'
import { BadgeIncidencias } from './BadgeIncidencias'
import { enlacesPosventa, RequiereAccesoPosventa } from './rutas'

describe('rutas del módulo de posventa', () => {
  it('«Incidencias» solo con LOGISTICA', () => {
    expect(enlacesPosventa(SESION_SUPER)).toEqual([{ to: '/posventa/incidencias', label: 'Incidencias', icono: LifeBuoy, badge: 'incidencias' }])
    expect(enlacesPosventa(SESION_ADMIN)).toHaveLength(1)
    expect(enlacesPosventa(SESION_TEC)).toEqual([])
    expect(enlacesPosventa(null)).toEqual([])
  })

  it('el técnico que entra por la dirección ve el aviso y no la página', async () => {
    renderConRouter([
      { element: <RequiereAccesoPosventa />, children: [{ path: '/posventa/incidencias', element: <p>pagina</p> }] },
      { path: '/reparaciones', element: <p>reparaciones</p> },
    ], { sesion: SESION_TEC, ruta: '/posventa/incidencias' })
    expect(await screen.findByText('reparaciones')).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Error' })).toHaveTextContent('No tienes acceso a Incidencias.')
    expect(screen.queryByText('pagina')).not.toBeInTheDocument()
  })

  it('Logística entra', async () => {
    renderConRouter([{ element: <RequiereAccesoPosventa />, children: [{ path: '/posventa/incidencias', element: <p>pagina</p> }] }],
      { sesion: SESION_SUPER, ruta: '/posventa/incidencias' })
    expect(await screen.findByText('pagina')).toBeInTheDocument()
  })
})

describe('BadgeIncidencias', () => {
  it('pinta el número de avisos', async () => {
    server.use(http.get('*/api/incidencias/contador', () => HttpResponse.json({ avisos: 6 })))
    renderConProviders(<BadgeIncidencias activo={false} />, { sesion: SESION_SUPER })
    expect(await screen.findByText('6')).toBeInTheDocument()
  })

  it('el contador es rojo, como los demás contadores urgentes', async () => {
    server.use(http.get('*/api/incidencias/contador', () => HttpResponse.json({ avisos: 6 })))
    renderConProviders(<BadgeIncidencias activo={false} />, { sesion: SESION_SUPER })
    const b = await screen.findByText('6')
    expect(b.className).toContain('bg-rojo-accion')
    expect(b.className).not.toContain('bg-azul-noche')
  })

  it('con 99 o más pinta 99+', async () => {
    server.use(http.get('*/api/incidencias/contador', () => HttpResponse.json({ avisos: 150 })))
    renderConProviders(<BadgeIncidencias activo={false} />, { sesion: SESION_SUPER })
    expect(await screen.findByText('99+')).toBeInTheDocument()
  })

  it('con 0 no pinta nada', async () => {
    const { container } = renderConProviders(<BadgeIncidencias activo={false} />, { sesion: SESION_SUPER })
    await new Promise((r) => setTimeout(r, 50))
    expect(container).toHaveTextContent('')
  })
})
