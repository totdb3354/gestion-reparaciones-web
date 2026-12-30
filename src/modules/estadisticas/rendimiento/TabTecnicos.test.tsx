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
  media: 17.7, mejor: 21.0, semanaMejor: 24.0, referencia: 22.5, idMejor: 3,
  parametros: { pesoMedia: 10, pesoMejor: 25, minEquipo: 60, minObjetivo: 20 },
  filas: [
    { idTec: 1, nombre: 'Técnico D', nivel: 14.8, jornadas: 168, usaMediana: false, objetivo: 17.8, esteMes: 15.9, mesAnterior: 15.3,
      estaSemana: 16.2, semanaAnterior: null, horasExtraMes: 0, horarioPropio: true, mediaGrupo: 17.7, mejorGrupo: 21.0,
      mesPorCategoria: [{ categoria: 'Batería', puntos: 88, unidades: 92 }, { categoria: 'Chasis', puntos: 63.8, unidades: 20 }],
      racha: 16.0, rachaDesde: '2026-10-06', rachaHasta: '2026-11-12', rachaDias: 27, semana: 18.4, semanaDesde: '2026-10-19', semanaDias: 5 },
    { idTec: 2, nombre: 'Técnico F', nivel: 15.5, jornadas: 12, usaMediana: false, objetivo: null, esteMes: null, mesAnterior: null,
      estaSemana: null, semanaAnterior: null, horasExtraMes: 0, horarioPropio: false, mediaGrupo: 17.7, mejorGrupo: 21.0,
      mesPorCategoria: [], racha: null, rachaDesde: null, rachaHasta: null, rachaDias: null, semana: null, semanaDesde: null, semanaDias: null },
    { idTec: 3, nombre: 'Técnico A', nivel: 19.2, jornadas: 221, usaMediana: false, objetivo: 21.375, esteMes: 21.6, mesAnterior: 20.7,
      estaSemana: 20.1, semanaAnterior: 22.0, horasExtraMes: 3.5, horarioPropio: false, mediaGrupo: 17.7, mejorGrupo: 21.0,
      mesPorCategoria: [], racha: 21.0, rachaDesde: '2026-11-25', rachaHasta: '2026-12-22', rachaDias: 20, semana: 24.0,
      semanaDesde: '2026-12-14', semanaDias: 5 },
  ],
  equipo: { nivel: 16.2, racha: 17.7, objetivo: 19.0, esteMes: 17.3, mesAnterior: 17.0, estaSemana: 17.1, semanaAnterior: 16.4, horasExtraMes: 4.5 },
  apoyo: [{ idTec: 9, nombre: 'Técnico Z', puntosMes: 21.5, telefonosMes: 9, puntosMesAnterior: 12, telefonosMesAnterior: 5,
            puntosSemana: 4, telefonosSemana: 2, puntosSemanaAnterior: 0, telefonosSemanaAnterior: 0 }],
}
const TEXTO_CABECERA = 'media de los mejores tramos 17,7 · mejor: Técnico A (mejor tramo 21,0 · mejor semana 24,0) · referencia 22,5'

