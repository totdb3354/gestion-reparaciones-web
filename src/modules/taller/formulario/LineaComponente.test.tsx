import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { agrupados, componente, detalleEdicion, solicitudAsignacion } from '../test/fabrica'
import { estadoInicial, reducir, type AccionFormulario, type DatosEditar, type DatosNuevo, type EstadoFormulario } from './estado'
import { LineaComponente } from './LineaComponente'

const datosNuevo = (parcial: Partial<DatosNuevo> = {}): DatosNuevo => ({
  modo: 'nuevo', idAsignacion: 'A20260916_1', imei: '355400000000111', agrupados: agrupados(), solicitudes: [], incidencia: null,
  modeloTelefono: null, ...parcial,
})
const aplicar = (e: EstadoFormulario, ...acciones: AccionFormulario[]) => acciones.reduce(reducir, e)
const con13 = () => reducir(estadoInicial(datosNuevo()), { tipo: 'CAMBIAR_MODELO', modelo: '13' })

function montar(e: EstadoFormulario, prefijo: string, abierta: boolean) {
  const dispatch = vi.fn()
  const onGuardarFila = vi.fn()
  const onAlternar = vi.fn()
  const fila = e.filas.find((f) => f.prefijo === prefijo)!
  render(<LineaComponente estado={e} fila={fila} dispatch={dispatch} onGuardarFila={onGuardarFila} abierta={abierta} onAlternar={onAlternar} />)
  return { dispatch, onGuardarFila, onAlternar }
}

describe('LineaComponente · cerrada', () => {
  it('nombre y cantidad 0, sin marca ni estado; tocarla avisa (onAlternar) y no se ven controles', async () => {
    const { onAlternar } = montar(con13(), 'bat', false)
    const linea = screen.getByTestId('linea-bat')
    expect(linea).toHaveAttribute('data-estado', 'normal')
    expect(within(linea).getByText('Batería')).toBeInTheDocument()
    expect(screen.getByTestId('contador-bat')).toHaveTextContent('0')
    expect(screen.queryByTestId('marca-bat')).not.toBeInTheDocument()
    expect(screen.getByTestId('alternar-bat')).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('button', { name: 'Nueva Batería' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByTestId('alternar-bat'))
    expect(onAlternar).toHaveBeenCalledTimes(1)
  })
  it('con «Nueva» elegida: marca «+ Nueva» y cantidad 1', () => {
    montar(aplicar(con13(), { tipo: 'ELEGIR', prefijo: 'bat', eleccion: 'nueva' }), 'bat', false)
    expect(screen.getByTestId('marca-bat')).toHaveTextContent('+ Nueva')
    expect(screen.getByTestId('contador-bat')).toHaveTextContent('1')
  })
  it('reutilizada: cantidad «—»', () => {
    montar(aplicar(con13(), { tipo: 'ELEGIR', prefijo: 'bat', eleccion: 'reutilizada' }), 'bat', false)
    expect(screen.getByTestId('contador-bat')).toHaveTextContent('—')
    expect(screen.getByTestId('marca-bat')).toHaveTextContent('↺ Reutilizada')
  })
  it('guardada: «✓ Guardada …» a la derecha y fondo de guardada', () => {
    const e = aplicar(con13(), { tipo: 'ELEGIR', prefijo: 'bat', eleccion: 'nueva' })
    const g = { ...e, filas: e.filas.map((f) => (f.prefijo === 'bat' ? { ...f, guardada: { idRep: 'R1', fecha: '15/12 17:40' } } : f)) }
    montar(g, 'bat', false)
    expect(screen.getByTestId('linea-bat')).toHaveAttribute('data-estado', 'guardada')
    expect(screen.getByTestId('estado-bat')).toHaveTextContent('✓ Guardada 15/12 17:40')
  })
  it('sin SKU para el modelo: atenuada y no se abre aunque la pidan abierta', () => {
    // En el 13 todas las filas tienen SKU; en el 14 no hay cam, cha ni mc (ver agrupados() de la fábrica).
    const e = reducir(estadoInicial(datosNuevo()), { tipo: 'CAMBIAR_MODELO', modelo: '14' })
    const sinSku = e.filas.find((f) => f.opciones.length === 0)!
    const dispatch = vi.fn()
    render(<LineaComponente estado={e} fila={sinSku} dispatch={dispatch} onGuardarFila={vi.fn()} abierta onAlternar={vi.fn()} />)
    expect(screen.getByTestId(`linea-${sinSku.prefijo}`)).toHaveAttribute('data-estado', 'sinSku')
    expect(screen.getByTestId(`alternar-${sinSku.prefijo}`)).toBeDisabled()
    expect(screen.getByTestId(`alternar-${sinSku.prefijo}`)).toHaveAttribute('aria-expanded', 'false')
    // Abierta pedida: no se pinta ningún control.
    expect(screen.queryByRole('button', { name: `Nueva ${sinSku.nombre}` })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: `Reutilizada ${sinSku.nombre}` })).not.toBeInTheDocument()
    expect(screen.queryByTestId(`stock-${sinSku.prefijo}`)).not.toBeInTheDocument()
  })
  it('«⚠ En camino» a la derecha cuando la solicitud va en camino', () => {
    const e = reducir(estadoInicial(datosNuevo({ solicitudes: [solicitudAsignacion({ estadoSolicitud: 'GESTIONADA', enCamino: true })] })), { tipo: 'CAMBIAR_MODELO', modelo: '14' })
    montar(e, 'bat', false)
    expect(screen.getByTestId('estado-bat')).toHaveTextContent('⚠ En camino')
  })
  it('edición, ya reparado: «✓  Ya reparado» (con sus dos espacios) a la derecha', () => {
    const datos: DatosEditar = { modo: 'editar', idRep: 'R20260916_5', detalle: detalleEdicion(), agrupados: agrupados(), yaReparados: [112, 104], accionesYaReparadas: [] }
    const e = estadoInicial(datos)
    montar(e, 'lcd', false)
    expect(screen.getByTestId('estado-lcd').textContent).toBe('✓  Ya reparado')
  })
})

