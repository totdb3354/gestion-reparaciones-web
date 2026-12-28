import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { server } from '@/test/server'
import { renderConProviders, SESION_SUPER } from '@/test/render'
import { filaCarga, resumen, tecnico } from '../../test/fabrica'
import { FILTROS_VACIOS, type EstadoFiltros } from '../filtros'
import { HojaFiltrosAsignaciones } from './HojaFiltrosAsignaciones'
import { HojaTecnicos } from './HojaTecnicos'
import { TarjetaAsignacion } from './TarjetaAsignacion'

const fila = resumen({ idRep: 'A20261214_31', imei: '350000000000017', idTec: 1, nombreTecnico: 'Técnico A', cliente: 'CLIENTE DEMO', comentarioAsignacion: 'No enciende', esSolicitud: 1, nombreTecnicoAsigna: 'Logística 1' })
const TECNICOS = [tecnico({ idTec: 1, nombre: 'Técnico A' }), tecnico({ idTec: 2, nombre: 'Técnico B' })]

describe('TarjetaAsignacion', () => {
  const props = { fila, hoy: '2026-12-14', asignados: 2, soloLectura: false, seleccionada: false, onSeleccionar: vi.fn(), onTecnico: vi.fn(), onMas: vi.fn() }
  it('lleva IMEI, técnico, cliente, comentario, quién asignó y «2 asignados»; franja ámbar con solicitud', () => {
    renderConProviders(<TarjetaAsignacion {...props} />, { sesion: SESION_SUPER })
    const t = screen.getByRole('article', { name: 'Asignación A20261214_31' })
    expect(t).toHaveClass('border-l-fila-solicitud-brd')
    for (const txt of ['350000000000017', /Cliente: CLIENTE DEMO/, 'No enciende', /Logística 1/, '2 asignados']) expect(within(t).getByText(txt)).toBeInTheDocument()
    expect(within(t).getByRole('button', { name: 'Técnico de A20261214_31: Técnico A' })).toHaveClass('h-11')
  })
  it('el botón del técnico y el «⋯» avisan con su botón y no seleccionan la tarjeta', async () => {
    renderConProviders(<TarjetaAsignacion {...props} />, { sesion: SESION_SUPER })
    await userEvent.click(screen.getByRole('button', { name: /^Técnico de/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Más acciones' }))
    expect(props.onTecnico).toHaveBeenCalledTimes(1)
    expect(props.onMas).toHaveBeenCalledTimes(1)
    expect(props.onSeleccionar).not.toHaveBeenCalled()
  })
  it('con la pantalla rota puesta lleva la etiqueta lila «P.rota glass»', () => {
    renderConProviders(<TarjetaAsignacion {...props} fila={{ ...fila, pantallaRota: 'GLASS' }} />, { sesion: SESION_SUPER })
    expect(within(screen.getByRole('article')).getByText('P.rota glass')).toBeInTheDocument()
  })
  it('en solo lectura el técnico es texto', () => {
    renderConProviders(<TarjetaAsignacion {...props} soloLectura />, { sesion: SESION_SUPER })
    expect(screen.queryByRole('button', { name: /^Técnico de/ })).toBeNull()
    expect(screen.getByText('Técnico A')).toBeInTheDocument()
  })
})

describe('HojaTecnicos', () => {
  it('lista los técnicos con su % de Pedidos, marca el actual y elige otro', async () => {
    server.use(http.get('*/api/reparaciones/carga-tecnicos', () => HttpResponse.json({ pedidos: [filaCarga({ idTec: 2, pctHecho: 30, pctPendiente: 10 })], total: [] })))
    const onElegir = vi.fn()
    renderConProviders(<HojaTecnicos fila={fila} tecnicos={TECNICOS} onElegir={onElegir} onCerrar={vi.fn()} />, { sesion: SESION_SUPER })
    expect(screen.getByRole('button', { name: /Técnico A/ })).toHaveAttribute('aria-current', 'true')
    expect(await screen.findByText('40%')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Técnico B/ }))
    expect(onElegir).toHaveBeenCalledWith(2)
  })
  it('tocar el actual no reasigna', async () => {
    const onElegir = vi.fn(); const onCerrar = vi.fn()
    renderConProviders(<HojaTecnicos fila={fila} tecnicos={TECNICOS} onElegir={onElegir} onCerrar={onCerrar} />, { sesion: SESION_SUPER })
    await userEvent.click(screen.getByRole('button', { name: /Técnico A/ }))
    expect(onElegir).not.toHaveBeenCalled()
    expect(onCerrar).toHaveBeenCalled()
  })
})

describe('HojaFiltrosAsignaciones', () => {
  function Hoja() {
    const [f, setF] = useState<EstadoFiltros>(FILTROS_VACIOS)
    return <><HojaFiltrosAsignaciones abierta onCerrar={vi.fn()} valor={f} onCambio={setF} tecnicos={TECNICOS} clientes={['CLIENTE DEMO', 'OTRO']} nVisibles={7} /><output data-testid="f">{JSON.stringify(f)}</output></>
  }
  it('técnico, tipo y estado se marcan como chips; cliente quita uno de «todos»; quitar filtros vacía', async () => {
    renderConProviders(<Hoja />, { sesion: SESION_SUPER })
    await userEvent.click(screen.getByRole('button', { name: 'Técnico B' }))
    await userEvent.click(screen.getByRole('button', { name: 'Glass' }))
    await userEvent.click(screen.getByRole('button', { name: 'Incidencias' }))
    await userEvent.click(screen.getByRole('button', { name: 'OTRO' }))
    expect(JSON.parse(screen.getByTestId('f').textContent!)).toMatchObject({ tecnicos: [2], tipos: ['GLASS'], estados: ['INCIDENCIA'], clientes: ['CLIENTE DEMO'] })
    await userEvent.click(screen.getByRole('button', { name: 'Pantalla rota' }))
    expect(JSON.parse(screen.getByTestId('f').textContent!)).toMatchObject({ estados: ['INCIDENCIA', 'PANTALLA_ROTA'] })
    await userEvent.click(screen.getByRole('button', { name: 'Quitar filtros' }))
    expect(JSON.parse(screen.getByTestId('f').textContent!)).toEqual(FILTROS_VACIOS)
    expect(screen.getByRole('button', { name: 'Ver 7 asignaciones' })).toBeInTheDocument()
  })
})
