import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import type { ReparacionResumen } from '@/shared/api/client'
import { server } from '@/test/server'
import { renderConProviders, SESION_SUPER } from '@/test/render'
import { resumen } from '../test/fabrica'
import { CeldaTipoConectada } from './CeldaTipoConectada'
import { useAsignacionesTodas } from './api'
import { useAccionConDeshacer } from './useAccionConDeshacer'

type Cuerpo = { tipo: 'REPARACION' | 'GLASS'; updatedAt: string }

/** Servidor de mentira con UNA asignación que cambia de ID en cada cambio de tipo (A→AG→A…), como el real. */
function servidor(inicial: ReparacionResumen) {
  const estado = { fila: inicial, siguiente: 4 }
  const cuerpos: { idRep: string; cuerpo: Cuerpo }[] = []
  const lista = (prefijoGlass: boolean) => () =>
    HttpResponse.json(estado.fila.idRep.startsWith('AG') === prefijoGlass ? [estado.fila] : [])
  server.use(
    http.get('*/api/reparaciones/asignaciones', lista(false)),
    http.get('*/api/glass/asignaciones', lista(true)),
    http.get('*/api/pulidos/asignaciones', () => HttpResponse.json([])),
    http.patch('*/api/reparaciones/asignaciones/:idRep/tipo', async ({ request, params }) => {
      const cuerpo = (await request.json()) as Cuerpo
      cuerpos.push({ idRep: String(params.idRep), cuerpo })
      if (params.idRep !== estado.fila.idRep || cuerpo.updatedAt !== estado.fila.updatedAt) {
        return HttpResponse.json({ message: 'Dato modificado por otro usuario' }, { status: 409 })
      }
      const idNuevo = `${cuerpo.tipo === 'GLASS' ? 'AG' : 'A'}20261214_${estado.siguiente++}`
      estado.fila = { ...estado.fila, idRep: idNuevo, updatedAt: `2026-12-14T09:3${estado.siguiente}:00` }
      return HttpResponse.json({ idRep: idNuevo })
    }),
  )
  return { cuerpos, estado }
}

/** Mini-página: la celda de la ÚNICA fila de la lista (la que haya, con el ID que tenga) y el aviso de la página. */
function Pagina({ onCambiado }: { onCambiado?: (idNuevo: string) => void } = {}) {
  const { ejecutar, aviso } = useAccionConDeshacer()
  const { data = [] } = useAsignacionesTodas()
  const fila = data[0]
  return (
    <>
      {fila && <CeldaTipoConectada fila={fila} ejecutar={ejecutar} onInteraccion={() => {}} onCambiado={onCambiado} />}
      {aviso}
    </>
  )
}

const FILA = resumen({ idRep: 'A20261214_1', esChasis: true, updatedAt: '2026-12-14T09:30:00' })

