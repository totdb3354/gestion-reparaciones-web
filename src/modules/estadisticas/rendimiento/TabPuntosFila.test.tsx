import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import type { TablaPuntos } from '@/shared/api/client'
import { renderConProviders, SESION_RENDIMIENTO } from '@/test/render'
import { server } from '@/test/server'
import { TabPuntosFila } from './TabPuntosFila'

const TABLA: TablaPuntos = {
  filas: [
    { clave: 'pantalla', nombre: 'Pantalla', puntos: 1.47, puntosErp: 1.47, aMano: false, medible: true, principal: true, minutos: 46, casos: 612, reconoce: 'Cambio de pantalla completa', igualado: null },
    { clave: 'otro', nombre: 'Otro', puntos: 0.75, puntosErp: 1.2, aMano: true, medible: true, principal: false, minutos: null, casos: null, reconoce: 'Cualquier otra pieza', igualado: null },
    { clave: 'glass', nombre: 'Glass', puntos: 0.625, puntosErp: null, aMano: false, medible: false, principal: false, minutos: null, casos: null, reconoce: 'Cristal suelto', igualado: null },
    { clave: 'bateria', nombre: 'Batería', puntos: 1, puntosErp: 1, aMano: false, medible: true, principal: false, minutos: 20, casos: 300, reconoce: 'Cambio de batería', igualado: null },
  ],
  reglas: [
    { clave: 'comb_segunda', nombre: 'Segunda pieza', valor: 0.5, explicacion: 'Cada pieza extra del mismo teléfono' },
    { clave: 'union_dias', nombre: 'Unir días', valor: 3, explicacion: 'Días que se juntan' },
  ],
  registro: [
    { fecha: '2026-12-10T10:30:00', usuario: 'usuario_x', accion: 'PUNTOS', detalle: 'Pantalla: 1,4 → 1,47' },
    { fecha: '2026-12-11T09:00:00', usuario: null, accion: 'PUNTOS', detalle: 'Recalculado desde el ERP' },
  ],
}

describe('pestaña Puntos por fila', () => {
  let cuerpoPut: unknown
  beforeEach(() => {
    cuerpoPut = undefined
    server.use(
      http.get('*/api/rendimiento/puntos-fila', () => HttpResponse.json(TABLA)),
      http.post('*/api/rendimiento/calculadora', () => HttpResponse.json({
        lineas: [{ clave: 'bateria', nombre: 'Batería', base: 1, puntos: 0.5 }, { clave: 'pantalla', nombre: 'Pantalla', base: 1.5, puntos: 1.5 }],
        total: 2,
      })),
    )
  })

  it('la tabla, las reglas, «Medido» y el registro', async () => {
    renderConProviders(<TabPuntosFila />, { sesion: SESION_RENDIMIENTO })
    expect(await screen.findByText('46 min · 612 casos')).toBeInTheDocument()
    expect(screen.getByText('no se mide por tiempo')).toBeInTheDocument()
    expect(screen.getByText('pocos casos')).toBeInTheDocument()
    expect(screen.getByText('✓')).toBeInTheDocument()
    expect(screen.getByText('Cambio de pantalla completa')).toBeInTheDocument()
    expect(screen.getByText('Cada pieza extra del mismo teléfono')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Segunda pieza: 0,5' })).toBeInTheDocument()
    expect(screen.getByText('10/12 11:30')).toBeInTheDocument()
    expect(screen.getByText('usuario_x')).toBeInTheDocument()
    expect(screen.getByText('ERP')).toBeInTheDocument()
    expect(screen.getByText('Pantalla: 1,4 → 1,47')).toBeInTheDocument()
  })

  it('guardar pide confirmar con la lista y el aviso del recálculo, y manda el PUT', async () => {
    server.use(http.put('*/api/rendimiento/puntos-fila', async ({ request }) => { cuerpoPut = await request.json(); return new HttpResponse(null, { status: 204 }) }))
    const user = userEvent.setup()
    renderConProviders(<TabPuntosFila />, { sesion: SESION_RENDIMIENTO })
    await user.click(await screen.findByRole('button', { name: 'Pantalla: 1,47' }))
    const input = screen.getByRole('textbox', { name: 'Pantalla' })
    await user.clear(input)
    await user.type(input, '1,6{Enter}')
    await user.click(screen.getByRole('button', { name: 'Quitar el valor puesto a mano en Otro' }))
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    const dialogo = await screen.findByRole('dialog')
    expect(within(dialogo).getByText('Pantalla: 1,47 → 1,6 (a mano)')).toBeInTheDocument()
    expect(within(dialogo).getByText('Otro: 0,75 (a mano) → 1,2 (ERP)')).toBeInTheDocument()
    expect(within(dialogo).getByText('Se recalculan el nivel y el objetivo de este mes de todos los técnicos.')).toBeInTheDocument()
    await user.click(within(dialogo).getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(cuerpoPut).toEqual([{ clave: 'pantalla', puntos: 1.6 }, { clave: 'otro', puntos: null }]))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled()
  })

  it('un 422 sale dentro del diálogo, que sigue abierto', async () => {
    server.use(http.put('*/api/rendimiento/puntos-fila', () => HttpResponse.json({ message: 'Clave desconocida: x' }, { status: 422 })))
    const user = userEvent.setup()
    renderConProviders(<TabPuntosFila />, { sesion: SESION_RENDIMIENTO })
    await user.click(await screen.findByRole('button', { name: 'Glass: 0,625' }))
    const campo = screen.getByRole('textbox', { name: 'Glass' })
    await user.clear(campo)
    await user.type(campo, '0,7{Enter}')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    const dialogo = await screen.findByRole('dialog')
    await user.click(within(dialogo).getByRole('button', { name: 'Confirmar' }))
    expect(await within(dialogo).findByRole('alert')).toHaveTextContent('Clave desconocida: x')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('la calculadora: al pulsar piezas sale el total con cada línea', async () => {
    const user = userEvent.setup()
    renderConProviders(<TabPuntosFila />, { sesion: SESION_RENDIMIENTO })
    await screen.findByText('46 min · 612 casos')
    await user.click(screen.getByRole('button', { name: 'Batería' }))
    await user.click(screen.getByRole('button', { name: 'Pantalla' }))
    expect(await screen.findByText('Total 2,0')).toBeInTheDocument()
    expect(screen.getByText('Batería 1,0 → 0,5')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Vaciar' }))
    expect(screen.queryByText('Total 2,0')).toBeNull()
  })

  it('glass dice cómo se iguala en vez de «no se mide por tiempo»', async () => {
    const igualado = 'igualado: día de glass 15,1 → día de reparación 16,4 (factor 1,09; 184 y 412 días)'
    server.use(http.get('*/api/rendimiento/puntos-fila', () => HttpResponse.json({
      ...TABLA, filas: TABLA.filas.map((f) => (f.clave === 'glass' ? { ...f, igualado } : f)),
    })))
    renderConProviders(<TabPuntosFila />, { sesion: SESION_RENDIMIENTO })
    expect(await screen.findByText(igualado)).toBeInTheDocument()
  })
})
