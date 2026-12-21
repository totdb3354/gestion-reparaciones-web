import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { agrupados } from '../test/fabrica'
import { aplicarBorrador, leerBorrador } from './borrador'
import { estadoInicial, reducir, type DatosNuevo } from './estado'
import { VistaMovilFormulario } from './VistaMovilFormulario'

afterEach(cleanup)

const datos: DatosNuevo = {
  modo: 'nuevo', idAsignacion: 'A20260916_1', imei: '355400000000111', agrupados: agrupados(), solicitudes: [], incidencia: null, modeloTelefono: '13',
}
const BORRADOR = JSON.stringify({
  modelo: '13',
  filas: [{ prefijo: 'bat', idCom: 101, cantidad: 2, reutilizado: false, solicitudNueva: false, agotadoConfirmado: false, guardada: false }],
  otros: [],
})

function vista(estado: ReturnType<typeof estadoInicial>) {
  return (
    <VistaMovilFormulario estado={estado} dispatch={vi.fn()} conflicto={null} onCerrar={vi.fn()} onGuardarFila={vi.fn()} onGuardarAccion={vi.fn()} onPulsarGuardar={vi.fn()} />
  )
}

describe('VistaMovilFormulario: líneas abiertas', () => {
  it('el borrador recuperado después del primer pintado (mismo modelo) abre la línea con la elección', () => {
    const inicial = estadoInicial(datos)
    expect(inicial.modelo).toBe('13')
    const { rerender } = render(vista(inicial))
    expect(screen.getByTestId('alternar-bat')).toHaveAttribute('aria-expanded', 'false')
    const recuperado = aplicarBorrador(inicial, leerBorrador(BORRADOR)!)
    expect(recuperado.modelo).toBe('13')
    expect(recuperado.borradorRecuperado).toBe(true)
    rerender(vista(recuperado))
    expect(screen.getByTestId('alternar-bat')).toHaveAttribute('aria-expanded', 'true')
  })

  it('al cambiar de modelo, la línea con algo en marcha sale abierta', () => {
    const e13 = reducir(estadoInicial({ ...datos, modeloTelefono: null }), { tipo: 'CAMBIAR_MODELO', modelo: '13' })
    const { rerender } = render(vista(e13))
    // Un render que trae a la vez el modelo nuevo y algo en marcha (cambiar de modelo limpia las elecciones, así que se elige después).
    const otro = e13.modelos.find((m) => m !== '13')!
    const e14 = reducir(reducir(e13, { tipo: 'CAMBIAR_MODELO', modelo: otro }), { tipo: 'ELEGIR', prefijo: 'bat', eleccion: 'nueva' })
    expect(e14.modelo).toBe(otro)
    expect(e14.filas.find((f) => f.prefijo === 'bat')?.eleccion).not.toBeNull()
    rerender(vista(e14))
    expect(screen.getByTestId('alternar-bat')).toHaveAttribute('aria-expanded', 'true')
  })
})