describe('CeldaTipoConectada (1.7.0)', () => {
  it('pasa una reparación a glass: manda tipo y updatedAt, el aviso nombra el ID nuevo y la celda ya dice Glass', async () => {
    const { cuerpos } = servidor(FILA)
    renderConProviders(<Pagina />, { sesion: SESION_SUPER })
    await userEvent.click(await screen.findByRole('combobox', { name: 'Tipo de A20261214_1' }))
    await userEvent.click(within(screen.getByRole('listbox')).getByRole('button', { name: 'Glass' }))
    expect(await screen.findByText('A20261214_1 pasada a glass: ahora es AG20261214_4')).toBeInTheDocument()
    expect(cuerpos).toEqual([{ idRep: 'A20261214_1', cuerpo: { tipo: 'GLASS', updatedAt: '2026-12-14T09:30:00' } }])
    expect(await screen.findByRole('combobox', { name: 'Tipo de AG20261214_4' })).toHaveTextContent('Glass')
  })

  it('Deshacer cambia otra vez el tipo sobre el ID nuevo, con su updatedAt de después', async () => {
    const { cuerpos } = servidor(FILA)
    renderConProviders(<Pagina />, { sesion: SESION_SUPER })
    await userEvent.click(await screen.findByRole('combobox', { name: 'Tipo de A20261214_1' }))
    await userEvent.click(within(screen.getByRole('listbox')).getByRole('button', { name: 'Glass' }))
    await screen.findByRole('combobox', { name: 'Tipo de AG20261214_4' })
    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(await screen.findByRole('combobox', { name: 'Tipo de A20261214_5' })).toHaveTextContent('Reparación')
    expect(cuerpos[1]).toEqual({ idRep: 'AG20261214_4', cuerpo: { tipo: 'REPARACION', updatedAt: '2026-12-14T09:35:00' } })
  })

  it('avisa a la página del ID nuevo tras cambiar el tipo y del ID de la vuelta tras Deshacer (para seguir la fila)', async () => {
    servidor(FILA)
    const onCambiado = vi.fn()
    renderConProviders(<Pagina onCambiado={onCambiado} />, { sesion: SESION_SUPER })
    await userEvent.click(await screen.findByRole('combobox', { name: 'Tipo de A20261214_1' }))
    await userEvent.click(within(screen.getByRole('listbox')).getByRole('button', { name: 'Glass' }))
    await screen.findByRole('combobox', { name: 'Tipo de AG20261214_4' })
    expect(onCambiado).toHaveBeenCalledTimes(1)
    expect(onCambiado).toHaveBeenLastCalledWith('AG20261214_4')
    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    await screen.findByRole('combobox', { name: 'Tipo de A20261214_5' })
    expect(onCambiado).toHaveBeenCalledTimes(2)
    expect(onCambiado).toHaveBeenLastCalledWith('A20261214_5')
  })

  it('si el cambio falla (409), no avisa a la página', async () => {
    servidor(FILA)
    server.use(http.patch('*/api/reparaciones/asignaciones/:idRep/tipo', () => HttpResponse.json({ message: 'Dato modificado por otro usuario' }, { status: 409 })))
    const onCambiado = vi.fn()
    renderConProviders(<Pagina onCambiado={onCambiado} />, { sesion: SESION_SUPER })
    await userEvent.click(await screen.findByRole('combobox', { name: 'Tipo de A20261214_1' }))
    await userEvent.click(within(screen.getByRole('listbox')).getByRole('button', { name: 'Glass' }))
    await new Promise((r) => setTimeout(r, 200))
    expect(onCambiado).not.toHaveBeenCalled()
  })

  it('con motivo, la otra opción sale apagada con el motivo debajo y no se manda nada', async () => {
    const { cuerpos } = servidor(resumen({ idRep: 'A20261214_1', glassAbierta: true }))
    renderConProviders(<Pagina />, { sesion: SESION_SUPER })
    await userEvent.click(await screen.findByRole('combobox', { name: 'Tipo de A20261214_1' }))
    const opcion = within(screen.getByRole('listbox')).getByRole('button', { name: 'Glass' })
    expect(opcion).toBeDisabled()
    expect(screen.getByText('Este móvil ya tiene una glass abierta.')).toBeInTheDocument()
    await userEvent.click(opcion)
    expect(cuerpos).toEqual([])
  })

  it('el chasis sigue debajo en la reparación y no sale en la glass', async () => {
    servidor(FILA)
    renderConProviders(<Pagina />, { sesion: SESION_SUPER })
    await screen.findByRole('combobox', { name: 'Tipo de A20261214_1' })
    expect(screen.getByText('Chasis')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('combobox', { name: 'Tipo de A20261214_1' }))
    await userEvent.click(within(screen.getByRole('listbox')).getByRole('button', { name: 'Glass' }))
    await screen.findByRole('combobox', { name: 'Tipo de AG20261214_4' })
    expect(screen.queryByText('Chasis')).not.toBeInTheDocument()
  })
})
