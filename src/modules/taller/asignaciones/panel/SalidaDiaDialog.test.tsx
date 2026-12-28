import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { VistaSalidas } from '@/shared/api/client'
import { crearQueryClient } from '@/shared/api/queryClient'
import { simularMovil } from '@/test/movil'
import { renderConProviders, SESION_RENDIMIENTO } from '@/test/render'
import { server } from '@/test/server'
import { onAviso } from '@/shared/ui/avisos'
import { claveSalidas } from '../api'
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
    await waitFor(() => expect(puts).toEqual([{ salida: '18:00', hasta: '2026-12-28', quitar: null }]))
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
    await waitFor(() => expect(puts).toEqual([{ salida: '14:30', hasta: '2026-12-28', quitar: null }]))
  })

  it('si no se pueden cargar sus horas, lo dice y no enseña los controles', async () => {
    server.use(http.get('*/api/tecnicos/21/salidas', () => HttpResponse.json({ message: 'x' }, { status: 500 })))
    montar()
    expect(await screen.findByText('No se pudieron cargar sus horas de hoy.')).toBeInTheDocument()
    expect(screen.queryByText('Cargando…')).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  // ── Revisión: la ventana no propone nada que nadie haya elegido ───────────────────────────────────────────────────

  it('quitar hoy con «Hasta el…» puesto vuelve a «Solo hoy»: no propone quitar los demás días', async () => {
    servirQuitando('2026-12-28', '2026-12-29')
    montar()
    await userEvent.click(await screen.findByRole('button', { name: 'Hasta el…' }))
    await userEvent.click(screen.getByRole('button', { name: 'Quitar el 28/12' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Quitar el 28/12' })).not.toBeInTheDocument())
    expect(await screen.findByRole('button', { name: 'Sin cambios' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Solo hoy' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Quitar el 29/12' })).toBeInTheDocument()
  })

  /** Abre la ventana con una vista vieja en la caché y otra en el servidor. */
  function montarConCache(vieja: VistaSalidas, nueva: VistaSalidas) {
    const queryClient = crearQueryClient({ retry: false })
    queryClient.setQueryData(claveSalidas(21), vieja)
    servir(nueva)
    renderConProviders(<SalidaDiaDialog idTec={21} nombre="Técnico A" onCerrar={vi.fn()} onGuardado={vi.fn()} />, { sesion: SESION_RENDIMIENTO, queryClient })
  }

  it.each<[string, VistaSalidas, string]>([
    ['le han cambiado el horario', { ...VISTA, salidaNormalHoy: '17:00', dias: VISTA.dias.map((d) => ({ ...d, salidaNormal: '17:00' })) }, '17:00'],
    ['otra persona ha marcado hoy', { ...VISTA, marcadas: [{ fecha: '2026-12-28', salida: '18:00', por: 'Responsable' }] }, '18:00'],
  ])('con datos viejos en la caché, si %s sale la hora nueva y «Sin cambios»', async (_, nueva, hora) => {
    montarConCache(VISTA, nueva)
    expect(screen.getByRole('combobox', { name: 'Sale a las' })).toHaveTextContent('14:30')
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Sale a las' })).toHaveTextContent(hora))
    expect(screen.getByRole('button', { name: 'Sin cambios' })).toBeDisabled()
  })

  it('con datos viejos en la caché, «Hasta el…» viene en el día de la lista nueva', async () => {
    montarConCache(VISTA, { ...VISTA, dias: VISTA.dias.filter((d) => d.fecha !== '2026-12-30') })
    await userEvent.click(screen.getByRole('button', { name: 'Hasta el…' }))
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Hasta el día' })).toHaveTextContent('mar 29/12'))
  })

  it('una salida marcada que no es posterior a la entrada de hoy no se propone', async () => {
    servir({ ...VISTA, marcadas: [{ fecha: '2026-12-28', salida: '08:00', por: 'Responsable' }] })
    montar()
    expect(await screen.findByRole('combobox', { name: 'Sale a las' })).toHaveTextContent('14:30')
    expect(screen.getByText('= 6 h hoy (normal: 6 h)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sin cambios' })).toBeDisabled()
    expect(screen.getByText('No cambia nada.')).toBeInTheDocument()
  })

  it('mientras se quita un día, las ✕ y «Quitar todos» están apagados', async () => {
    servirQuitando('2026-12-28', '2026-12-29')
    let soltar = () => {}
    const puerta = new Promise<void>((r) => { soltar = r })
    server.use(http.put('*/api/tecnicos/21/salidas', async () => {
      await puerta
      return HttpResponse.json({ ...VISTA, marcadas: [{ fecha: '2026-12-28', salida: '18:00', por: 'Responsable' }] })
    }))
    montar()
    await userEvent.click(await screen.findByRole('button', { name: 'Quitar el 29/12' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Quitar el 28/12' })).toBeDisabled())
    expect(screen.getByRole('button', { name: 'Quitar el 29/12' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Quitar todos' })).toBeDisabled()
    soltar()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Quitar el 28/12' })).toBeEnabled())
    expect(screen.getByRole('button', { name: 'Quitar todos' })).toBeEnabled()
  })

  it('si falla la recarga y ya hay datos, se quedan sin el aviso de carga', async () => {
    const queryClient = crearQueryClient({ retry: false })
    queryClient.setQueryData(claveSalidas(21), VISTA)
    server.use(http.get('*/api/tecnicos/21/salidas', () => HttpResponse.json({ message: 'x' }, { status: 404 })))
    renderConProviders(<SalidaDiaDialog idTec={21} nombre="Técnico A" onCerrar={vi.fn()} onGuardado={vi.fn()} />, { sesion: SESION_RENDIMIENTO, queryClient })
    await waitFor(() => expect(queryClient.getQueryState(claveSalidas(21))?.status).toBe('error'))
    expect(screen.getByRole('combobox', { name: 'Sale a las' })).toBeInTheDocument()
    expect(screen.queryByText('No se pudieron cargar sus horas de hoy.')).not.toBeInTheDocument()
  })

  it('sin horario hoy lo dice y se puede cerrar', async () => {
    servir({ ...VISTA, entradaHoy: null, salidaNormalHoy: null })
    const onCerrar = vi.fn()
    montar({ onCerrar })
    expect(await screen.findByText('Hoy no tiene horario.')).toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(onCerrar).toHaveBeenCalledTimes(1)
  })

  it.each<[string, () => Promise<void>]>([
    ['la hora', () => elegir('Sale a las', /^19:00/)],
    ['el modo', () => userEvent.click(screen.getByRole('button', { name: 'Solo hoy' }))],
    ['el día', () => elegir('Hasta el día', 'mar 29/12')],
  ])('el error se va al cambiar %s', async (_, cambiar) => {
    servir()
    server.use(http.put('*/api/tecnicos/21/salidas', () => HttpResponse.json({ message: 'No vale.' }, { status: 422 })))
    montar()
    await elegir('Sale a las', /^18:00/)
    await userEvent.click(screen.getByRole('button', { name: 'Hasta el…' }))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('No vale.')).toBeInTheDocument()
    await cambiar()
    expect(screen.queryByText('No vale.')).not.toBeInTheDocument()
  })

  it('el aviso nombra los días marcados y los que vuelven a su salida normal', async () => {
    servir({ ...VISTA, marcadas: [{ fecha: '2026-12-30', salida: '19:00', por: 'Responsable' }] })
    const avisos: unknown[] = []
    const dejarDeOir = onAviso((a) => avisos.push(a))
    montar()
    await elegir('Sale a las', /^21:00/)
    await userEvent.click(screen.getByRole('button', { name: 'Hasta el…' }))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(avisos).toEqual([{ texto: 'Guardado: hasta las 21:00 el 28/12, 29/12; vuelve a su salida normal el 30/12', tipo: 'ok' }]))
    dejarDeOir()
  })

  // ── Segunda revisión: «Guardar» no manda nada que no se haya elegido o visto al elegir ─────────────────────────────

  const marcada = (fecha: string, salida = '18:00') => ({ fecha, salida, por: 'Responsable' })
  const pulsar = (name: string) => userEvent.click(screen.getByRole('button', { name }))
  const hora = () => screen.getByRole('combobox', { name: 'Sale a las' })

  /** Monta con `vista` ya leída; `llega` cambia lo del servidor y espera a la recarga. */
  async function montarYRecargar(vista: VistaSalidas = VISTA) {
    servir(vista)
    const { queryClient } = montar()
    await screen.findByRole('combobox', { name: 'Sale a las' })
    return async (nueva: VistaSalidas) => {
      servir(nueva)
      await act(async () => {
        await queryClient.refetchQueries({ queryKey: claveSalidas(21) })
        await new Promise((r) => setTimeout(r, 0))   // TanStack avisa a los componentes en el turno siguiente
      })
    }
  }
  function esperarSoloHoySinCambios() {
    expect(screen.getByRole('button', { name: 'Solo hoy' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('combobox', { name: 'Hasta el día' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sin cambios' })).toBeDisabled()
  }

  it('quitar otro día con «Hasta el…» puesto no propone volver a marcarlo', async () => {
    servirQuitando('2026-12-28', '2026-12-29', '2026-12-30')
    montar()
    await screen.findByRole('combobox', { name: 'Sale a las' })
    await pulsar('Hasta el…')
    expect(screen.getByText('No cambia nada.')).toBeInTheDocument()
    await pulsar('Quitar el 29/12')
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Quitar el 29/12' })).not.toBeInTheDocument())
    await waitFor(esperarSoloHoySinCambios)
    expect(hora()).toHaveTextContent('18:00')
  })

  it('quitar otro día con la hora elegida antes: la hora se queda, pero solo para hoy', async () => {
    servirQuitando('2026-12-29')
    montar()
    await elegir('Sale a las', /^19:00/)
    await pulsar('Hasta el…')
    await pulsar('Quitar el 29/12')
    expect(await screen.findByText('Se marcará 1 día hasta las 19:00: 28/12.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Solo hoy' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('con «Hasta el…» pulsado y sin elegir hora, si otra persona marca hoy vuelve a «Solo hoy» y no rebota', async () => {
    const llega = await montarYRecargar()
    await pulsar('Hasta el…')
    await llega({ ...VISTA, marcadas: [marcada('2026-12-28')] })
    expect(hora()).toHaveTextContent('18:00')
    esperarSoloHoySinCambios()
    await elegir('Sale a las', /^19:00/)
    expect(screen.getByText('Se marcará 1 día hasta las 19:00: 28/12.')).toBeInTheDocument()
    await llega(VISTA)
    expect(screen.getByText('Se marcará 1 día hasta las 19:00: 28/12.')).toBeInTheDocument()
  })

  it('con «Hasta el…» pulsado y sin elegir hora, si otra persona quita la de hoy no propone quitar los demás', async () => {
    const llega = await montarYRecargar({ ...VISTA, marcadas: [marcada('2026-12-28'), marcada('2026-12-29')] })
    await pulsar('Hasta el…')
    await llega({ ...VISTA, marcadas: [marcada('2026-12-29')] })
    esperarSoloHoySinCambios()
  })

  it('una hora elegida que deja de valer se olvida, también si luego vuelve a valer', async () => {
    const llega = await montarYRecargar()
    await elegir('Sale a las', /^12:00/)
    await pulsar('Hasta el…')
    await llega({ ...VISTA, entradaHoy: '13:00', salidaNormalHoy: '20:00' })
    expect(hora()).toHaveTextContent('20:00')
    esperarSoloHoySinCambios()
    await llega(VISTA)
    expect(hora()).toHaveTextContent('14:30')
    esperarSoloHoySinCambios()
  })

  it('sin elegir hora se puede alargar la marca de hoy', async () => {
    const puts = servir({ ...VISTA, marcadas: [marcada('2026-12-28')] })
    montar()
    await screen.findByRole('combobox', { name: 'Sale a las' })
    await pulsar('Hasta el…')
    await pulsar('Guardar')
    await waitFor(() => expect(puts).toEqual([{ salida: '18:00', hasta: '2026-12-30', quitar: null }]))
  })

  it('volver a poner la hora de partida es no elegir nada: no deshace lo que marque luego otra persona', async () => {
    const llega = await montarYRecargar()
    await elegir('Sale a las', /^18:00/)
    await elegir('Sale a las', /^14:30/)
    await llega({ ...VISTA, marcadas: [marcada('2026-12-28', '19:00')] })
    expect(hora()).toHaveTextContent('19:00')
    esperarSoloHoySinCambios()
  })

  it('si el día elegido sale de la lista, vale el último que queda antes; nunca uno posterior', async () => {
    const llega = await montarYRecargar()
    const sin = (...fechas: string[]) => ({ ...VISTA, dias: VISTA.dias.filter((d) => !fechas.includes(d.fecha)) })
    await elegir('Sale a las', /^18:00/)
    await pulsar('Hasta el…')
    await elegir('Hasta el día', 'mié 30/12')
    await llega(sin('2026-12-30'))
    expect(screen.getByRole('combobox', { name: 'Hasta el día' })).toHaveTextContent('mar 29/12')
    await llega(sin('2026-12-29', '2026-12-30'))
    expect(screen.getByRole('button', { name: 'Solo hoy' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Se marcará 1 día hasta las 18:00: 28/12.')).toBeInTheDocument()
  })

  it('el día que viene puesto tampoco se alarga solo si la lista crece', async () => {
    const llega = await montarYRecargar({ ...VISTA, dias: VISTA.dias.slice(0, 2) })
    await elegir('Sale a las', /^18:00/)
    await pulsar('Hasta el…')
    await llega(VISTA)
    expect(screen.getByRole('combobox', { name: 'Hasta el día' })).toHaveTextContent('mar 29/12')
    expect(screen.getByText('Se marcarán 2 días hasta las 18:00: 28/12, 29/12.')).toBeInTheDocument()
  })

  it('la hora marcada hoy sigue en la lista al elegir otra', async () => {
    servir({ ...VISTA, marcadas: [marcada('2026-12-28', '12:15')] })
    montar()
    await elegir('Sale a las', /^18:00/)
    await elegir('Sale a las', /^12:15/)
    expect(hora()).toHaveTextContent('12:15')
    esperarSoloHoySinCambios()
  })

  it('pasada la medianoche no vale lo elegido para el día anterior', async () => {
    const llega = await montarYRecargar()
    await elegir('Sale a las', /^18:00/)
    await llega({ ...VISTA, hoy: '2026-12-29', dias: VISTA.dias.slice(1) })
    expect(hora()).toHaveTextContent('14:30')
    esperarSoloHoySinCambios()
  })

  // ── Cerrar mientras se guarda, y hoy sin poder marcarse ───────────────────────────────────────────────────────────

  it.each([['guarda', 200], ['falla', 422]] as const)('mientras se guarda no se puede cerrar; si %s, sigue como siempre', async (_, status) => {
    servir()
    let soltar = () => {}
    const puerta = new Promise<void>((r) => { soltar = r })
    server.use(http.put('*/api/tecnicos/21/salidas', async () => {
      await puerta
      return status === 200
        ? HttpResponse.json({ ...VISTA, marcadas: [marcada('2026-12-28')] })
        : HttpResponse.json({ message: 'No vale.' }, { status })
    }))
    const onCerrar = vi.fn()
    const onGuardado = vi.fn()
    const avisos: unknown[] = []
    const dejarDeOir = onAviso((a) => avisos.push(a))
    montar({ onCerrar, onGuardado })
    await elegir('Sale a las', /^18:00/)
    await pulsar('Guardar')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled())
    await userEvent.keyboard('{Escape}')
    await pulsar('Close')
    expect(onCerrar).not.toHaveBeenCalled()
    soltar()
    if (status === 200) {
      await waitFor(() => expect(onCerrar).toHaveBeenCalledTimes(1))
      expect(onGuardado).toHaveBeenCalledTimes(1)
      expect(avisos).toEqual([{ texto: 'Guardado: hasta las 18:00 el 28/12', tipo: 'ok' }])
    } else {
      expect(await screen.findByText('No vale.')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Cancelar' })).toBeEnabled()
      await userEvent.keyboard('{Escape}')
      expect(onCerrar).toHaveBeenCalledTimes(1)
      expect(onGuardado).not.toHaveBeenCalled()
    }
    dejarDeOir()
  })

  const HOY_NO = 'Hoy no se puede marcar: es festivo, fin de semana o un día que no viene.'

  it('si hoy no se puede marcar, dice por qué en vez del resumen', async () => {
    servir({ ...VISTA, dias: VISTA.dias.slice(1) })
    montar()
    expect(await screen.findByText(HOY_NO)).toBeInTheDocument()
    await elegir('Sale a las', /^18:00/)
    expect(screen.getByText(HOY_NO)).toBeInTheDocument()
    expect(screen.queryByText('No cambia nada.')).not.toBeInTheDocument()
    expect(screen.queryByText(/h hoy \(normal/)).not.toBeInTheDocument()   // hoy no va a salir a esa hora
    expect(screen.getByRole('button', { name: 'Sin cambios' })).toBeDisabled()
  })

  it('si hoy no se puede marcar, «Hasta el…» marca los días siguientes y el resumen lo dice', async () => {
    const puts = servir({ ...VISTA, dias: VISTA.dias.slice(1) })
    montar()
    await elegir('Sale a las', /^18:00/)
    await pulsar('Hasta el…')
    expect(screen.getByText(HOY_NO)).toBeInTheDocument()
    expect(screen.getByText('Se marcarán 2 días hasta las 18:00: 29/12, 30/12.')).toBeInTheDocument()
    await pulsar('Guardar')
    await waitFor(() => expect(puts).toEqual([{ salida: '18:00', hasta: '2026-12-30', quitar: null }]))
  })

  it('si hoy se puede marcar, no sale ese aviso', async () => {
    servir()
    montar()
    expect(await screen.findByText('No cambia nada.')).toBeInTheDocument()
    expect(screen.queryByText(HOY_NO)).not.toBeInTheDocument()
  })

  // ── Lote final ─────────────────────────────────────────────────────────────────────────────────────────────────────

  it('lo quitado se dice dentro de la ventana, no con el aviso de fuera, y se va al cambiar algo', async () => {
    servirQuitando('2026-12-28', '2026-12-29')
    const avisos: unknown[] = []
    const dejarDeOir = onAviso((a) => avisos.push(a))
    const onGuardado = vi.fn()
    montar({ onGuardado })
    const estado = within(await screen.findByRole('region', { name: 'Días marcados' })).getByRole('status')
    expect(estado).toBeEmptyDOMElement()
    await pulsar('Quitar el 29/12')
    await waitFor(() => expect(estado).toHaveTextContent(/^Quitado: 29\/12$/))
    expect(onGuardado).toHaveBeenCalledTimes(1)
    await pulsar('Quitar el 28/12')
    await waitFor(() => expect(estado).toHaveTextContent('Quitado: 28/12. Hoy vuelve a su salida normal.'))
    expect(avisos).toEqual([])
    await elegir('Sale a las', /^19:00/)
    expect(estado).toBeEmptyDOMElement()
    dejarDeOir()
  })

  it.each<[string, () => Promise<void>]>([
    ['«Solo hoy»', () => pulsar('Solo hoy')],
    ['«Hasta el…»', () => pulsar('Hasta el…')],
  ])('lo quitado también se va al pulsar %s', async (_, cambiar) => {
    servirQuitando('2026-12-29')
    montar()
    await screen.findByRole('combobox', { name: 'Sale a las' })
    await pulsar('Quitar el 29/12')
    await screen.findByText('Quitado: 29/12')
    await cambiar()
    expect(screen.queryByText('Quitado: 29/12')).not.toBeInTheDocument()
  })

  it('✕ aplicada pero con respuesta 500, con «Hasta el…»: no propone volver a marcarlo', async () => {
    let marcadas = [marcada('2026-12-28'), marcada('2026-12-29'), marcada('2026-12-30')]
    server.use(
      http.get('*/api/tecnicos/21/salidas', () => HttpResponse.json({ ...VISTA, marcadas })),
      http.put('*/api/tecnicos/21/salidas', () => {
        marcadas = marcadas.filter((m) => m.fecha !== '2026-12-29')
        return HttpResponse.json({ message: 'x' }, { status: 500 })
      }),
    )
    montar()
    await screen.findByRole('combobox', { name: 'Sale a las' })
    await pulsar('Hasta el…')
    await pulsar('Quitar el 29/12')
    await waitFor(() => expect(screen.queryByTitle('Quitar el 29/12')).not.toBeInTheDocument())
    // Un 5xx abre además el diálogo de error de la app, encima de la ventana.
    await screen.findByRole('dialog', { name: 'Error' })
    await userEvent.keyboard('{Escape}')
    await screen.findByRole('dialog', { name: 'Salida de Técnico A' })
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo guardar la salida.')
    expect(screen.queryByText(/^Quitado/)).not.toBeInTheDocument()
    esperarSoloHoySinCambios()
  })

  it('pasada la medianoche en el servidor, «Solo hoy» manda su fecha: 422, lo dice y empieza de cero', async () => {
    const puts: unknown[] = []
    let vista: VistaSalidas = VISTA
    server.use(
      http.get('*/api/tecnicos/21/salidas', () => HttpResponse.json(vista)),
      http.put('*/api/tecnicos/21/salidas', async ({ request }) => {
        puts.push(await request.json())
        return HttpResponse.json({ message: '«Hasta» tiene que ser de hoy a 31 días.' }, { status: 422 })
      }),
    )
    const onCerrar = vi.fn()
    montar({ onCerrar })
    await elegir('Sale a las', /^18:00/)
    vista = { ...VISTA, hoy: '2026-12-29', dias: VISTA.dias.slice(1) }
    await pulsar('Guardar')
    await waitFor(() => expect(hora()).toHaveTextContent('14:30'))
    expect(puts).toEqual([{ salida: '18:00', hasta: '2026-12-28', quitar: null }])
    esperarSoloHoySinCambios()
    expect(screen.getByRole('alert')).toHaveTextContent(/^Ya es otro día: vuelve a elegir la hora\.$/)
    expect(onCerrar).not.toHaveBeenCalled()
  })

  /** Guardar da 422 y al recargar llega `luego`. */
  function servirRechazando(luego: VistaSalidas, status = 422) {
    let vista: VistaSalidas = VISTA
    server.use(
      http.get('*/api/tecnicos/21/salidas', () => HttpResponse.json(vista)),
      http.put('*/api/tecnicos/21/salidas', () => {
        vista = luego
        return HttpResponse.json({ message: 'Texto del servidor.' }, { status })
      }),
    )
  }
  const MANANA: VistaSalidas = { ...VISTA, hoy: '2026-12-29', dias: VISTA.dias.slice(1) }
  const recargada = (hoy: string, queryClient: ReturnType<typeof crearQueryClient>) =>
    waitFor(() => expect(queryClient.getQueryState(claveSalidas(21))).toMatchObject({ dataUpdateCount: 2, data: { hoy } }))

  it('un 422 en «Solo hoy» el mismo día sigue con el texto del servidor', async () => {
    servirRechazando(VISTA)
    const { queryClient } = montar()
    await elegir('Sale a las', /^18:00/)
    await pulsar('Guardar')
    await recargada('2026-12-28', queryClient)
    expect(await screen.findByRole('alert')).toHaveTextContent('Texto del servidor.')
  })

  it('un 422 con «Hasta el…», aunque ya sea otro día, sigue con el texto del servidor', async () => {
    servirRechazando(MANANA)
    montar()
    await elegir('Sale a las', /^18:00/)
    await pulsar('Hasta el…')
    await pulsar('Guardar')
    await waitFor(() => expect(hora()).toHaveTextContent('14:30'))
    expect(screen.getByRole('alert')).toHaveTextContent('Texto del servidor.')
  })

  it.each([
    ['«Solo hoy»', false, 'No se pudo guardar la salida.'],
    ['«Hasta el…»', true, 'Texto del servidor.'],
  ])('si al fallar %s llega un día sin horario, dice también que no se guardó', async (_, conHasta, texto) => {
    servirRechazando({ ...MANANA, entradaHoy: null, salidaNormalHoy: null })
    montar()
    await elegir('Sale a las', /^18:00/)
    if (conHasta) await pulsar('Hasta el…')
    await pulsar('Guardar')
    expect(await screen.findByText('Hoy no tiene horario.')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(texto)
  })

  it('sin horario y sin haber fallado nada, no hay error', async () => {
    servir({ ...VISTA, entradaHoy: null, salidaNormalHoy: null })
    montar()
    await screen.findByText('Hoy no tiene horario.')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('«Hoy vuelve a su salida normal.» se va si otra persona marca hoy', async () => {
    const llega = await montarYRecargar({ ...VISTA, marcadas: [marcada('2026-12-28')] })
    servirQuitando('2026-12-28')
    await pulsar('Quitar el 28/12')
    await screen.findByText('Quitado: 28/12. Hoy vuelve a su salida normal.')
    await llega({ ...VISTA, marcadas: [marcada('2026-12-28', '19:00')] })
    expect(within(screen.getByRole('region', { name: 'Días marcados' })).getByRole('status')).toHaveTextContent(/^Quitado: 28\/12$/)
  })

  it('la línea de lo quitado no queda oculta para los lectores de pantalla con la confirmación abierta', async () => {
    servirQuitando('2026-12-28')
    montar()
    const estado = within(await screen.findByRole('region', { name: 'Días marcados' })).getByRole('status')
    await pulsar('Quitar todos')
    await screen.findByRole('dialog', { name: '¿Quitar todos los días marcados?' })
    expect(estado.closest('[aria-hidden="true"]')).toBeNull()
  })

  it.each<[string, string[]]>([
    ['se marca otro día', ['2026-12-28', '2026-12-29', '2026-12-30']],
    ['los quitan todos', []],
  ])('«Quitar todos» quita los días que enseñó al abrirse, aunque mientras %s', async (_, luego) => {
    const llega = await montarYRecargar({ ...VISTA, marcadas: [marcada('2026-12-28'), marcada('2026-12-29')] })
    await pulsar('Quitar todos')
    const conf = await screen.findByRole('dialog', { name: '¿Quitar todos los días marcados?' })
    await llega({ ...VISTA, marcadas: luego.map((f) => marcada(f)) })
    const puts: unknown[] = []
    server.use(http.put('*/api/tecnicos/21/salidas', async ({ request }) => {
      puts.push(await request.json())
      return HttpResponse.json({ ...VISTA, marcadas: [] })
    }))
    expect(within(conf).getByText('2 días: 28/12, 29/12. Su panel vuelve a su horario esos días.')).toBeInTheDocument()
    await userEvent.click(within(conf).getByRole('button', { name: 'Quitar todos' }))
    await waitFor(() => expect(puts).toEqual([{ salida: null, hasta: null, quitar: ['2026-12-28', '2026-12-29'] }]))
    expect(await screen.findByText('Quitados: 28/12, 29/12. Hoy vuelve a su salida normal.')).toBeInTheDocument()
  })

  it('mientras carga hay un «Cerrar», y el foco está en la ventana, no en la ✕', async () => {
    server.use(http.get('*/api/tecnicos/21/salidas', () => new Promise<never>(() => {})))
    const onCerrar = vi.fn()
    montar({ onCerrar })
    expect(screen.getByText('Cargando…')).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Salida de Técnico A' })).toHaveFocus()
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Cerrar' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(onCerrar).toHaveBeenCalledTimes(1)
  })

  it('al llegar los datos el foco sigue en la ventana y Tab va a la hora', async () => {
    servir()
    montar()
    await screen.findByRole('combobox', { name: 'Sale a las' })
    expect(screen.getByRole('dialog', { name: 'Salida de Técnico A' })).toHaveFocus()
    await userEvent.tab()
    expect(hora()).toHaveFocus()
  })

  it('con los datos ya en la caché, el foco también está en la ventana', () => {
    montarConCache(VISTA, VISTA)
    expect(screen.getByRole('dialog', { name: 'Salida de Técnico A' })).toHaveFocus()
  })

  it.each([
    [404, 'Ese técnico ya no está activo.'],
    [500, 'No se pudieron cargar sus horas de hoy.'],
  ])('un %i al cargar lo dice y se puede cerrar', async (status, texto) => {
    server.use(http.get('*/api/tecnicos/21/salidas', () => HttpResponse.json({ message: 'x' }, { status })))
    const onCerrar = vi.fn()
    montar({ onCerrar })
    expect(await screen.findByText(texto)).toBeInTheDocument()
    await pulsar('Cerrar')
    expect(onCerrar).toHaveBeenCalledTimes(1)
  })

  it('desde 8 días, el resumen y el aviso dicen cuántos y de cuál a cuál', async () => {
    const dias = [11, 12, 13, 14, 15, 18, 19, 20].map((d) => ({ fecha: `2027-01-${d}`, entrada: '08:30', salidaNormal: '14:30' }))
    const avisos: unknown[] = []
    const dejarDeOir = onAviso((a) => avisos.push(a))
    servir({ ...VISTA, hoy: '2027-01-11', dias })
    montar()
    await elegir('Sale a las', /^18:00/)
    await pulsar('Hasta el…')
    await elegir('Hasta el día', 'mié 20/01')
    expect(screen.getByText('Se marcarán 8 días laborables, del 11/01 al 20/01, hasta las 18:00.')).toBeInTheDocument()
    await pulsar('Guardar')
    await waitFor(() => expect(avisos).toEqual([{ texto: 'Guardado: 8 días laborables, del 11/01 al 20/01, hasta las 18:00', tipo: 'ok' }]))
    dejarDeOir()
  })

  describe('en el móvil', () => {
    afterEach(() => { vi.unstubAllGlobals() })

    it('los dos combos miden 44 px', async () => {
      simularMovil()
      servir()
      montar()
      expect(await screen.findByRole('combobox', { name: 'Sale a las' })).toHaveClass('h-11')
      await userEvent.click(screen.getByRole('button', { name: 'Hasta el…' }))
      expect(screen.getByRole('combobox', { name: 'Hasta el día' })).toHaveClass('h-11')
    })
  })
})
