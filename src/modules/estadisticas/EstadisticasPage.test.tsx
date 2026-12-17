import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { useLocation } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { renderConProviders, SESION_ADMIN, SESION_TEC } from '@/test/render'
import { server } from '@/test/server'
import { EstadisticasPage } from './EstadisticasPage'
import { RequiereAdminEstadisticas } from './rutas'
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

describe('Estadísticas › Rendimiento (1.12.0)', () => {
  it('cuatro pestañas y el selector de días en Hoy/Ayer', async () => {
    montar('/estadisticas/dia')
    for (const n of ['Hoy / Ayer', 'Equipo', 'Productividad', 'Datos y método']) expect(screen.getByRole('link', { name: n })).toBeInTheDocument()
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

  it('sin ADMIN no se entra', () => {
    renderConProviders(<RequiereAdminEstadisticas />, { sesion: SESION_TEC, ruta: '/estadisticas/dia' })
    expect(screen.queryByText('Rendimiento del taller')).not.toBeInTheDocument()
  })
})
