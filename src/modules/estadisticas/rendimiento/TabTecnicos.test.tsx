import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import type { VistaTecnicos } from '@/shared/api/client'
import { renderConProviders, SESION_RENDIMIENTO } from '@/test/render'
import { server } from '@/test/server'
import { TabTecnicos } from './TabTecnicos'

const VISTA: VistaTecnicos = {
  hasta: '2026-12-15',
  taller: { esteMes: 120.5, mesAnterior: 110.2, estaSemana: 118, semanaAnterior: 121 },
  grupos: [{
    papel: 'REPARACION', media: 16.9, mejor: 20.2,
    equipo: { nivel: 16.9, objetivo: 17.8, esteMes: 17.1, mesAnterior: 16.2, estaSemana: 17.5, semanaAnterior: 16.8, horasExtraMes: 1.5 },
    filas: [
      { idTec: 1, nombre: 'Técnico A', nivel: 15.4, jornadas: 80, usaMediana: false, objetivo: 16.6, esteMes: 17.0, mesAnterior: 15.0,
        estaSemana: 16.0, semanaAnterior: null, horasExtraMes: 3, horarioPropio: true, mediaGrupo: 17.6, mejorGrupo: 20.2,
        mesPorCategoria: [{ categoria: 'Pantalla', puntos: 120.5 }, { categoria: 'Batería', puntos: 60 }] },
      { idTec: 2, nombre: 'Técnico B', nivel: 12.3, jornadas: 12, usaMediana: false, objetivo: null, esteMes: null, mesAnterior: null,
        estaSemana: null, semanaAnterior: null, horasExtraMes: 0, horarioPropio: false, mediaGrupo: null, mejorGrupo: null, mesPorCategoria: [] },
    ],
  }],
}

describe('pestaña Técnicos', () => {
  beforeEach(() => server.use(
    http.get('*/api/rendimiento/tecnicos', () => HttpResponse.json(VISTA)),
    http.get('*/api/rendimiento/objetivos', () => HttpResponse.json({ pesoMedia: 10, pesoMejor: 20, minEquipo: 60, minObjetivo: 20 })),
  ))
  it('el taller arriba, una tabla por grupo con su media y su mejor, y la fila «Media del grupo»', async () => {
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    expect(await screen.findByText('Técnico A')).toBeInTheDocument()
    expect(screen.getByText(/Taller/)).toBeInTheDocument()
    expect(screen.getByText('120,5')).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Reparación' })).toBeInTheDocument()
    expect(screen.getByText('Media del grupo')).toBeInTheDocument()
    expect(screen.getByText(/media 16,9 · mejor 20,2/)).toBeInTheDocument()
  })
  it('las etiquetas: aún no cuenta en el equipo y jornada reducida', async () => {
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    expect(await screen.findByText('12/60 jornadas: aún no cuenta en el equipo')).toBeInTheDocument()
    expect(screen.getByText('jornada reducida')).toBeInTheDocument()
  })
  it('al pulsar un técnico, cómo sale su objetivo y sus puntos del mes por tipo', async () => {
    const user = userEvent.setup()
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    await user.click(await screen.findByRole('button', { name: /Técnico A/ }))
    expect(screen.getByText('15,4 + 10 % × (17,6 − 15,4) + 20 % × (20,2 − 15,4) = 16,6')).toBeInTheDocument()
    expect(screen.getByText('Pantalla')).toBeInTheDocument()
  })
  it('la línea del Taller dice con qué compara cada flecha; sin cifra anterior, sin flecha', async () => {
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    const linea = (await screen.findByText(/Taller/)).closest('p')
    expect(linea?.textContent).toBe('Taller · 120,5 puntos al día este mes (▲ 10,3 frente al anterior) · 118,0 esta semana (▼ 3,0)')
  })
  it('sin cifra anterior no hay paréntesis', async () => {
    server.use(http.get('*/api/rendimiento/tecnicos', () => HttpResponse.json({ ...VISTA, taller: { esteMes: 120.5, mesAnterior: null, estaSemana: 118, semanaAnterior: null } })))
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    const linea = (await screen.findByText(/Taller/)).closest('p')
    expect(linea?.textContent).toBe('Taller · 120,5 puntos al día este mes · 118,0 esta semana')
  })
})
