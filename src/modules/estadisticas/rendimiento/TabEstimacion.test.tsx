import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { describe, expect, it } from 'vitest'
import type { FilaEstimacionVista } from '@/shared/api/client'
import { renderConProviders, SESION_RENDIMIENTO } from '@/test/render'
import { server } from '@/test/server'
import { TabEstimacion } from './TabEstimacion'

const FILAS: FilaEstimacionVista[] = [
  { tipo: 'NORMAL', nombre: 'Reparación normal', puntos: 1.14, puntosErp: 1.14, aMano: false, casos: 640 },
  { tipo: 'CHASIS', nombre: 'Chasis', puntos: 3.38, puntosErp: 3.38, aMano: false, casos: 12 },
  { tipo: 'GLASS', nombre: 'Glass', puntos: 1.43, puntosErp: 1.43, aMano: false, casos: null },
  { tipo: 'PULIDO', nombre: 'Pulido', puntos: 0.75, puntosErp: 0.9, aMano: true, casos: 100 },
]

describe('tarjeta Estimación por asignación', () => {
  it('la tabla con los cuatro tipos y sus casos; cambiar un valor y confirmar manda el PUT', async () => {
    let cuerpo: unknown
    server.use(
      http.get('*/api/rendimiento/estimacion', () => HttpResponse.json(FILAS)),
      http.put('*/api/rendimiento/estimacion', async ({ request }) => { cuerpo = await request.json(); return new HttpResponse(null, { status: 204 }) }),
    )
    const user = userEvent.setup()
    renderConProviders(<TabEstimacion />, { sesion: SESION_RENDIMIENTO })
    expect(await screen.findByText('640 asignaciones')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Estimación por asignación' })).toBeInTheDocument()
    // lo que calcula el ERP, atenuado; lo puesto a mano, en negrita con su botón «↺ ERP …»
    expect(screen.getByRole('button', { name: 'Chasis: 3,38' })).toHaveClass('opacity-45')
    expect(screen.getByRole('button', { name: 'Pulido: 0,75' })).toHaveClass('font-bold')
    expect(screen.getByRole('button', { name: 'Volver al valor del ERP en Pulido (0,9)' })).toHaveTextContent('↺ ERP 0,9')
    expect(screen.getAllByText('pocas para calcular')).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'Reparación normal: 1,14' }))
    const input = screen.getByRole('textbox', { name: 'Reparación normal' })
    await user.clear(input)
    await user.type(input, '1,3{Enter}')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    const dialogo = await screen.findByRole('dialog')
    expect(within(dialogo).getByText('Reparación normal: 1,14 → 1,3 (a mano)')).toBeInTheDocument()
    expect(within(dialogo).getByText('Cambia la barra de arriba del panel desde ya.')).toBeInTheDocument()
    await user.click(within(dialogo).getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(cuerpo).toEqual([{ clave: 'NORMAL', puntos: 1.3 }]))
  })
})
