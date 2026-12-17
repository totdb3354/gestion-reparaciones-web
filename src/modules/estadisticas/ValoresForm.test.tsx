import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, delay, http } from 'msw'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { renderConProviders, SESION_ADMIN } from '@/test/render'
import { server } from '@/test/server'
import { onAviso, type AvisoBreve } from '@/shared/ui/avisos'
import { ValoresForm } from './ValoresForm'

const base: Record<string, number> = { bateria: 1, chasis: 3, pantalla: 1.5, glass: 0.625, marco: 0.625, puerto_carga: 1.5, camara: 0.7, face_id: 1,
  digitalizador: 1, tapa: 1, otro: 0.75, pulido: 0.75, laser: 0.25, abrir: 0.375, cerrar: 0.375, revision: 0.2, comb_segunda: 0.5,
  comb_bateria_chasis: 0.25, comb_tope_otro: 1.5, comb_tope_telefono: 4, union_dias: 3 }
const valores = Object.entries(base).map(([clave, puntos]) => ({ clave, puntos }))
const GUARDAR = 'Guardar y recalcular'

async function escribir(etiqueta: RegExp, texto: string) {
  const campo = await screen.findByLabelText(etiqueta)
  await userEvent.clear(campo)
  await userEvent.type(campo, texto)
  return campo
}

const avisos: AvisoBreve[] = []
let baja = () => {}
beforeEach(() => { baja = onAviso((a) => avisos.push(a)) })
afterEach(() => { baja(); avisos.length = 0 })

