import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import type { VistaSalidas } from '@/shared/api/client'
import { renderConProviders, SESION_RENDIMIENTO } from '@/test/render'
import { server } from '@/test/server'
import { onAviso } from '@/shared/ui/avisos'
import { SalidaDiaDialog } from './SalidaDiaDialog'

const VISTA: VistaSalidas = {
  hoy: '2026-12-28', entradaHoy: '08:30', salidaNormalHoy: '14:30',
  dias: [
    { fecha: '2026-12-28', entrada: '08:30', salidaNormal: '14:30' },
    { fecha: '2026-12-29', entrada: '08:30', salidaNormal: '14:30' },
    { fecha: '2026-12-30', entrada: '15:00', salidaNormal: '21:00' },
    { fecha: '2027-01-04', entrada: '08:30', salidaNormal: '14:30' },
  ],
  marcadas: [],
  saltados: [],
}

function servir(vista: VistaSalidas = VISTA) {
  const puts: unknown[] = []
  server.use(
    http.get('*/api/tecnicos/21/salidas', () => HttpResponse.json(vista)),
    http.put('*/api/tecnicos/21/salidas', async ({ request }) => {
      puts.push(await request.json())
      return HttpResponse.json({ ...vista, marcadas: [{ fecha: '2026-12-28', salida: '18:00', por: 'Responsable' }] })
    }),
  )
  return puts
}

const montar = (props: Partial<Parameters<typeof SalidaDiaDialog>[0]> = {}) =>
  renderConProviders(<SalidaDiaDialog idTec={21} nombre="Técnico A" onCerrar={vi.fn()} onGuardado={vi.fn()} {...props} />, { sesion: SESION_RENDIMIENTO })

/** Abre el ComboNavy (rol combobox) y pulsa una opción: el clic lo recoge el botón de dentro de cada `option`. */
async function elegir(combo: string, opcion: string | RegExp) {
  await userEvent.click(await screen.findByRole('combobox', { name: combo }))
  await userEvent.click(within(screen.getByRole('listbox', { name: combo })).getByRole('button', { name: opcion }))
}

