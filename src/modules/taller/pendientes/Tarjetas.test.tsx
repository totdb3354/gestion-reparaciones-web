import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderConProviders, SESION_TEC } from '@/test/render'
import { glass, resumen } from '../test/fabrica'
import { TarjetaPendiente } from './TarjetaPendiente'
import { TarjetaPulido } from './TarjetaPulido'

const HOY = '2026-12-14'

describe('TarjetaPendiente', () => {
  it('enseña tipo, Id, fecha, IMEI, modelo, quién asignó, cliente, comentario y estados', () => {
    renderConProviders(<TarjetaPendiente rep={resumen({ idRep: 'A20261214_31', imei: '350000000000017', cliente: 'CLIENTE DEMO', nombreTecnicoAsigna: 'Logística 1', comentarioAsignacion: 'No enciende', urgente: true })} glass={false} hoy={HOY} onMas={vi.fn()} />, { sesion: SESION_TEC })
    const t = screen.getByRole('article', { name: 'Asignación A20261214_31' })
    expect(t).toHaveTextContent('A20261214_31')
    expect(t).toHaveTextContent('350000000000017')
    expect(t).toHaveTextContent('Asignó: Logística 1')
    expect(t).toHaveTextContent('Cliente: CLIENTE DEMO')
    expect(t).toHaveTextContent('No enciende')
    expect(t).toHaveTextContent('Urgente')
    expect(screen.getByRole('button', { name: 'Añadir reparación' })).toBeInTheDocument()
  })
  it('borde naranja con solicitud y rojo con incidencia', () => {
    const { unmount } = renderConProviders(<TarjetaPendiente rep={resumen({ idRep: 'A1', esSolicitud: 1 })} glass={false} hoy={HOY} onMas={vi.fn()} />)
    expect(screen.getByRole('article')).toHaveClass('border-l-fila-solicitud-brd')
    expect(screen.getByRole('article')).toHaveClass('border-l-[7px]')
    unmount()
    renderConProviders(<TarjetaPendiente rep={resumen({ idRep: 'A2', esIncidencia: true })} glass={false} hoy={HOY} onMas={vi.fn()} />)
    expect(screen.getByRole('article')).toHaveClass('border-l-fila-incidencia-brd')
    expect(screen.getByRole('article')).toHaveClass('border-l-[7px]')
  })
  it('con la glass bloqueada (normal abierta) no hay «Añadir glass»: solo «Más acciones»', () => {
    renderConProviders(<TarjetaPendiente rep={{ ...glass(null), normalAbierta: true, entregadoAt: null }} glass hoy={HOY} onMas={vi.fn()} />)
    expect(screen.queryByRole('button', { name: 'Añadir glass' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Más acciones' })).toBeInTheDocument()
  })
  it('en glass dice «Añadir glass»; «⋯» llama a onMas', async () => {
    const onMas = vi.fn()
    renderConProviders(<TarjetaPendiente rep={glass(null)} glass hoy={HOY} onMas={onMas} />)
    expect(screen.getByRole('button', { name: 'Añadir glass' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Más acciones' }))
    expect(onMas).toHaveBeenCalled()
  })
})

describe('TarjetaPulido', () => {
  it('tocar la tarjeta o la casilla alterna; «⋯» no alterna', async () => {
    const onAlternar = vi.fn(); const onMas = vi.fn()
    renderConProviders(<TarjetaPulido rep={resumen({ idRep: 'AP20261214_3', imei: '350000000000074' })} marcado={false} onAlternar={onAlternar} onMas={onMas} />)
    await userEvent.click(screen.getByRole('article', { name: 'Pulido AP20261214_3' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar AP20261214_3' }))
    expect(onAlternar).toHaveBeenCalledTimes(2)
    await userEvent.click(screen.getByRole('button', { name: 'Más acciones' }))
    expect(onMas).toHaveBeenCalledTimes(1)
    expect(onAlternar).toHaveBeenCalledTimes(2)
  })
})