describe('valores editables (1.12.0)', () => {
  it('cambiar el chasis dice qué cambia, recalcula los ejemplos y guarda solo eso', async () => {
    let cuerpo: unknown = null
    server.use(
      http.get('*/api/valores-dificultad', () => HttpResponse.json(valores)),
      http.put('*/api/valores-dificultad', async ({ request }) => { cuerpo = await request.json(); return new HttpResponse(null, { status: 200 }) }),
    )
    renderConProviders(<ValoresForm />, { sesion: SESION_ADMIN })
    await escribir(/^Chasis/, '2,5')
    expect(screen.getByText('1 cambio sin guardar: Chasis 3 → 2,5.')).toBeInTheDocument()
    expect(screen.getByTestId('ejemplo-chasis-bateria')).toHaveTextContent('2,75')
    await userEvent.click(screen.getByRole('button', { name: GUARDAR }))
    await waitFor(() => expect(cuerpo).toEqual([{ clave: 'chasis', puntos: 2.5 }]))
    await waitFor(() => expect(avisos).toEqual([{ texto: 'Guardado y en el Log. Estadísticas recalculadas.', tipo: 'ok' }]))
  })

  it('un valor fuera de rango no deja guardar', async () => {
    server.use(http.get('*/api/valores-dificultad', () => HttpResponse.json(valores)))
    renderConProviders(<ValoresForm />, { sesion: SESION_ADMIN })
    const pulido = await escribir(/^Pulido/, '120')
    expect(screen.getByText('Hay un valor no válido (de 0 a 99,99).')).toBeInTheDocument()
    expect(pulido).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('button', { name: GUARDAR })).toBeDisabled()
  })

  it('redondea a 3 decimales como el servidor: lo que se envía y lo que se enseña después es lo guardado', async () => {
    let cuerpo: unknown = null
    server.use(
      http.get('*/api/valores-dificultad', () => HttpResponse.json(valores)),
      http.put('*/api/valores-dificultad', async ({ request }) => { cuerpo = await request.json(); return new HttpResponse(null, { status: 200 }) }),
    )
    renderConProviders(<ValoresForm />, { sesion: SESION_ADMIN })
    const marco = await escribir(/^Marco/, '0,7006')
    expect(screen.getByText('1 cambio sin guardar: Marco 0,625 → 0,701.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: GUARDAR }))
    await waitFor(() => expect(cuerpo).toEqual([{ clave: 'marco', puntos: 0.701 }]))
    await waitFor(() => expect(marco).toHaveValue('0,701'))
  })

  it('un cambio de menos de 0,001 es «sin cambios» y no se envía', async () => {
    server.use(http.get('*/api/valores-dificultad', () => HttpResponse.json(valores)))
    renderConProviders(<ValoresForm />, { sesion: SESION_ADMIN })
    await escribir(/^Chasis/, '3,0004')
    expect(screen.getByText('Sin cambios.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: GUARDAR })).toBeDisabled()
  })

  it('la coma o el punto valen igual, y Deshacer vuelve a lo guardado', async () => {
    server.use(http.get('*/api/valores-dificultad', () => HttpResponse.json(valores)))
    renderConProviders(<ValoresForm />, { sesion: SESION_ADMIN })
    const bateria = await escribir(/^Batería$/, '1.5')
    expect(screen.getByText('1 cambio sin guardar: Batería 1 → 1,5.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(bateria).toHaveValue('1')
    expect(screen.getByText('Sin cambios.')).toBeInTheDocument()
  })

  it('un 422 del servidor se enseña debajo, no se da por guardado y se puede corregir', async () => {
    server.use(
      http.get('*/api/valores-dificultad', () => HttpResponse.json(valores)),
      http.put('*/api/valores-dificultad', () => HttpResponse.json({ message: 'El valor de chasis no es válido.' }, { status: 422 })),
    )
    renderConProviders(<ValoresForm />, { sesion: SESION_ADMIN })
    await escribir(/^Chasis/, '2')
    await userEvent.click(screen.getByRole('button', { name: GUARDAR }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No se han guardado los valores: El valor de chasis no es válido.')
    expect(screen.getByText('1 cambio sin guardar: Chasis 3 → 2.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: GUARDAR })).toBeEnabled()
    expect(avisos).toEqual([])
    await escribir(/^Chasis/, '2,5')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('mientras guarda, Guardar y los campos están desactivados: no se envía dos veces', async () => {
    let envios = 0
    server.use(
      http.get('*/api/valores-dificultad', () => HttpResponse.json(valores)),
      http.put('*/api/valores-dificultad', async () => { envios++; await delay(150); return new HttpResponse(null, { status: 200 }) }),
    )
    renderConProviders(<ValoresForm />, { sesion: SESION_ADMIN })
    const chasis = await escribir(/^Chasis/, '2')
    const guardar = screen.getByRole('button', { name: GUARDAR })
    await userEvent.click(guardar)
    await waitFor(() => expect(guardar).toBeDisabled())
    expect(chasis).toBeDisabled()
    await userEvent.click(guardar)
    await waitFor(() => expect(avisos).toHaveLength(1))
    expect(envios).toBe(1)
  })

  it('un corte de conexión al guardar no pone aviso propio y deja lo escrito sin guardar', async () => {
    server.use(
      http.get('*/api/valores-dificultad', () => HttpResponse.json(valores)),
      http.put('*/api/valores-dificultad', () => HttpResponse.error()),
    )
    renderConProviders(<ValoresForm />, { sesion: SESION_ADMIN })
    const chasis = await escribir(/^Chasis/, '2')
    await userEvent.click(screen.getByRole('button', { name: GUARDAR }))
    // El aviso lo pone el manejador general (un diálogo): el formulario no repite el suyo.
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText(GUARDAR)).toBeEnabled()
    expect(chasis).toHaveValue('2')
    expect(screen.getByText('1 cambio sin guardar: Chasis 3 → 2.')).toBeInTheDocument()
    expect(avisos).toEqual([])
  })

  it('una recarga con los mismos datos no pisa lo que se está escribiendo', async () => {
    server.use(http.get('*/api/valores-dificultad', () => HttpResponse.json(valores)))
    const { queryClient } = renderConProviders(<ValoresForm />, { sesion: SESION_ADMIN })
    const chasis = await escribir(/^Chasis/, '2')
    await queryClient.invalidateQueries({ queryKey: ['valores-dificultad'] })
    expect(chasis).toHaveValue('2')
    expect(screen.getByText('1 cambio sin guardar: Chasis 3 → 2.')).toBeInTheDocument()
  })

  it('si el servidor trae otros valores, los campos enseñan los nuevos', async () => {
    let actuales = valores
    server.use(http.get('*/api/valores-dificultad', () => HttpResponse.json(actuales)))
    const { queryClient } = renderConProviders(<ValoresForm />, { sesion: SESION_ADMIN })
    const chasis = await escribir(/^Chasis/, '2')
    actuales = valores.map((v) => (v.clave === 'chasis' ? { ...v, puntos: 3.5 } : v))
    await queryClient.invalidateQueries({ queryKey: ['valores-dificultad'] })
    await waitFor(() => expect(chasis).toHaveValue('3,5'))
    expect(screen.getByText('Sin cambios.')).toBeInTheDocument()
  })

  it('si no cargan los valores sale el aviso con «Reintentar» (una sola vez) y recarga', async () => {
    let ok = false
    server.use(http.get('*/api/valores-dificultad', () => (ok ? HttpResponse.json(valores) : HttpResponse.json({ message: 'x' }, { status: 422 }))))
    renderConProviders(<ValoresForm />, { sesion: SESION_ADMIN })
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar los valores')
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    ok = true
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByLabelText(/^Chasis/)).toHaveValue('3')
  })
})
