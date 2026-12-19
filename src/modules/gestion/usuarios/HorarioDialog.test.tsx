import { QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { describe, expect, it } from 'vitest'
import type { PeriodoHorario, UsuarioVista } from '@/shared/api/client'
import { crearQueryClient } from '@/shared/api/queryClient'
import { server } from '@/test/server'
import { HorarioDialog } from './HorarioDialog'

const HOY = '2026-12-15'
const MANANA = [1, 2, 3, 4, 5].map((dia) => ({ dia, entrada: '08:30', salida: '14:30' }))
const base: UsuarioVista = {
  idUsu: 5, nombre: 'Técnico 3', nombreUsuario: 'tec3', roles: ['TECNICO'], activo: true, idTec: 21, esGlass: false,
  esEstadistica: true, papelEstadistica: null, horarioDesde: null, horarioDias: null, ausenteHoy: false, ausenciaDesde: null, ausenciaHasta: null,
}

function montar(usuario: UsuarioVista, periodos: PeriodoHorario[], respuestaPut?: () => Response) {
  const puts: { ruta: string; cuerpo: unknown }[] = []
  const deletes: string[] = []
  let actual = periodos
  server.use(
    http.get('*/api/usuarios/5/horario', () => HttpResponse.json(actual)),
    http.put('*/api/usuarios/5/horario/:desde', async ({ request }) => {
      puts.push({ ruta: new URL(request.url).pathname, cuerpo: await request.json() })
      if (!respuestaPut) return HttpResponse.json(actual)
      const resp = respuestaPut()
      if (resp.ok) actual = (await resp.clone().json()) as PeriodoHorario[]
      return resp
    }),
    http.delete('*/api/usuarios/5/horario/:desde', ({ request, params }) => {
      deletes.push(new URL(request.url).pathname)
      actual = actual.filter((p) => p.desde !== params.desde)
      return new HttpResponse(null, { status: 204 })
    }),
  )
  const qc = crearQueryClient({ retry: false })
  render(<QueryClientProvider client={qc}><HorarioDialog usuario={usuario} onCerrar={() => {}} hoy={HOY} /></QueryClientProvider>)
  return { puts, deletes }
}

describe('HorarioDialog (1.11.0)', () => {
  it('un técnico con el del taller: editor nuevo desde hoy, sin cambios no deja guardar', async () => {
    montar(base, [])
    expect(screen.getByRole('heading', { name: 'Horario de Técnico 3' })).toBeInTheDocument()
    expect(screen.getByLabelText('Desde')).toHaveValue(HOY)
    expect(screen.getByText('El horario de antes vale hasta el 14/12/2026.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Como el taller' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Guardar periodo' })).toBeDisabled()
    expect(screen.getByText('Es el mismo horario que ya tiene ese día.')).toBeInTheDocument()
    expect(await screen.findByText('Ninguno: usa el horario del taller desde siempre.')).toBeInTheDocument()
  })

  it('horario propio: sale con el del taller día a día, se cambia, se quita el viernes y guarda con PUT …/{desde}', async () => {
    const { puts } = montar(base, [])
    await userEvent.click(screen.getByRole('button', { name: 'Horario propio' }))
    // Por defecto, el del taller (1.11.1: ya no hay «Copiar el lunes», que ponía las 18:00 a todos).
    const salidas: [string, string][] = [['lunes', '18:00'], ['martes', '18:00'], ['miércoles', '17:00'], ['jueves', '17:00'], ['viernes', '14:30']]
    for (const [dia, salida] of salidas) {
      expect(screen.getByLabelText(`Entrada del ${dia}`)).toHaveValue('08:30')
      expect(screen.getByLabelText(`Salida del ${dia}`)).toHaveValue(salida)
    }
    expect(screen.queryByRole('button', { name: /Copiar el lunes/ })).not.toBeInTheDocument()
    for (const [dia] of salidas.slice(0, 4)) fireEvent.change(screen.getByLabelText(`Salida del ${dia}`), { target: { value: '14:30' } })
    await userEvent.click(screen.getByLabelText('Trabaja el viernes'))
    expect(screen.getByText(/Semana:/)).toHaveTextContent('Semana: 24 h · taller 40 h')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar periodo' }))
    await waitFor(() => expect(puts).toHaveLength(1))
    expect(puts[0]).toEqual({
      ruta: '/api/usuarios/5/horario/2026-12-15',
      cuerpo: { taller: false, dias: MANANA.slice(0, 4) },
    })
  })

  it('marcar un día de fin de semana lo rellena con 8:30–14:30; salida antes que entrada no deja guardar', async () => {
    montar(base, [])
    await userEvent.click(screen.getByRole('button', { name: 'Horario propio' }))
    await userEvent.click(screen.getByLabelText('Trabaja el sábado'))
    expect(screen.getByLabelText('Entrada del sábado')).toHaveValue('08:30')
    expect(screen.getByLabelText('Salida del sábado')).toHaveValue('14:30')
    fireEvent.change(screen.getByLabelText('Salida del martes'), { target: { value: '08:00' } })
    expect(screen.getByRole('alert')).toHaveTextContent('La salida tiene que ser posterior a la entrada: Martes.')
    expect(screen.getByRole('button', { name: 'Guardar periodo' })).toBeDisabled()
  })

  it('lista los periodos con su «hasta», marca el de hoy, y Editar lo carga para sustituirlo', async () => {
    montar({ ...base, horarioDesde: '2026-09-01', horarioDias: MANANA }, [
      { desde: '2026-09-01', hasta: null, taller: false, dias: MANANA },
      { desde: '2026-06-01', hasta: '2026-08-31', taller: true, dias: [] },
    ])
    const vigente = await screen.findByText('Desde el 01/09/2026 en adelante')
    expect(within(vigente.closest('li')!).getByText('hoy')).toBeInTheDocument()
    expect(screen.getByText('Desde el 01/06/2026 hasta el 31/08/2026')).toBeInTheDocument()
    expect(screen.getByText('L–V 8:30–14:30 · 30 h/semana')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Editar el periodo desde el 01/09/2026' }))
    expect(screen.getByText('Editando el periodo desde el 01/09/2026')).toBeInTheDocument()
    expect(screen.getByText('Guardar sustituye este periodo.')).toBeInTheDocument()
    expect(screen.getByText('No has cambiado nada.')).toBeInTheDocument()
  })

  it('Borrar pide un segundo clic y entonces hace DELETE', async () => {
    const { deletes } = montar(base, [{ desde: '2026-09-01', hasta: null, taller: false, dias: MANANA }])
    const borrar = await screen.findByRole('button', { name: 'Borrar el periodo desde el 01/09/2026' })
    await userEvent.click(borrar)
    expect(borrar).toHaveTextContent('¿Borrar?')
    expect(deletes).toHaveLength(0)
    await userEvent.click(borrar)
    await waitFor(() => expect(deletes).toEqual(['/api/usuarios/5/horario/2026-09-01']))
  })

  it('tras guardar «Horario propio» desde un técnico del taller, el editor sale con lo guardado y sin cambios', async () => {
    const guardado = MANANA.map((d) => ({ ...d, salida: '15:00' }))
    const { puts } = montar(base, [], () => HttpResponse.json([{ desde: HOY, hasta: null, taller: false, dias: guardado }]))
    await userEvent.click(screen.getByRole('button', { name: 'Horario propio' }))
    fireEvent.change(screen.getByLabelText('Salida del lunes'), { target: { value: '15:00' } })
    await userEvent.click(screen.getByRole('button', { name: 'Guardar periodo' }))
    await waitFor(() => expect(puts).toHaveLength(1))
    expect(await screen.findByText('Editando el periodo desde el 15/12/2026')).toBeInTheDocument()
    expect(screen.getByText('No has cambiado nada.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar periodo' })).toBeDisabled()
    expect(screen.getByLabelText('Salida del lunes')).toHaveValue('15:00')
  })

  it('un 422 al guardar enseña el mensaje del servidor en la línea roja', async () => {
    montar(base, [], () => HttpResponse.json({ message: 'La salida tiene que ser posterior a la entrada: Martes.' }, { status: 422 }))
    await userEvent.click(screen.getByRole('button', { name: 'Horario propio' }))
    fireEvent.change(screen.getByLabelText('Salida del lunes'), { target: { value: '15:00' } })
    await userEvent.click(screen.getByRole('button', { name: 'Guardar periodo' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('La salida tiene que ser posterior a la entrada: Martes.'))
  })

  it('guardar «Como el taller» manda { taller: true, dias: null }', async () => {
    const propio = { ...base, horarioDesde: '2026-09-01', horarioDias: MANANA }
    const { puts } = montar(propio, [{ desde: '2026-09-01', hasta: null, taller: false, dias: MANANA }])
    await screen.findByText('Desde el 01/09/2026 en adelante')
    await userEvent.click(screen.getByRole('button', { name: 'Como el taller' }))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar periodo' }))
    await waitFor(() => expect(puts).toHaveLength(1))
    expect(puts[0].cuerpo).toEqual({ taller: true, dias: null })
  })

  it('borrar el periodo vigente con el editor en otra fecha: el editor vuelve al horario del taller y no deja guardar', async () => {
    const propio = { ...base, horarioDesde: '2026-09-01', horarioDias: MANANA }
    const { deletes } = montar(propio, [{ desde: '2026-09-01', hasta: null, taller: false, dias: MANANA }])
    const borrar = await screen.findByRole('button', { name: 'Borrar el periodo desde el 01/09/2026' })
    await userEvent.click(borrar)
    await userEvent.click(borrar)
    await waitFor(() => expect(deletes).toHaveLength(1))
    expect(await screen.findByText('Ninguno: usa el horario del taller desde siempre.')).toBeInTheDocument()
    expect(screen.getByText('Nuevo periodo')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Como el taller' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Guardar periodo' })).toBeDisabled()
  })
})
