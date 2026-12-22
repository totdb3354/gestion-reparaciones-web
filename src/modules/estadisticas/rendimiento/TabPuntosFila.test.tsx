import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import type { TablaPuntos } from '@/shared/api/client'
import { renderConProviders, SESION_RENDIMIENTO } from '@/test/render'
import { server } from '@/test/server'
import { TabPuntosFila } from './TabPuntosFila'

const IGUALADO = 'igualado: día de glass 15,1 → día de reparación 16,4 (factor 1,09; 184 y 412 días)'

const TABLA: TablaPuntos = {
  filas: [
    // El ERP calcula las calibrables (días mezclados) y glass, marco y láser (igualación); batería es la referencia y abrir,
    // cerrar y revisión van a mano. «Medido» lo escribe el servidor.
    { clave: 'pantalla', nombre: 'Pantalla', puntos: 1.5, puntosErp: 1.5, aMano: false, medible: true, principal: true, minutos: 25.6, casos: 258, reconoce: 'Cambio de pantalla completa', medido: 'medido 1,25 · ±35 % · 258 casos · poco preciso, no se aplica' },
    { clave: 'chasis', nombre: 'Chasis', puntos: 3.5, puntosErp: 3.26, aMano: true, medible: true, principal: true, minutos: 66.6, casos: 896, reconoce: 'Pieza «cha…»', medido: 'medido 3,26 · ±7 % · manda el valor a mano' },
    { clave: 'glass', nombre: 'Glass', puntos: 0.7, puntosErp: 0.679, aMano: true, medible: true, principal: false, minutos: null, casos: null, reconoce: 'Cristal suelto', medido: IGUALADO },
    { clave: 'marco', nombre: 'Marco', puntos: 0.625, puntosErp: null, aMano: false, medible: true, principal: false, minutos: null, casos: null, reconoce: 'Marco suelto', medido: 'se iguala el día 1 con la línea de reparación' },
    { clave: 'bateria', nombre: 'Batería', puntos: 1, puntosErp: null, aMano: false, medible: false, principal: false, minutos: 20.5, casos: 3175, reconoce: 'Cambio de batería', medido: 'referencia · 1 punto = 20,5 min · 3.175 casos' },
    { clave: 'abrir', nombre: 'Abrir', puntos: 0.375, puntosErp: null, aMano: false, medible: false, principal: false, minutos: null, casos: null, reconoce: '«Otro» que dice «abrir»', medido: 'a mano' },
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
    expect(await screen.findByText(IGUALADO)).toBeInTheDocument()
    expect(screen.getByText('se iguala el día 1 con la línea de reparación')).toBeInTheDocument()
    expect(screen.getByText('referencia · 1 punto = 20,5 min · 3.175 casos')).toBeInTheDocument()
    expect(screen.getByText('medido 1,25 · ±35 % · 258 casos · poco preciso, no se aplica')).toBeInTheDocument()
    expect(screen.getByText('medido 3,26 · ±7 % · manda el valor a mano')).toBeInTheDocument()
    expect(screen.getAllByText('a mano')).toHaveLength(1)   // solo abrir
    expect(screen.getAllByText('✓')).toHaveLength(2)        // pantalla y chasis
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
    // una calibrable cambiada queda a mano, con «×»
    await user.click(await screen.findByRole('button', { name: 'Pantalla: 1,5' }))
    const pantalla = screen.getByRole('textbox', { name: 'Pantalla' })
    await user.clear(pantalla)
    await user.type(pantalla, '1,6{Enter}')
    expect(screen.getByRole('button', { name: 'Quitar el valor puesto a mano en Pantalla' })).toBeInTheDocument()
    // abrir no tiene valor del ERP al que volver: sin «×»
    await user.click(screen.getByRole('button', { name: 'Abrir: 0,375' }))
    const abrir = screen.getByRole('textbox', { name: 'Abrir' })
    await user.clear(abrir)
    await user.type(abrir, '0,4{Enter}')
    expect(screen.queryByRole('button', { name: 'Quitar el valor puesto a mano en Abrir' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Quitar el valor puesto a mano en Glass' }))
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    const dialogo = await screen.findByRole('dialog')
    expect(within(dialogo).getByText('Pantalla: 1,5 → 1,6 (a mano)')).toBeInTheDocument()
    expect(within(dialogo).getByText('Abrir: 0,375 → 0,4')).toBeInTheDocument()
    expect(within(dialogo).getByText('Glass: 0,7 (a mano) → 0,679 (ERP)')).toBeInTheDocument()
    expect(within(dialogo).getByText('Se recalculan el nivel y el objetivo de este mes de todos los técnicos.')).toBeInTheDocument()
    await user.click(within(dialogo).getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(cuerpoPut).toEqual([{ clave: 'pantalla', puntos: 1.6 }, { clave: 'abrir', puntos: 0.4 }, { clave: 'glass', puntos: null }]))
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
    await screen.findByText(IGUALADO)
    await user.click(screen.getByRole('button', { name: 'Batería' }))
    await user.click(screen.getByRole('button', { name: 'Pantalla' }))
    expect(await screen.findByText('Total 2,0')).toBeInTheDocument()
    expect(screen.getByText('Batería 1,0 → 0,5')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Vaciar' }))
    expect(screen.queryByText('Total 2,0')).toBeNull()
  })

  it('las calibrables y glass llevan el valor del ERP y «×» a mano; abrir y batería, sin «×»; «Medido» se parte en el móvil', async () => {
    renderConProviders(<TabPuntosFila />, { sesion: SESION_RENDIMIENTO })
    const chasis = (await screen.findByText('medido 3,26 · ±7 % · manda el valor a mano')).closest('tr')!
    expect(within(chasis).getByText('ERP 3,26')).toBeInTheDocument()
    expect(within(chasis).getByRole('button', { name: 'Quitar el valor puesto a mano en Chasis' })).toBeInTheDocument()
    const glass = screen.getByText(IGUALADO).closest('tr')!
    expect(within(glass).getByText('ERP 0,679')).toBeInTheDocument()
    // regla del móvil: el texto de «Medido» lleva su ancho mínimo solo en el móvil, en todas las filas
    for (const texto of [IGUALADO, 'medido 3,26 · ±7 % · manda el valor a mano', 'a mano', 'referencia · 1 punto = 20,5 min · 3.175 casos'])
      expect(screen.getByText(texto)).toHaveClass('whitespace-normal', 'max-md:min-w-56')
    for (const tarea of ['Cambio de batería', '«Otro» que dice «abrir»']) {
      const fila = screen.getByText(tarea).closest('tr')!
      expect(within(fila).queryByText(/^ERP /)).toBeNull()
      expect(within(fila).queryByRole('button', { name: /Quitar/ })).toBeNull()
    }
  })
})