describe('LineaComponente · abierta', () => {
  it('sin elegir: «+ Nueva» y «↺ Reutilizada»; cada uno despacha lo mismo que la fila de la tabla', async () => {
    const { dispatch } = montar(con13(), 'bat', true)
    await userEvent.click(screen.getByRole('button', { name: 'Nueva Batería' }))
    expect(dispatch).toHaveBeenCalledWith({ tipo: 'ELEGIR', prefijo: 'bat', eleccion: 'nueva' })
    expect(screen.getByRole('button', { name: 'Reutilizada Batería' })).toBeInTheDocument()
    expect(screen.getByTestId('stock-bat')).toHaveTextContent('Stock 5')
  })
  it('con «Nueva»: SKU grande, previsión, «−» y «+», «× Volver atrás» y «✓ Guardar fila»', async () => {
    const { dispatch, onGuardarFila } = montar(aplicar(con13(), { tipo: 'ELEGIR', prefijo: 'bat', eleccion: 'nueva' }), 'bat', true)
    expect(screen.getByRole('combobox', { name: 'SKU de Batería' })).toHaveClass('h-11')
    expect(screen.getByTestId('stock-bat')).toHaveTextContent('5 → 4')
    await userEvent.click(screen.getByRole('button', { name: 'Sumar Batería' }))
    expect(dispatch).toHaveBeenCalledWith({ tipo: 'SUMAR', prefijo: 'bat' })
    await userEvent.click(screen.getByRole('button', { name: 'Volver atrás Batería' }))
    expect(dispatch).toHaveBeenCalledWith({ tipo: 'VOLVER', prefijo: 'bat' })
    await userEvent.click(screen.getByTestId('boton-derecho-bat'))
    expect(screen.getByTestId('boton-derecho-bat')).toHaveTextContent('✓ Guardar fila')
    expect(onGuardarFila).toHaveBeenCalledWith('bat')
  })
  it('«Añadir observación» abre la ventana de siempre y guarda con PONER_OBSERVACION', async () => {
    const { dispatch } = montar(con13(), 'bat', true)
    await userEvent.click(screen.getByRole('button', { name: /Añadir observación/ }))
    await userEvent.type(screen.getByRole('textbox'), 'Hinchada')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(dispatch).toHaveBeenCalledWith({ tipo: 'PONER_OBSERVACION', prefijo: 'bat', texto: 'Hinchada' })
  })
  it('con observación: el texto entero y la papelera', async () => {
    const { dispatch } = montar(aplicar(con13(), { tipo: 'ELEGIR', prefijo: 'bat', eleccion: 'nueva' }, { tipo: 'PONER_OBSERVACION', prefijo: 'bat', texto: 'Hinchada y con golpe' }), 'bat', true)
    expect(screen.getByText('Hinchada y con golpe')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Borrar observación de Batería' }))
    expect(dispatch).toHaveBeenCalledWith({ tipo: 'BORRAR_OBSERVACION', prefijo: 'bat' })
  })
  it('sin stock (bati14 en el 14): «Solicitar pieza» en vez de «+ Nueva»', () => {
    const e = reducir(estadoInicial(datosNuevo()), { tipo: 'CAMBIAR_MODELO', modelo: '14' })
    const fila = e.filas.find((f) => f.prefijo === 'bat')!
    render(<LineaComponente estado={e} fila={fila} dispatch={vi.fn()} onGuardarFila={vi.fn()} abierta onAlternar={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Solicitar pieza Batería' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nueva Batería' })).not.toBeInTheDocument()
  })

  it('«Reutilizada» y «Restar» despachan lo mismo que la fila de la tabla', async () => {
    const a = montar(con13(), 'bat', true)
    await userEvent.click(screen.getByRole('button', { name: 'Reutilizada Batería' }))
    expect(a.dispatch).toHaveBeenCalledWith({ tipo: 'ELEGIR', prefijo: 'bat', eleccion: 'reutilizada' })
    cleanup()
    const dos = aplicar(con13(), { tipo: 'ELEGIR', prefijo: 'bat', eleccion: 'nueva' }, { tipo: 'SUMAR', prefijo: 'bat' })
    const b = montar(dos, 'bat', true)
    const restar = screen.getByRole('button', { name: 'Restar Batería' })
    expect(restar).toBeEnabled()
    await userEvent.click(restar)
    expect(b.dispatch).toHaveBeenCalledWith({ tipo: 'RESTAR', prefijo: 'bat' })
  })
  it('«↺ Reutilizada» junto a una solicitud guardada despacha ELEGIR reutilizada', async () => {
    const e = reducir(estadoInicial(datosNuevo({ solicitudes: [solicitudAsignacion()] })), { tipo: 'CAMBIAR_MODELO', modelo: '14' })
    const { dispatch } = montar(e, 'bat', true)
    expect(screen.queryByRole('button', { name: 'Solicitar pieza Batería' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Reutilizada Batería' }))
    expect(dispatch).toHaveBeenCalledWith({ tipo: 'ELEGIR', prefijo: 'bat', eleccion: 'reutilizada' })
  })
  it('guardada, abierta: sin «Volver atrás», combo y observación deshabilitados, sin «Guardar fila»', () => {
    const e = aplicar(con13(), { tipo: 'ELEGIR', prefijo: 'bat', eleccion: 'nueva' })
    const g = { ...e, filas: e.filas.map((f) => (f.prefijo === 'bat' ? { ...f, guardada: { idRep: 'R1', fecha: '15/12 17:40' } } : f)) }
    montar(g, 'bat', true)
    expect(screen.queryByRole('button', { name: 'Volver atrás Batería' })).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'SKU de Batería' })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Añadir observación/ })).toBeDisabled()
    expect(screen.queryByTestId('boton-derecho-bat')).not.toBeInTheDocument()
    expect(screen.queryByText('✓ Guardar fila')).not.toBeInTheDocument()
  })
  describe('«Solicitar pieza»', () => {
    it('con SKU puesto: abre el diálogo y confirmar despacha CONFIRMAR_AGOTADO', async () => {
      const e = reducir(estadoInicial(datosNuevo()), { tipo: 'CAMBIAR_MODELO', modelo: '14' })
      expect(e.filas.find((f) => f.prefijo === 'bat')!.idCom).not.toBeNull()
      const { dispatch } = montar(e, 'bat', true)
      await userEvent.click(screen.getByRole('button', { name: 'Solicitar pieza Batería' }))
      await userEvent.type(screen.getByRole('textbox', { name: 'Descripción de la pieza' }), ' Batería 14 ')
      await userEvent.click(screen.getByRole('button', { name: /Confirmar: solicitar pieza/ }))
      expect(dispatch).toHaveBeenCalledWith({ tipo: 'CONFIRMAR_AGOTADO', prefijo: 'bat', descripcion: 'Batería 14' })
    })
    it('sin SKU (chasis sin color, todo sin stock): despacha ELEGIR nueva y no abre el diálogo', async () => {
      const a = agrupados()
      a.cha = [componente({ idCom: 131, tipo: 'chai13negro', stock: 0, stockMinimo: 1 }), componente({ idCom: 132, tipo: 'chai13blanco', stock: 0, stockMinimo: 1 })]
      const e = reducir(estadoInicial(datosNuevo({ agrupados: a })), { tipo: 'CAMBIAR_MODELO', modelo: '13' })
      const fila = e.filas.find((f) => f.prefijo === 'cha')!
      expect(fila.idCom).toBeNull()
      const { dispatch } = montar(e, 'cha', true)
      await userEvent.click(screen.getByRole('button', { name: 'Solicitar pieza Chasis' }))
      expect(dispatch).toHaveBeenCalledWith({ tipo: 'ELEGIR', prefijo: 'cha', eleccion: 'nueva' })
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })
})
