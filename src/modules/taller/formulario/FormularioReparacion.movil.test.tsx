import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderConRouter, SESION_SUPER, SESION_TEC } from '@/test/render'
import { server } from '@/test/server'
import { simularMovil } from '@/test/movil'
import { FormularioReparacion } from './FormularioReparacion'
import { conRegistro, type EscenarioFormulario } from './test/handlers'
import { borradorEnReposo } from './useBorrador'
import { detalleEdicion } from '../test/fabrica'

const BORRADOR_BAT_2 = JSON.stringify({
  modelo: '13',
  filas: [{ prefijo: 'bat', idCom: 101, cantidad: 2, reutilizado: false, solicitudNueva: false, agotadoConfirmado: false, guardada: false }],
  otros: [],
})

beforeEach(() => { simularMovil() })
afterEach(async () => {
  cleanup()
  await borradorEnReposo()
  vi.unstubAllGlobals()
})

function abrirEditar() {
  const onCerrar = vi.fn()
  const { handlers, llamadas } = conRegistro({ detalle: detalleEdicion(), yaReparados: [111], acciones: ['Limpieza de conector'] })
  server.use(...handlers)
  renderConRouter([{ path: '/editar', element: <FormularioReparacion modo="editar" idRep="R20260916_5" onCerrar={onCerrar} /> }], { sesion: SESION_SUPER, ruta: '/editar' })
  return { onCerrar, llamadas }
}

function abrir(escenario: EscenarioFormulario = { modeloTelefono: '13' }) {
  const onCerrar = vi.fn()
  const { handlers, llamadas } = conRegistro(escenario)
  server.use(...handlers)
  renderConRouter([{ path: '/', element: <FormularioReparacion modo="nuevo" idAsignacion="A20260916_1" onCerrar={onCerrar} /> }], { sesion: SESION_TEC, ruta: '/' })
  return { onCerrar, llamadas }
}

