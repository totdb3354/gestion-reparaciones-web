import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'
import { guardarSesion, leerSesion } from '@/shared/session/storage'
import { onAviso, type AvisoBreve } from '@/shared/ui/avisos'
import { renderConProviders, SESION_TEC } from '@/test/render'
import { server } from '@/test/server'
import { AppLayout } from './AppLayout'
import { MSG_COLOR_NO_GUARDADO } from './UserMenu'

afterEach(() => {
  delete document.documentElement.dataset.tema
})

async function abrirColores() {
  await userEvent.click(screen.getByRole('button', { name: /Hola, tecnico_n/ }))
  await userEvent.click(screen.getByRole('menuitem', { name: /Color de la cuenta/ }))
  return screen.findAllByRole('menuitemradio')
}

describe('Color de la cuenta (menú de usuario)', () => {
  it('enseña los 6 colores con el actual marcado', async () => {
    renderConProviders(<AppLayout />, { sesion: { ...SESION_TEC, color: 'verde' } })
    const opciones = await abrirColores()
    expect(opciones.map((o) => o.textContent)).toEqual(['Azul marino', 'Verde bosque', 'Petróleo', 'Granate', 'Berenjena', 'Grafito'])
    expect(screen.getByRole('menuitemradio', { name: 'Verde bosque' })).toHaveAttribute('aria-checked', 'true')
    expect(document.documentElement.dataset.tema).toBe('verde')
  })

  it('sin color elegido, marca el azul y la página no lleva data-tema', async () => {
    renderConProviders(<AppLayout />, { sesion: SESION_TEC })
    await abrirColores()
    expect(screen.getByRole('menuitemradio', { name: 'Azul marino' })).toHaveAttribute('aria-checked', 'true')
    expect(document.documentElement.dataset.tema).toBeUndefined()
  })

  it('elegir uno lo aplica al momento y lo guarda en el servidor', async () => {
    const cuerpos: unknown[] = []
    server.use(http.put('*/api/usuarios/yo/color', async ({ request }) => { cuerpos.push(await request.json()); return new HttpResponse(null, { status: 204 }) }))
    renderConProviders(<AppLayout />, { sesion: SESION_TEC })
    await abrirColores()
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Granate' }))
    expect(document.documentElement.dataset.tema).toBe('granate')
    await waitFor(() => expect(cuerpos).toEqual([{ color: 'granate' }]))
    expect(leerSesion()?.color).toBe('granate')
  })

  it('si no se guarda, vuelve al anterior y avisa', async () => {
    const avisos: AvisoBreve[] = []
    const quitar = onAviso((a) => avisos.push(a))
    server.use(http.put('*/api/usuarios/yo/color', () => new HttpResponse(null, { status: 500 })))
    renderConProviders(<AppLayout />, { sesion: { ...SESION_TEC, color: 'verde' } })
    await abrirColores()
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Grafito' }))
    await waitFor(() => expect(avisos).toEqual([{ texto: MSG_COLOR_NO_GUARDADO, tipo: 'warn' }]))
    expect(document.documentElement.dataset.tema).toBe('verde')
    expect(leerSesion()?.color).toBe('verde')
    quitar()
  })

  it('si el PUT de A falla tarde y B ya se guardó, queda B y no avisa', async () => {
    const avisos: AvisoBreve[] = []
    const quitar = onAviso((a) => avisos.push(a))
    let soltarA: () => void = () => {}
    const esperaA = new Promise<void>((r) => { soltarA = r })
    let llegoA = false
    server.use(http.put('*/api/usuarios/yo/color', async ({ request }) => {
      const { color } = (await request.json()) as { color: string }
      if (color === 'granate') { llegoA = true; await esperaA; return new HttpResponse(null, { status: 500 }) }
      return new HttpResponse(null, { status: 204 })
    }))
    renderConProviders(<AppLayout />, { sesion: { ...SESION_TEC, color: 'verde' } })
    await abrirColores()
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Granate' }))
    await waitFor(() => expect(llegoA).toBe(true))
    await abrirColores()
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Grafito' }))
    await waitFor(() => expect(document.documentElement.dataset.tema).toBe('grafito'))
    soltarA()
    await new Promise((r) => setTimeout(r, 100))
    expect(document.documentElement.dataset.tema).toBe('grafito')
    expect(leerSesion()?.color).toBe('grafito')
    expect(avisos).toEqual([])
    quitar()
  })

  it('si el PUT falla tarde y la sesión guardada ya es de otro, no la toca ni avisa', async () => {
    const avisos: AvisoBreve[] = []
    const quitar = onAviso((a) => avisos.push(a))
    let soltar: () => void = () => {}
    const espera = new Promise<void>((r) => { soltar = r })
    let llego = false
    server.use(http.put('*/api/usuarios/yo/color', async () => { llego = true; await espera; return new HttpResponse(null, { status: 500 }) }))
    renderConProviders(<AppLayout />, { sesion: { ...SESION_TEC, color: 'verde' } })
    await abrirColores()
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Granate' }))
    await waitFor(() => expect(llego).toBe(true))
    guardarSesion({ ...SESION_TEC, token: 'token-de-otro', nombreUsuario: 'otro', color: 'petroleo' })
    soltar()
    await new Promise((r) => setTimeout(r, 100))
    expect(leerSesion()?.token).toBe('token-de-otro')
    expect(leerSesion()?.color).toBe('petroleo')
    expect(avisos).toEqual([])
    quitar()
  })

  it('elegir el que ya tiene no llama al servidor', async () => {
    let llamadas = 0
    server.use(http.put('*/api/usuarios/yo/color', () => { llamadas++; return new HttpResponse(null, { status: 204 }) }))
    renderConProviders(<AppLayout />, { sesion: { ...SESION_TEC, color: 'verde' } })
    await abrirColores()
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Verde bosque' }))
    await new Promise((r) => setTimeout(r, 50))
    expect(llamadas).toBe(0)
  })
})