describe('SalidaDiaDialog', () => {
  it('enseña su franja de hoy y viene puesta su salida normal: «Sin cambios»', async () => {
    servir()
    montar()
    expect(await screen.findByRole('dialog', { name: 'Salida de Técnico A' })).toBeInTheDocument()
    expect(screen.getByText('Cargando…')).toBeInTheDocument()
    expect(await screen.findByText(/Hoy entra a las 8:30 y sale a las 14:30/)).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Sale a las' })).toHaveTextContent('14:30')
    expect(screen.getByText('= 6 h hoy (normal: 6 h)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sin cambios' })).toBeDisabled()
    expect(screen.getByText('No tiene días marcados.')).toBeInTheDocument()
  })

  it('elegir 18:00 y guardar manda solo hoy, avisa y llama a onGuardado', async () => {
    const puts = servir()
    const onGuardado = vi.fn()
    const onCerrar = vi.fn()
    const avisos: unknown[] = []
    const dejarDeOir = onAviso((a) => avisos.push(a))
    montar({ onGuardado, onCerrar })
    await elegir('Sale a las', /^18:00/)
    expect(screen.getByText('Se marcará 1 día hasta las 18:00: 28/12.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(puts).toEqual([{ salida: '18:00', hasta: null, quitar: null }]))
    await waitFor(() => expect(onGuardado).toHaveBeenCalledTimes(1))
    expect(onCerrar).toHaveBeenCalledTimes(1)
    expect(avisos).toEqual([{ texto: 'Guardado: hasta las 18:00 el 28/12', tipo: 'ok' }])
    dejarDeOir()
  })

  it('«Hasta el…» con sus días y el resumen de lo que se salta', async () => {
    const puts = servir()
    montar()
    await elegir('Sale a las', /^13:00/)
    await userEvent.click(screen.getByRole('button', { name: 'Hasta el…' }))
    expect(screen.getByRole('combobox', { name: 'Hasta el día' })).toHaveTextContent('mié 30/12')
    await elegir('Hasta el día', 'lun 04/01')
    expect(screen.getByText('Se marcarán 3 días hasta las 13:00: 28/12, 29/12, 04/01.')).toBeInTheDocument()
    expect(screen.getByText('No se marca el 30/12: entra a las 15:00.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(puts).toEqual([{ salida: '13:00', hasta: '2027-01-04', quitar: null }]))
  })

  it('quitar uno y quitar todos (con confirmación)', async () => {
    const puts = servir({ ...VISTA, marcadas: [
      { fecha: '2026-12-28', salida: '18:00', por: 'Responsable' },
      { fecha: '2026-12-29', salida: '18:00', por: 'Responsable' },
    ] })
    montar()
    await userEvent.click(await screen.findByRole('button', { name: 'Quitar el 29/12' }))
    await waitFor(() => expect(puts).toEqual([{ salida: null, hasta: null, quitar: ['2026-12-29'] }]))
    await userEvent.click(screen.getByRole('button', { name: 'Quitar todos' }))
    const conf = await screen.findByRole('dialog', { name: '¿Quitar todos los días marcados?' })
    await userEvent.click(within(conf).getByRole('button', { name: 'Quitar todos' }))
    await waitFor(() => expect(puts.at(-1)).toEqual({ salida: null, hasta: null, quitar: ['2026-12-28'] }))
  })

  it('un 422 sale en línea y la ventana no se cierra', async () => {
    servir()
    server.use(http.put('*/api/tecnicos/21/salidas', () =>
      HttpResponse.json({ message: 'La salida va en cuartos de hora, de 6:00 a 21:00.' }, { status: 422 })))
    const onCerrar = vi.fn()
    montar({ onCerrar })
    await elegir('Sale a las', /^18:00/)
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('La salida va en cuartos de hora, de 6:00 a 21:00.')).toBeInTheDocument()
    expect(onCerrar).not.toHaveBeenCalled()
  })

  it.each([
    ['404', 404, 'Ese técnico ya no está activo.'],
    ['500', 500, 'No se pudo guardar la salida.'],
  ])('un %s al guardar sale en línea con su texto', async (_, status, texto) => {
    servir()
    server.use(http.put('*/api/tecnicos/21/salidas', () => HttpResponse.json({ message: 'otro texto' }, { status })))
    const onCerrar = vi.fn()
    montar({ onCerrar })
    await elegir('Sale a las', /^18:00/)
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText(texto)).toHaveAttribute('role', 'alert')
    expect(onCerrar).not.toHaveBeenCalled()
  })

  it('una salida marcada fuera de las medias horas sale en el combo', async () => {
    servir({ ...VISTA, marcadas: [{ fecha: '2026-12-28', salida: '12:15', por: 'Responsable' }] })
    montar()
    expect(await screen.findByRole('combobox', { name: 'Sale a las' })).toHaveTextContent('12:15')
  })

  /** API que recuerda: el PUT quita de verdad las fechas pedidas. */
  function servirQuitando(...fechas: string[]) {
    let marcadas = fechas.map((fecha) => ({ fecha, salida: '18:00', por: 'Responsable' }))
    server.use(
      http.get('*/api/tecnicos/21/salidas', () => HttpResponse.json({ ...VISTA, marcadas })),
      http.put('*/api/tecnicos/21/salidas', async ({ request }) => {
        const { quitar } = (await request.json()) as { quitar: string[] }
        marcadas = marcadas.filter((m) => !quitar.includes(m.fecha))
        return HttpResponse.json({ ...VISTA, marcadas })
      }),
    )
  }

  it('quitar el día de hoy con la ✕ devuelve la hora a su salida normal: «Sin cambios»', async () => {
    servirQuitando('2026-12-28', '2026-12-29')
    montar()
    await userEvent.click(await screen.findByRole('button', { name: 'Quitar el 28/12' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Quitar el 28/12' })).not.toBeInTheDocument())
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Sale a las' })).toHaveTextContent('14:30'))
    expect(screen.getByRole('button', { name: 'Sin cambios' })).toBeDisabled()
  })

  it('«Quitar todos» con hoy marcado también la devuelve a la normal', async () => {
    servirQuitando('2026-12-28', '2026-12-29')
    montar()
    await userEvent.click(await screen.findByRole('button', { name: 'Quitar todos' }))
    const conf = await screen.findByRole('dialog', { name: '¿Quitar todos los días marcados?' })
    await userEvent.click(within(conf).getByRole('button', { name: 'Quitar todos' }))
    expect(await screen.findByText('No tiene días marcados.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Sale a las' })).toHaveTextContent('14:30'))
    expect(screen.getByRole('button', { name: 'Sin cambios' })).toBeDisabled()
  })

  it('quitar otro día no toca la hora elegida', async () => {
    servirQuitando('2026-12-29')
    montar()
    await elegir('Sale a las', /^19:00/)
    await userEvent.click(screen.getByRole('button', { name: 'Quitar el 29/12' }))
    expect(await screen.findByText('No tiene días marcados.')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Sale a las' })).toHaveTextContent('19:00')
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled()
  })

  it('volver a su salida normal quita la marca de hoy', async () => {
    const puts = servir({ ...VISTA, marcadas: [{ fecha: '2026-12-28', salida: '18:00', por: 'Responsable' }] })
    montar()
    await elegir('Sale a las', /^14:30/)
    expect(screen.getByText('Vuelve a su salida normal: 28/12.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(puts).toEqual([{ salida: '14:30', hasta: null, quitar: null }]))
  })

  it('si no se pueden cargar sus horas, lo dice y no enseña los controles', async () => {
    server.use(http.get('*/api/tecnicos/21/salidas', () => HttpResponse.json({ message: 'x' }, { status: 404 })))
    montar()
    expect(await screen.findByText('No se pudieron cargar sus horas de hoy.')).toBeInTheDocument()
    expect(screen.queryByText('Cargando…')).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })
})
