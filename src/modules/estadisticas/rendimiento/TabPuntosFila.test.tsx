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
    // Desde el 22/12 solo glass, marco y láser los calcula el ERP (igualación); el resto va a mano (medible: false)
    { clave: 'pantalla', nombre: 'Pantalla', puntos: 1.5, puntosErp: null, aMano: false, medible: false, principal: true, minutos: null, casos: null, reconoce: 'Cambio de pantalla completa', igualado: null },
    { clave: 'glass', nombre: 'Glass', puntos: 0.7, puntosErp: 0.679, aMano: true, medible: true, principal: false, minutos: null, casos: null, reconoce: 'Cristal suelto', igualado: 'igualado: día de glass 15,1 → día de reparación 16,4 (factor 1,09; 184 y 412 días)' },
    { clave: 'marco', nombre: 'Marco', puntos: 0.625, puntosErp: null, aMano: false, medible: true, principal: false, minutos: null, casos: null, reconoce: 'Marco suelto', igualado: 'se iguala el día 1 con la línea de reparación' },
    { clave: 'bateria', nombre: 'Batería', puntos: 1, puntosErp: null, aMano: false, medible: false, principal: false, minutos: null, casos: null, reconoce: 'Cambio de batería', igualado: null },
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
    expect(await screen.findByText('igualado: día de glass 15,1 → día de reparación 16,4 (factor 1,09; 184 y 412 días)')).toBeInTheDocument()
    expect(screen.getByText('se iguala el día 1 con la línea de reparación')).toBeInTheDocument()
    expect(screen.getAllByText('a mano')).toHaveLength(2)   // pantalla y batería: ya no se miden por tiempo
    expect(screen.queryByText(/casos|no se mide por tiempo/)).toBeNull()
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
    await user.click(await screen.findByRole('button', { name: 'Pantalla: 1,5' }))
    const input = screen.getByRole('textbox', { name: 'Pantalla' })
    await user.clear(input)
    await user.type(input, '1,6{Enter}')
    expect(screen.queryByRole('button', { name: 'Quitar el valor puesto a mano en Pantalla' })).toBeNull()   // sin ERP al que volver
    await user.click(screen.getByRole('button', { name: 'Quitar el valor puesto a mano en Glass' }))
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    const dialogo = await screen.findByRole('dialog')
    expect(within(dialogo).getByText('Pantalla: 1,5 → 1,6')).toBeInTheDocument()
    expect(within(dialogo).getByText('Glass: 0,7 (a mano) → 0,679 (ERP)')).toBeInTheDocument()
    expect(within(dialogo).getByText('Se recalculan el nivel y el objetivo de este mes de todos los técnicos.')).toBeInTheDocument()
    await user.click(within(dialogo).getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(cuerpoPut).toEqual([{ clave: 'pantalla', puntos: 1.6 }, { clave: 'glass', puntos: null }]))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled()
  })

  it('un 422 sale dentro del diálogo, que sigue abierto', async () => {
    server.use(http.put('*/api/rendimiento/puntos-fila', () => HttpResponse.json({ message: 'Clave desconocida: x' }, { status: 422 })))
    const user = userEvent.setup()
    renderConProviders(<TabPuntosFila />, { sesion: SESION_RENDIMIENTO })
    await user.click(await screen.findByRole('button', { name: 'Marco: 0,625' }))
    const campo = screen.getByRole('textbox', { name: 'Marco' })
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
    await screen.findByText('igualado: día de glass 15,1 → día de reparación 16,4 (factor 1,09; 184 y 412 días)')
    await user.click(screen.getByRole('button', { name: 'Batería' }))
    await user.click(screen.getByRole('button', { name: 'Pantalla' }))
    expect(await screen.findByText('Total 2,0')).toBeInTheDocument()
    expect(screen.getByText('Batería 1,0 → 0,5')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Vaciar' }))
    expect(screen.queryByText('Total 2,0')).toBeNull()
  })

  it('glass dice cómo se iguala y lleva el valor del ERP; las demás tareas, «a mano» y sin «×»', async () => {
    renderConProviders(<TabPuntosFila />, { sesion: SESION_RENDIMIENTO })
    const glass = (await screen.findByText('igualado: día de glass 15,1 → día de reparación 16,4 (factor 1,09; 184 y 412 días)')).closest('tr')!
    expect(within(glass).getByText('ERP 0,679')).toBeInTheDocument()
    // regla del móvil: el texto largo de la igualación lleva su ancho mínimo solo en el móvil
    expect(within(glass).getByText(/^igualado: /)).toHaveClass('whitespace-normal', 'max-md:min-w-56')
    const bateria = screen.getByText('Cambio de batería').closest('tr')!
    expect(within(bateria).getByText('a mano')).toBeInTheDocument()
    expect(within(bateria).queryByText(/ERP/)).toBeNull()
    expect(within(bateria).queryByRole('button', { name: /Quitar/ })).toBeNull()
  })
})
