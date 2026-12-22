import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { useLocation } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { MSG_SIN_PERMISOS } from '@/shared/api/errors'
import { renderConProviders, renderConRouter, SESION_ADMIN } from '@/test/render'
import { server } from '@/test/server'
import { EstadisticasPage } from './EstadisticasPage'
import { EntradaEstadisticas, RequiereAdminEstadisticas } from './rutas'
import { periodo } from './test/datos'

const periodos = {
  calculadoA: '12:40',
  dias: [periodo({ id: 'dia:2026-12-15', tipo: 'dia', etiqueta: 'Hoy, martes 15 de diciembre', desde: '2026-12-15', hasta: '2026-12-15', enCurso: true }),
         periodo({ id: 'dia:2026-12-14', tipo: 'dia', etiqueta: 'Lunes 14 de diciembre', desde: '2026-12-14', hasta: '2026-12-14' })],
  otros: [periodo({ id: 'ult7', tipo: 'ult7', etiqueta: 'Últimos 7 días (9-dic a 15-dic)' }),
          periodo({ festivos: [{ fecha: '2026-12-08', nombre: 'Festivo de prueba' }], laborables: 4 })],
}

beforeEach(() => {
  server.use(http.get('*/api/estadisticas/periodos', () => HttpResponse.json(periodos)))
})

function Direccion() {
  return <output data-testid="direccion">{useLocation().search}</output>
}

const montar = (ruta: string, sesion = SESION_ADMIN) =>
  renderConProviders(<><EstadisticasPage /><Direccion /></>, { sesion, ruta, patron: '/estadisticas/:pestana' })

