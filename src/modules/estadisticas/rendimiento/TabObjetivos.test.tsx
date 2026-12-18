import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { describe, expect, it } from 'vitest'
import { renderConProviders, SESION_RENDIMIENTO } from '@/test/render'
import { server } from '@/test/server'
import { TabObjetivos } from './TabObjetivos'

const GUARDADOS = { pesoMedia: 10, pesoMejor: 20, minEquipo: 60, minObjetivo: 20 }
const PREVIA = [{ idTec: 1, nombre: 'Técnico A', papel: 'REPARACION', nivel: 15.4, usaMediana: false, objetivoActual: 16.58, objetivoNuevo: 17.8 }]

async function cambiarPesoMejor(user: ReturnType<typeof userEvent.setup>, valor: string) {
  const campo = await screen.findByLabelText('Peso del mejor (%)')
  await user.clear(campo)
  await user.type(campo, valor)
}

describe('pestaña Objetivos', () => {
  it('enseña los cuatro valores y la fórmula', async () => {
    server.use(http.get('*/api/rendimiento/objetivos', () => HttpResponse.json(GUARDADOS)))
    renderConProviders(<TabObjetivos />, { sesion: SESION_RENDIMIENTO })
    expect(await screen.findByLabelText('Peso de la media del grupo (%)')).toHaveValue('10')
    expect(screen.getByLabelText('Peso del mejor (%)')).toHaveValue('20')
    expect(screen.getByLabelText('Jornadas para contar en el equipo')).toHaveValue('60')
    expect(screen.getByLabelText('Jornadas para tener objetivo propio')).toHaveValue('20')
    expect(screen.getByText('objetivo = nivel + 10 % × (media − nivel) + 20 % × (mejor − nivel), cada parte solo si es mayor que su nivel')).toBeInTheDocument()
  })

  it('al cambiar un valor sale la vista previa (sin guardar nada)', async () => {
    let cuerpoPrevia: unknown
    let puts = 0
    server.use(
      http.get('*/api/rendimiento/objetivos', () => HttpResponse.json(GUARDADOS)),
      http.post('*/api/rendimiento/objetivos/previa', async ({ request }) => { cuerpoPrevia = await request.json(); return HttpResponse.json(PREVIA) }),
      http.put('*/api/rendimiento/objetivos', () => { puts++; return new HttpResponse(null, { status: 204 }) }),
    )
    const user = userEvent.setup()
    renderConProviders(<TabObjetivos />, { sesion: SESION_RENDIMIENTO })
    await cambiarPesoMejor(user, '50')
    const fila = await screen.findByRole('row', { name: /Técnico A/ })
    expect(within(fila).getByText('15,4')).toBeInTheDocument()
    expect(within(fila).getByText('16,6 → 17,8')).toBeInTheDocument()
    expect(cuerpoPrevia).toEqual({ ...GUARDADOS, pesoMejor: 50 })
    expect(puts).toBe(0)
  })

  it('guardar confirma con el aviso del día 1 y manda el PUT', async () => {
    let cuerpo: unknown
    server.use(
      http.get('*/api/rendimiento/objetivos', () => HttpResponse.json(GUARDADOS)),
      http.post('*/api/rendimiento/objetivos/previa', () => HttpResponse.json(PREVIA)),
      http.put('*/api/rendimiento/objetivos', async ({ request }) => { cuerpo = await request.json(); return new HttpResponse(null, { status: 204 }) }),
    )
    const user = userEvent.setup()
    renderConProviders(<TabObjetivos />, { sesion: SESION_RENDIMIENTO })
    await cambiarPesoMejor(user, '50')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    const dialogo = await screen.findByRole('dialog')
    expect(within(dialogo).getByText('Peso del mejor: 20 → 50')).toBeInTheDocument()
    expect(within(dialogo).getByText('Se aplica el día 1 del mes que viene.')).toBeInTheDocument()
    await user.click(within(dialogo).getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(cuerpo).toEqual({ ...GUARDADOS, pesoMejor: 50 }))
  })

  it('un 422 del servidor sale dentro del diálogo y el diálogo sigue abierto', async () => {
    server.use(
      http.get('*/api/rendimiento/objetivos', () => HttpResponse.json(GUARDADOS)),
      http.post('*/api/rendimiento/objetivos/previa', () => HttpResponse.json(PREVIA)),
      http.put('*/api/rendimiento/objetivos', () => HttpResponse.json({ message: 'Las jornadas de equipo no pueden bajar de las del objetivo.' }, { status: 422 })),
    )
    const user = userEvent.setup()
    renderConProviders(<TabObjetivos />, { sesion: SESION_RENDIMIENTO })
    await cambiarPesoMejor(user, '50')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    const dialogo = await screen.findByRole('dialog')
    await user.click(within(dialogo).getByRole('button', { name: 'Confirmar' }))
    expect(await within(dialogo).findByText('Las jornadas de equipo no pueden bajar de las del objetivo.')).toBeInTheDocument()
  })

  it('valores fuera de rango no dejan guardar ni piden vista previa', async () => {
    let previas = 0
    server.use(
      http.get('*/api/rendimiento/objetivos', () => HttpResponse.json(GUARDADOS)),
      http.post('*/api/rendimiento/objetivos/previa', () => { previas++; return HttpResponse.json(PREVIA) }),
    )
    const user = userEvent.setup()
    renderConProviders(<TabObjetivos />, { sesion: SESION_RENDIMIENTO })
    await cambiarPesoMejor(user, '150')
    expect(screen.getByText('Los pesos van de 0 a 100.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled()
    await new Promise((r) => setTimeout(r, 450))
    expect(previas).toBe(0)
  })
})
