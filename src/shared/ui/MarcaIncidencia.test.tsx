import { screen } from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '@/test/server'
import { renderConProviders, SESION_SUPER, SESION_TEC } from '@/test/render'
import { MarcaIncidencia } from './MarcaIncidencia'

const ABIERTOS = [{ imei: '350000000000001', idInc: 77, numero: 'R2051', estado: 'pieza' }]

describe('MarcaIncidencia (1.6.0)', () => {
  it('con Logística y el IMEI en el mapa, pastilla «Incidencia R2051» con título y enlace a la incidencia', async () => {
    server.use(http.get('*/api/incidencias/imeis-abiertos', () => HttpResponse.json(ABIERTOS)))
    renderConProviders(<MarcaIncidencia imei="350000000000001" />, { sesion: SESION_SUPER })
    const enlace = await screen.findByRole('link', { name: 'Incidencia R2051' })
    expect(enlace).toHaveAttribute('href', '/posventa/incidencias?inc=77')
    expect(enlace).toHaveAttribute('title', 'Incidencia abierta: Esperando pieza')
  })

  it('un IMEI que no está en el mapa no pinta nada', async () => {
    server.use(http.get('*/api/incidencias/imeis-abiertos', () => HttpResponse.json(ABIERTOS)))
    renderConProviders(<MarcaIncidencia imei="350000000000999" />, { sesion: SESION_SUPER })
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('un técnico no ve nada y no se hace la petición', async () => {
    let pedidas = 0
    server.use(http.get('*/api/incidencias/imeis-abiertos', () => { pedidas++; return HttpResponse.json(ABIERTOS) }))
    renderConProviders(<MarcaIncidencia imei="350000000000001" />, { sesion: SESION_TEC })
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByRole('link')).toBeNull()
    expect(pedidas).toBe(0)
  })
})