describe('FormularioReparacion en el móvil', () => {
  it('pinta la vista del móvil: líneas, sin la tabla ni la cabecera de columnas', async () => {
    abrir()
    expect(await screen.findByTestId('formulario-movil')).toBeInTheDocument()
    expect(screen.queryByTestId('formulario-marco')).not.toBeInTheDocument()
    expect(screen.queryByText('Unit (+/-)')).not.toBeInTheDocument()
    expect(screen.queryByText('Filtrar por modelo:')).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Filtrar por modelo' })).toHaveClass('h-11')
    expect(screen.getAllByTestId(/^linea-/).map((l) => l.getAttribute('data-testid'))).toEqual(['linea-bat', 'linea-cha', 'linea-lcd', 'linea-cam'])
    expect(screen.queryByTestId(/^fila-/)).not.toBeInTheDocument()
  })

  it('la etiqueta de pantalla rota sale también bajo la cabecera del móvil', async () => {
    abrir({ modeloTelefono: '13', asignacion: { pantallaRota: 'GLASS' } })
    expect(await screen.findByText('Pantalla rota · en glass')).toBeInTheDocument()
  })

  it('abrir la batería, «+ Nueva», «+» y «✓ Guardar fila» guardan la fila como en el escritorio', async () => {
    const { llamadas } = abrir()
    await userEvent.click(await screen.findByTestId('alternar-bat'))
    await userEvent.click(screen.getByRole('button', { name: 'Nueva Batería' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sumar Batería' }))
    expect(screen.getByTestId('contador-bat')).toHaveTextContent('2')
    await userEvent.click(screen.getByTestId('boton-derecho-bat'))
    expect(screen.getByTestId('boton-derecho-bat')).toHaveTextContent('✓ Confirmar')
    await userEvent.click(screen.getByTestId('boton-derecho-bat'))
    await waitFor(() => expect(llamadas.some((l) => l.metodo === 'POST' && l.ruta.endsWith('/filas'))).toBe(true))
    expect(await screen.findByTestId('estado-bat')).toHaveTextContent('✓ Guardada')
    expect(screen.getByTestId('zona-guardar')).toBeInTheDocument()
  })

  it('tocar otra vez la línea la cierra; varias pueden estar abiertas', async () => {
    abrir()
    await userEvent.click(await screen.findByTestId('alternar-bat'))
    await userEvent.click(screen.getByTestId('alternar-cam'))
    expect(screen.getByTestId('alternar-bat')).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByTestId('alternar-cam')).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(screen.getByTestId('alternar-bat'))
    expect(screen.getByTestId('alternar-bat')).toHaveAttribute('aria-expanded', 'false')
  })

  it('sin modelo: «Selecciona un modelo de iPhone para continuar»', async () => {
    abrir({})
    expect(await screen.findByText('Selecciona un modelo de iPhone para continuar')).toBeInTheDocument()
    expect(screen.queryByTestId(/^linea-/)).not.toBeInTheDocument()
  })

  it('la ✕ cierra (onCerrar)', async () => {
    const { onCerrar } = abrir()
    await userEvent.click(await screen.findByRole('button', { name: 'Cerrar formulario' }))
    expect(onCerrar).toHaveBeenCalled()
  })

  it('girar a escritorio (≥ 768 px) vuelve a la tabla sin perder lo elegido', async () => {
    const { cambiar } = simularMovil()
    abrir()
    await userEvent.click(await screen.findByTestId('alternar-bat'))
    await userEvent.click(screen.getByRole('button', { name: 'Nueva Batería' }))
    act(() => cambiar(false))
    expect(await screen.findByTestId('formulario-marco')).toBeInTheDocument()
    expect(screen.getByTestId('contador-bat')).toHaveTextContent('1')
  })

  it('al cambiar de modelo las líneas abiertas se recalculan: la que se abrió a mano vuelve a cerrarse', async () => {
    abrir({})
    await userEvent.click(await screen.findByRole('combobox', { name: 'Filtrar por modelo' }))
    await userEvent.click(await screen.findByRole('button', { name: 'iPhone 13' }))
    await userEvent.click(await screen.findByTestId('alternar-bat'))
    expect(screen.getByTestId('alternar-bat')).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(screen.getByRole('combobox', { name: 'Filtrar por modelo' }))
    await userEvent.click(await screen.findByRole('button', { name: 'iPhone 14' }))
    expect(await screen.findByTestId('alternar-bat')).toHaveAttribute('aria-expanded', 'false')
  })

  it('con un borrador del mismo modelo, la línea con la elección recuperada sale abierta', async () => {
    abrir({ modeloTelefono: '13', borrador: BORRADOR_BAT_2 })
    await screen.findByTestId('banda-borrador')
    expect(screen.getByTestId('contador-bat')).toHaveTextContent('2')
    expect(screen.getByTestId('alternar-bat')).toHaveAttribute('aria-expanded', 'true')
  })

  it('«Editar»: la fila editada sale abierta; un cambio inválido pone el contador en rojo', async () => {
    abrirEditar()
    const alternar = await screen.findByTestId('alternar-bat')
    expect(alternar).toHaveAttribute('aria-expanded', 'true')
    expect(screen.queryByTestId('zona-guardar')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Restar Batería' }))
    expect(screen.getByTestId('contador-bat')).toHaveClass('text-rojo-cancelar', 'font-bold')
    expect(screen.queryByTestId('zona-guardar')).not.toBeInTheDocument()
  })

  it('«Terminar asignación» hace lo mismo que en el escritorio: completa y cierra', async () => {
    const { llamadas, onCerrar } = abrir()
    await userEvent.click(await screen.findByTestId('alternar-bat'))
    await userEvent.click(screen.getByRole('button', { name: 'Nueva Batería' }))
    const boton = () => within(screen.getByTestId('zona-guardar')).getByRole('button')
    expect(boton().textContent).toBe('Terminar asignación')
    await userEvent.click(boton())
    await userEvent.click(boton())
    await waitFor(() => expect(onCerrar).toHaveBeenCalledTimes(1))
    const completa = llamadas.find((l) => l.metodo === 'POST' && l.ruta === '/api/reparaciones/completa')
    expect(completa?.cuerpo).toMatchObject({ imei: '355400000000111', idAsignacion: 'A20260916_1', idRepAnterior: null, categoria: null })
  })
})
