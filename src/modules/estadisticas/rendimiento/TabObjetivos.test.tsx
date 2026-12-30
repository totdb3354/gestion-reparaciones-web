import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { describe, expect, it } from 'vitest'
import { renderConProviders, SESION_RENDIMIENTO } from '@/test/render'
import { server } from '@/test/server'
import { TabObjetivos } from './TabObjetivos'

const GUARDADOS = { pesoMedia: 10, pesoMejor: 25, minEquipo: 60, minObjetivo: 20 }
const PREVIA = [{ idTec: 1, nombre: 'Técnico A', papel: 'TALLER', nivel: 15.4, usaMediana: false, racha: 16.0, semana: 18.4, objetivoActual: 16.58, objetivoNuevo: 17.8 }]

async function cambiarPesoMejor(user: ReturnType<typeof userEvent.setup>, valor: string) {
  const campo = await screen.findByLabelText('Peso de la referencia del mejor (%)')
  await user.clear(campo)
  await user.type(campo, valor)
}

describe('pestaña Objetivos', () => {
  it('si falla la lectura, el aviso en vez de «Cargando…» para siempre', async () => {
    server.use(http.get('*/api/rendimiento/objetivos', () => HttpResponse.json({ mensaje: 'fallo' }, { status: 500 })))
    renderConProviders(<TabObjetivos />, { sesion: SESION_RENDIMIENTO })
    // Un 5xx abre además el diálogo global de conexión (queryClient.test.tsx): se cierra antes de mirar la pestaña.
    await userEvent.click(await screen.findByRole('button', { name: 'Aceptar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar los objetivos.')
    expect(screen.queryByText('Cargando…')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument()
  })
  it('cuatro campos con los nombres nuevos y la fórmula con los pesos vigentes', async () => {
    server.use(http.get('*/api/rendimiento/objetivos', () => HttpResponse.json(GUARDADOS)))
    renderConProviders(<TabObjetivos />, { sesion: SESION_RENDIMIENTO })
    expect(await screen.findByLabelText('Peso de la media de los mejores tramos (%)')).toHaveValue('10')
    expect(screen.getByLabelText('Peso de la referencia del mejor (%)')).toHaveValue('25')
    expect(screen.getByLabelText('Jornadas seguidas del mejor tramo')).toHaveValue('20')
    expect(screen.getByLabelText('Jornadas mínimas para contar en el equipo')).toHaveValue('60')
    expect(screen.getByText('objetivo = mejor tramo + 10 % × (media de los mejores tramos − mejor tramo) + 25 % × (referencia − mejor tramo), cada parte solo si es positiva')).toBeInTheDocument()
  })

  it('los dos pesos juntos tienen que sumar menos de 100', async () => {
    server.use(http.get('*/api/rendimiento/objetivos', () => HttpResponse.json(GUARDADOS)))
    const user = userEvent.setup()
    renderConProviders(<TabObjetivos />, { sesion: SESION_RENDIMIENTO })
    await cambiarPesoMejor(user, '90')
    expect(screen.getByRole('alert')).toHaveTextContent('Los dos pesos juntos tienen que sumar menos de 100.')
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled()
  })

  it('las jornadas del mejor tramo van de 5 a 120, con el mismo texto que el servidor', async () => {
    server.use(http.get('*/api/rendimiento/objetivos', () => HttpResponse.json(GUARDADOS)))
    const user = userEvent.setup()
    renderConProviders(<TabObjetivos />, { sesion: SESION_RENDIMIENTO })
    const campo = await screen.findByLabelText('Jornadas seguidas del mejor tramo')
    await user.clear(campo)
    await user.type(campo, '4')
    expect(screen.getByRole('alert')).toHaveTextContent('Las jornadas del mejor tramo van de 5 a 120.')
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled()
  })

  it('la vista previa enseña mejor tramo y mejor semana', async () => {
    server.use(
      http.get('*/api/rendimiento/objetivos', () => HttpResponse.json(GUARDADOS)),
      http.post('*/api/rendimiento/objetivos/previa', () => HttpResponse.json([
        { idTec: 1, nombre: 'Técnico D', papel: 'TALLER', nivel: 14.8, usaMediana: false, racha: 16.0, semana: 18.4, objetivoActual: 17.8, objetivoNuevo: 18.12 },
      ])),
    )
    const user = userEvent.setup()
    renderConProviders(<TabObjetivos />, { sesion: SESION_RENDIMIENTO })
    await cambiarPesoMejor(user, '30')
    const tabla = await screen.findByRole('table', { name: 'Vista previa de objetivos' })
    expect(within(tabla).getByRole('columnheader', { name: 'Mejor tramo' })).toBeInTheDocument()
    expect(within(tabla).getByText('18,4')).toBeInTheDocument()
    expect(within(tabla).getByText('17,8 → 18,1')).toBeInTheDocument()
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
    expect(within(dialogo).getByText('Peso de la referencia del mejor: 25 → 50')).toBeInTheDocument()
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
