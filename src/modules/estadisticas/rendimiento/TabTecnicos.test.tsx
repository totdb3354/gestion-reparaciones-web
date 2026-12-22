import { screen, within } from '@testing-library/react'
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
  produccion: { puntos: 1240, telefonos: 412, puntosExtra: 96, telefonosExtra: 30, puntosApoyo: 21.5, telefonosApoyo: 9 },
  media: 16.3, mejor: 18.6,
  filas: [
    { idTec: 1, nombre: 'Técnico A', nivel: 15.4, jornadas: 80, usaMediana: false, objetivo: 16.6, esteMes: 17.0, mesAnterior: 15.0,
      estaSemana: 16.0, semanaAnterior: null, horasExtraMes: 3, horarioPropio: true, mediaGrupo: 17.6, mejorGrupo: 20.2,
      mesPorCategoria: [{ categoria: 'Pantalla', puntos: 120.5 }, { categoria: 'Batería', puntos: 60 }] },
    { idTec: 2, nombre: 'Técnico B', nivel: 12.3, jornadas: 12, usaMediana: false, objetivo: null, esteMes: null, mesAnterior: null,
      estaSemana: null, semanaAnterior: null, horasExtraMes: 0, horarioPropio: false, mediaGrupo: null, mejorGrupo: null, mesPorCategoria: [] },
  ],
  equipo: { nivel: 16.9, objetivo: 17.8, esteMes: 17.1, mesAnterior: 16.2, estaSemana: 17.5, semanaAnterior: 16.8, horasExtraMes: 1.5 },
  apoyo: [{ idTec: 9, nombre: 'Técnico Z', puntosMes: 21.5, telefonosMes: 9, puntosMesAnterior: 12, telefonosMesAnterior: 5,
            puntosSemana: 4, telefonosSemana: 2, puntosSemanaAnterior: 0, telefonosSemanaAnterior: 0 }],
}

describe('pestaña Técnicos', () => {
  beforeEach(() => server.use(
    http.get('*/api/rendimiento/tecnicos', () => HttpResponse.json(VISTA)),
    http.get('*/api/rendimiento/objetivos', () => HttpResponse.json({ pesoMedia: 10, pesoMejor: 20, minEquipo: 60, minObjetivo: 20 })),
  ))
  it('el taller arriba, la tabla del equipo con su media y su mejor, y la fila «Media del equipo»', async () => {
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    expect(await screen.findByText('Técnico A')).toBeInTheDocument()
    expect(screen.getByText(/Taller/)).toBeInTheDocument()
    expect(screen.getByText('120,5')).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Equipo' })).toBeInTheDocument()
    expect(screen.getByText('Media del equipo')).toBeInTheDocument()
    expect(screen.getByText(/media 16,3 · mejor 18,6/)).toBeInTheDocument()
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
  it('una sola tabla para el equipo, con su media, y el apoyo aparte', async () => {
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    const equipo = await screen.findByRole('table', { name: 'Equipo' })
    expect(within(equipo).getByText('Media del equipo')).toBeInTheDocument()
    expect(screen.queryByRole('table', { name: 'Reparación' })).not.toBeInTheDocument()
    const apoyo = screen.getByRole('table', { name: 'Apoyo' })
    expect(within(apoyo).getByText('Técnico Z')).toBeInTheDocument()
    expect(within(apoyo).getByText('21,5 (9)')).toBeInTheDocument()
    expect(screen.getByText(/media 16,3 · mejor 18,6/)).toBeInTheDocument()
  })
  it('lo que genera el taller: horario, horas extra y apoyo aparte', async () => {
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    expect(await screen.findByText(
      'Lo que genera el taller este mes: 1240,0 puntos y 412 teléfonos · + 96,0 de horas extra (30 teléfonos) · + 21,5 de apoyo (9 teléfonos)',
    )).toBeInTheDocument()
  })
  it('sin apoyo no sale la sección', async () => {
    server.use(http.get('*/api/rendimiento/tecnicos', () => HttpResponse.json({ ...VISTA, apoyo: [] })))
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    await screen.findByRole('table', { name: 'Equipo' })
    expect(screen.queryByRole('table', { name: 'Apoyo' })).not.toBeInTheDocument()
  })
})