describe('Estadísticas › Rendimiento (1.15.0)', () => {
  it('cuatro pestañas y el selector de días en Hoy/Ayer', async () => {
    montar('/estadisticas/dia')
    const pestanas = screen.getByRole('navigation', { name: 'Pestañas de Estadísticas' })
    for (const n of ['Hoy / Ayer', 'Equipo', 'Productividad', 'Datos y método']) expect(within(pestanas).getByRole('link', { name: n })).toBeInTheDocument()
    const sel = await screen.findByLabelText('Día')
    expect(sel).toHaveDisplayValue('Hoy, martes 15 de diciembre (en vivo)')
  })

  it('en Equipo el selector es de periodos, marca los que tienen festivo y abre en los últimos 7 días', async () => {
    montar('/estadisticas/equipo')
    const sel = await screen.findByLabelText('Periodo')
    expect(sel).toHaveDisplayValue('Últimos 7 días (9-dic a 15-dic)')
    expect(screen.getByRole('option', { name: 'Semana del 7-dic al 13-dic · con festivo' })).toBeInTheDocument()
  })

  it('cambiar de periodo lo deja en la dirección', async () => {
    montar('/estadisticas/equipo')
    await userEvent.selectOptions(await screen.findByLabelText('Periodo'), 'semana:2026-12-07')
    expect(screen.getByTestId('direccion').textContent).toContain('periodo=semana%3A2026-12-07')
  })

  it('el periodo de la dirección se conserva al cambiar de pestaña', async () => {
    montar('/estadisticas/equipo?periodo=semana%3A2026-12-07')
    await userEvent.click(await screen.findByRole('link', { name: 'Productividad' }))
    expect(screen.getByTestId('direccion').textContent).toContain('periodo=semana%3A2026-12-07')
  })

  it('el pie lleva a Datos y método conservando la dirección; en Datos y método no hay pie ni periodo', async () => {
    montar('/estadisticas/equipo?periodo=semana%3A2026-12-07')
    const pie = await screen.findByText(/Cómo se calcula cada dato, de dónde sale/)
    await userEvent.click(within(pie).getByRole('link', { name: 'Datos y método' }))
    expect(within(screen.getByRole('navigation', { name: 'Pestañas de Estadísticas' })).getByRole('link', { name: 'Datos y método' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByTestId('direccion').textContent).toContain('periodo=semana%3A2026-12-07')
    expect(screen.queryByText(/Cómo se calcula cada dato, de dónde sale/)).toBeNull()
    expect(screen.queryByLabelText('Periodo')).toBeNull()
  })

  it('un periodo o un día que no están en las listas vuelven a los de siempre', async () => {
    montar('/estadisticas/equipo?periodo=inventado')
    expect(await screen.findByLabelText('Periodo')).toHaveDisplayValue('Últimos 7 días (9-dic a 15-dic)')
  })

  it('un día desconocido enseña hoy', async () => {
    montar('/estadisticas/dia?fecha=1999-01-01')
    expect(await screen.findByLabelText('Día')).toHaveDisplayValue('Hoy, martes 15 de diciembre (en vivo)')
  })

  it('una pestaña desconocida va a Hoy / Ayer conservando la dirección', async () => {
    renderConRouter([
      { path: '/estadisticas/:pestana', element: <><EstadisticasPage /><Direccion /></> },
    ], { sesion: SESION_ADMIN, ruta: '/estadisticas/nada?periodo=ult7' })
    expect(await screen.findByLabelText('Día')).toBeInTheDocument()
    expect(screen.getByTestId('direccion').textContent).toBe('?periodo=ult7')
  })

  it('mientras llegan los periodos dice que está cargando', () => {
    server.use(http.get('*/api/estadisticas/periodos', () => new Promise(() => {})))
    montar('/estadisticas/dia')
    expect(screen.getByText('Cargando estadísticas…')).toBeInTheDocument()
  })

  it('si falla, avisa y «Reintentar» vuelve a pedirlos', async () => {
    let n = 0
    server.use(http.get('*/api/estadisticas/periodos', () => (++n === 1 ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(periodos))))
    montar('/estadisticas/dia')
    const alerta = await screen.findByRole('alert')
    expect(alerta).toHaveTextContent('No se pudieron cargar las estadísticas')
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByLabelText('Día')).toBeInTheDocument()
  })
})

describe('Estadísticas › acceso solo ADMIN', () => {
  const base = { idUsu: 9, nombreUsuario: 'persona', rol: 'TECNICO', token: 'jwt', passwordTemporal: false }
  const con = (roles: string[], rol = roles[0]) => ({ ...base, rol, roles, idTec: 3 })
  const arbol = [
    { path: '/reparaciones', element: <p>Contenido de reparaciones</p> },
    // Como en el router: /estadisticas reparte según el rol, fuera de la guarda de la 1.15.0.
    { path: '/estadisticas', element: <EntradaEstadisticas /> },
    { element: <RequiereAdminEstadisticas />, children: [
      { path: '/estadisticas/:pestana', element: <EstadisticasPage /> },
    ] },
  ]

  it.each([['TECNICO'], ['SUPERTECNICO'], ['LOGISTICA'], ['TECNICO', 'LOGISTICA']])('%s sin ADMIN sale a /reparaciones con el aviso', async (...roles) => {
    renderConRouter(arbol, { sesion: con(roles), ruta: '/estadisticas/dia' })
    expect(await screen.findByText('Contenido de reparaciones')).toBeInTheDocument()
    expect(screen.getByText(MSG_SIN_PERMISOS)).toBeInTheDocument()
    expect(screen.queryByText('Rendimiento del taller')).not.toBeInTheDocument()
  })

  it('/estadisticas sin ADMIN ni RENDIMIENTO: el aviso y a /reparaciones', async () => {
    renderConRouter(arbol, { sesion: con(['SUPERTECNICO']), ruta: '/estadisticas' })
    expect(await screen.findByText('Contenido de reparaciones')).toBeInTheDocument()
    expect(screen.getByText(MSG_SIN_PERMISOS)).toBeInTheDocument()
  })

  it('ADMIN junto a otros roles llega a la página, y /estadisticas conserva la dirección al redirigir', async () => {
    const { router } = renderConRouter(arbol, { sesion: con(['TECNICO', 'LOGISTICA', 'ADMIN'], 'ADMIN'), ruta: '/estadisticas?periodo=ult7' })
    expect(await screen.findByText('Rendimiento del taller')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/estadisticas/dia')
    expect(router.state.location.search).toBe('?periodo=ult7')
    expect(screen.queryByText(MSG_SIN_PERMISOS)).not.toBeInTheDocument()
  })
})