describe('pestaña Técnicos', () => {
  beforeEach(() => server.use(
    http.get('*/api/rendimiento/tecnicos', () => HttpResponse.json(VISTA)),
    http.get('*/api/rendimiento/objetivos', () => HttpResponse.json({ pesoMedia: 10, pesoMejor: 25, minEquipo: 60, minObjetivo: 20 })),
  ))
  it('el taller arriba, la tabla del equipo con su media y su mejor, y la fila «Media del equipo»', async () => {
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    expect(await screen.findByText('Técnico D')).toBeInTheDocument()
    expect(screen.getByText(/Taller/)).toBeInTheDocument()
    expect(screen.getByText('120,5')).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Equipo' })).toBeInTheDocument()
    expect(screen.getByText('Media del equipo')).toBeInTheDocument()
    expect(screen.getByText(TEXTO_CABECERA)).toBeInTheDocument()
  })
  it('las etiquetas: aún no cuenta en el equipo y jornada reducida', async () => {
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    expect(await screen.findByText('12/60 jornadas: aún no cuenta en el equipo')).toBeInTheDocument()
    expect(screen.getByText('jornada reducida')).toBeInTheDocument()
  })
  it('columnas Mejor tramo y Mejor semana con sus fechas', async () => {
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    const tabla = await screen.findByRole('table', { name: 'Equipo' })
    expect(within(tabla).getByRole('columnheader', { name: 'Mejor tramo' })).toBeInTheDocument()
    expect(within(tabla).getByRole('columnheader', { name: 'Mejor semana' })).toBeInTheDocument()
    expect(within(tabla).getByText('06/10 – 12/11')).toBeInTheDocument()
    expect(within(tabla).getByText('sem. del 19/10')).toBeInTheDocument()
  })
  it('si el mejor ya no está entre las filas, la cabecera sale sin nombre', async () => {
    server.use(http.get('*/api/rendimiento/tecnicos', () => HttpResponse.json({ ...VISTA, idMejor: 99 })))
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    expect(await screen.findByText('media de los mejores tramos 17,7 · mejor: 21,0 · mejor semana 24,0 · referencia 22,5')).toBeInTheDocument()
  })
  it('al pulsar un técnico, la cuenta de su objetivo con mejor tramo, media y referencia, y los puntos por tipo con unidades', async () => {
    const user = userEvent.setup()
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    await user.click(await screen.findByRole('button', { name: /Técnico D/ }))
    expect(screen.getByText('16,0 + 10 % × (17,7 − 16,0) + 25 % × (22,5 − 16,0) = 17,8')).toBeInTheDocument()
    expect(screen.getByText(/Mejor tramo: 20 jornadas seguidas del 06\/10 al 12\/11/)).toBeInTheDocument()
    const linea = screen.getByText(/Puntos del mes por tipo/)
    expect(linea.textContent).toContain('Batería 88,0 (92 u.)')
  })
  it('el mejor ve primero de dónde sale la referencia', async () => {
    const user = userEvent.setup()
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    await user.click(await screen.findByRole('button', { name: /Técnico A/ }))
    expect(screen.getByText('Es el mejor del equipo: referencia = (mejor semana 24,0 + mejor tramo 21,0) ÷ 2 = 22,5')).toBeInTheDocument()
    expect(screen.getByText('21,0 + 25 % × (22,5 − 21,0) = 21,4')).toBeInTheDocument()
  })
  it('si ni la media ni la referencia lo superan, su objetivo es su mejor tramo', async () => {
    server.use(http.get('*/api/rendimiento/tecnicos', () => HttpResponse.json({ ...VISTA, referencia: 21.0 })))
    const user = userEvent.setup()
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    await user.click(await screen.findByRole('button', { name: /Técnico A/ }))
    expect(screen.getByText('Su objetivo es su mejor tramo: 21,4')).toBeInTheDocument()
  })
  it.each([
    ['sin mejor semana', null],
    ['con la mejor semana por debajo del mejor tramo', 18.0],
  ])('el mejor %s: la referencia es su mejor tramo', async (_caso, semanaMejor) => {
    server.use(http.get('*/api/rendimiento/tecnicos', () => HttpResponse.json({ ...VISTA, semanaMejor, referencia: 21.0 })))
    const user = userEvent.setup()
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    await user.click(await screen.findByRole('button', { name: /Técnico A/ }))
    expect(screen.getByText('Es el mejor del equipo: referencia = su mejor tramo (21,0)')).toBeInTheDocument()
  })
  it('sin mejor tramo: aún no tiene mejor tramo ni objetivo', async () => {
    const user = userEvent.setup()
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    await user.click(await screen.findByRole('button', { name: /Técnico F/ }))
    expect(screen.getByText('Con menos de 20 jornadas aún no tiene mejor tramo ni objetivo')).toBeInTheDocument()
  })
  it('la explicación usa los valores con que se calculó el mes, no los guardados después en Objetivos', async () => {
    server.use(http.get('*/api/rendimiento/objetivos', () => HttpResponse.json({ pesoMedia: 30, pesoMejor: 40, minEquipo: 90, minObjetivo: 35 })))
    const user = userEvent.setup()
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    expect(await screen.findByText('12/60 jornadas: aún no cuenta en el equipo')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Técnico D/ }))
    expect(screen.getByText('16,0 + 10 % × (17,7 − 16,0) + 25 % × (22,5 − 16,0) = 17,8')).toBeInTheDocument()
    expect(screen.getByText(/Mejor tramo: 20 jornadas seguidas del 06\/10 al 12\/11/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Técnico F/ }))
    expect(screen.getByText('Con menos de 20 jornadas aún no tiene mejor tramo ni objetivo')).toBeInTheDocument()
    expect(screen.getByText('Hasta 60 jornadas no cuenta en la media, el mejor ni la mediana del equipo')).toBeInTheDocument()
    expect(screen.queryByText(/30 %|40 %|35 jornadas|90 jornadas/)).not.toBeInTheDocument()
  })
  it('un mes sin valores guardados explica con los de Objetivos', async () => {
    server.use(
      http.get('*/api/rendimiento/tecnicos', () => HttpResponse.json({ ...VISTA, parametros: null })),
      http.get('*/api/rendimiento/objetivos', () => HttpResponse.json({ pesoMedia: 15, pesoMejor: 30, minEquipo: 50, minObjetivo: 25 })),
    )
    const user = userEvent.setup()
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    expect(await screen.findByText('12/50 jornadas: aún no cuenta en el equipo')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Técnico D/ }))
    expect(screen.getByText(/^16,0 \+ 15 % × \(17,7 − 16,0\) \+ 30 % × \(22,5 − 16,0\) = /)).toBeInTheDocument()
    expect(screen.getByText(/Mejor tramo: 25 jornadas seguidas del 06\/10 al 12\/11/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Técnico F/ }))
    expect(screen.getByText('Con menos de 25 jornadas aún no tiene mejor tramo ni objetivo')).toBeInTheDocument()
  })
  it('con los valores del mes, un fallo al leer Objetivos no impide ver la pestaña', async () => {
    server.use(http.get('*/api/rendimiento/objetivos', () => HttpResponse.json({ mensaje: 'fallo' }, { status: 500 })))
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    expect(await screen.findByText('12/60 jornadas: aún no cuenta en el equipo')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
  it('con los valores del mes no pide Objetivos', async () => {
    let lecturas = 0
    server.use(http.get('*/api/rendimiento/objetivos', () => { lecturas++; return HttpResponse.json({ pesoMedia: 10, pesoMejor: 25, minEquipo: 60, minObjetivo: 20 }) }))
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    expect(await screen.findByText('12/60 jornadas: aún no cuenta en el equipo')).toBeInTheDocument()
    expect(lecturas).toBe(0)
  })
  it('si falla la vista, el aviso en vez de «Cargando…»', async () => {
    server.use(http.get('*/api/rendimiento/tecnicos', () => HttpResponse.json({ mensaje: 'fallo' }, { status: 500 })))
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    // Un 5xx abre además el diálogo global de conexión (queryClient.test.tsx): se cierra antes de mirar la pestaña.
    await userEvent.click(await screen.findByRole('button', { name: 'Aceptar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar los datos de rendimiento.')
    expect(screen.queryByText('Cargando…')).not.toBeInTheDocument()
    expect(screen.queryByRole('table', { name: 'Equipo' })).not.toBeInTheDocument()
  })
  it('un mes sin valores guardados y un fallo al leer Objetivos: el aviso en vez de «Cargando…»', async () => {
    server.use(
      http.get('*/api/rendimiento/tecnicos', () => HttpResponse.json({ ...VISTA, parametros: null })),
      http.get('*/api/rendimiento/objetivos', () => HttpResponse.json({ mensaje: 'fallo' }, { status: 500 })),
    )
    renderConProviders(<TabTecnicos />, { sesion: SESION_RENDIMIENTO })
    // Un 5xx abre además el diálogo global de conexión (queryClient.test.tsx): se cierra antes de mirar la pestaña.
    await userEvent.click(await screen.findByRole('button', { name: 'Aceptar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar los datos de rendimiento.')
    expect(screen.queryByText('Cargando…')).not.toBeInTheDocument()
    expect(screen.queryByRole('table', { name: 'Equipo' })).not.toBeInTheDocument()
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
    expect(screen.getByText(TEXTO_CABECERA)).toBeInTheDocument()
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
