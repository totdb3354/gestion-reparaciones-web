import { useQuery } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { api } from '@/shared/api/client'
import { ConexionError } from '@/shared/api/errors'
import { renderConProviders } from '@/test/render'
import { server } from '@/test/server'
import { AlertaProvider } from './AlertaProvider'
import { EtiquetaActualizado } from './EtiquetaActualizado'

describe('EtiquetaActualizado (calco de lblUltimaActualizacion)', () => {
  it('muestra "Actualizado HH:mm" con la hora local y recarga al pulsar', async () => {
    const recargar = vi.fn().mockResolvedValue(undefined)
    const cuando = new Date(2026, 8, 16, 9, 21).getTime()
    render(<AlertaProvider><EtiquetaActualizado actualizadoEn={cuando} onRecargar={recargar} /></AlertaProvider>)
    const boton = screen.getByRole('button', { name: 'Actualizado 09:21' })
    expect(boton).toHaveClass('text-[10px]', 'text-texto-vacio')
    await userEvent.click(boton)
    expect(recargar).toHaveBeenCalledTimes(1)
  })
  it('sin fecha no muestra texto', () => {
    render(<AlertaProvider><EtiquetaActualizado actualizadoEn={0} onRecargar={() => Promise.resolve()} /></AlertaProvider>)
    expect(screen.getByRole('button')).toHaveTextContent('')
  })
  it('si la recarga manual falla por conexión abre el diálogo con el detalle (la pidió el usuario)', async () => {
    const recargar = vi.fn().mockRejectedValue(new ConexionError(0, 'Sin conexión con el servidor.', 'Failed to fetch'))
    render(<AlertaProvider><EtiquetaActualizado actualizadoEn={Date.now()} onRecargar={recargar} /></AlertaProvider>)
    await userEvent.click(screen.getByRole('button'))
    await waitFor(() => expect(screen.getByRole('dialog')).toHaveTextContent('Sin conexión con el servidor: Failed to fetch'))
  })
  it('pulsar varias veces antes de que acabe la recarga no abre el diálogo «CancelledError»: cuenta la última', async () => {
    // Consulta real de TanStack: cada refetch (cancelRefetch por defecto) cancela el anterior en curso; desde el
    // tercer clic, la promesa del primero rechaza con CancelledError. La primera carga responde al momento; las
    // recargas esperan a que el test las suelte.
    const pendientes: Array<() => void> = []
    let llamadas = 0
    const pedir = () => {
      llamadas += 1
      if (llamadas === 1) return Promise.resolve(llamadas)
      const valor = llamadas
      return new Promise<number>((resolver) => pendientes.push(() => resolver(valor)))
    }
    function Vista() {
      const { dataUpdatedAt, refetch } = useQuery({ queryKey: ['etiqueta-varios-clics'], queryFn: pedir })
      return <EtiquetaActualizado actualizadoEn={dataUpdatedAt} onRecargar={() => refetch({ throwOnError: true })} />
    }
    const { queryClient } = renderConProviders(<Vista />)
    const boton = await screen.findByRole('button', { name: /^Actualizado/ })
    for (let i = 0; i < 3; i++) await userEvent.click(boton)
    pendientes.forEach((soltar) => soltar())
    await waitFor(() => expect(queryClient.getQueryData(['etiqueta-varios-clics'])).toBe(4))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

/** Clases del estado normal, las de siempre: el estado normal no cambia ni un píxel (spec aviso «Sin actualizar»). */
const CLASES_NORMALES = 'mt-1 block w-full cursor-pointer text-right text-[10px] text-texto-vacio hover:underline'
const TOOLTIP = 'El último refresco de esta lista ha fallado: lo que ves puede estar atrasado.'
const dos = (n: number) => String(n).padStart(2, '0')
const hhmm = (ms: number) => `${dos(new Date(ms).getHours())}:${dos(new Date(ms).getMinutes())}`

describe('EtiquetaActualizado: aviso «Sin actualizar» (spec 2026-12-17)', () => {
  /** Hoy a las 09:21 (hora del PC): «de hoy», así que sin fecha delante. */
  const cuando = new Date(new Date().setHours(9, 21, 0, 0)).getTime()
  /** Pinta; con `ahora`, con el reloj del PC fijado ahí durante el render (para decidir si la hora lleva fecha). */
  function pintar(props: { actualizadoEn?: number; sinActualizar?: boolean }, ahora?: Date) {
    if (ahora) {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(ahora)
    }
    try {
      return render(
        <AlertaProvider>
          <EtiquetaActualizado actualizadoEn={props.actualizadoEn ?? cuando} sinActualizar={props.sinActualizar} onRecargar={() => Promise.resolve()} />
        </AlertaProvider>,
      )
    } finally {
      vi.useRealTimers()
    }
  }

  it.each([undefined, false])('sinActualizar=%s: el botón de siempre, con exactamente sus clases y sin tooltip', (sinActualizar) => {
    pintar({ sinActualizar })
    const boton = screen.getByRole('button', { name: 'Actualizado 09:21' })
    expect(boton.className).toBe(CLASES_NORMALES)
    expect(boton).not.toHaveAttribute('title')
    expect(boton.querySelector('span')).toBeNull()
  })

  it('con sinActualizar: ámbar del banner dentro del botón, la hora parada y el «⚠» oculto al lector', () => {
    pintar({ sinActualizar: true })
    const boton = screen.getByRole('button', { name: 'Sin actualizar desde 09:21 · pulsa para reintentar' })
    expect(boton.className).toBe(CLASES_NORMALES)
    expect(boton).toHaveAttribute('title', TOOLTIP)
    expect(boton).toHaveTextContent('⚠ Sin actualizar desde 09:21 · pulsa para reintentar')
    const aviso = boton.querySelector('span')
    expect(aviso).toHaveClass('bg-banner-bg', 'text-banner-text', 'text-[12px]', 'font-bold')
    expect(boton.querySelector('[aria-hidden="true"]')).toHaveTextContent('⚠')
  })

  it('si el último refresco bueno no es de hoy, la hora lleva la fecha delante', () => {
    pintar({ actualizadoEn: new Date(2026, 11, 16, 18, 5).getTime(), sinActualizar: true }, new Date(2026, 11, 17, 8, 30))
    expect(screen.getByRole('button', { name: 'Sin actualizar desde 16/12 18:05 · pulsa para reintentar' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Lista sin actualizar desde el 16/12 a las 18:05.')
  })

  it('la región viva está siempre montada: vacía si todo va bien, con el aviso al fallar y vacía otra vez al volver', () => {
    const { rerender } = pintar({})
    const region = screen.getByRole('status')
    expect(region).toHaveAttribute('aria-live', 'polite')
    expect(region).toHaveClass('sr-only')
    expect(region).toBeEmptyDOMElement()
    rerender(<AlertaProvider><EtiquetaActualizado actualizadoEn={cuando} sinActualizar onRecargar={() => Promise.resolve()} /></AlertaProvider>)
    // El mismo nodo (no uno nuevo con el texto ya puesto, que no se leería) y fuera del botón.
    expect(screen.getByRole('status')).toBe(region)
    expect(region).toHaveTextContent('Lista sin actualizar desde las 09:21.')
    expect(region.closest('button')).toBeNull()
    rerender(<AlertaProvider><EtiquetaActualizado actualizadoEn={cuando + 60_000} onRecargar={() => Promise.resolve()} /></AlertaProvider>)
    expect(region).toBeEmptyDOMElement()
    expect(screen.getByRole('button', { name: 'Actualizado 09:22' })).toBeInTheDocument()
  })

  /** Consulta real de TanStack contra msw (cliente de los tests, sin reintento): lo mismo que pasa una pantalla. */
  function Vista() {
    const { dataUpdatedAt, isRefetchError, refetch } = useQuery({
      queryKey: ['etiqueta-aviso'],
      queryFn: async () => (await api.GET('/api/clientes')).data ?? [],
    })
    return <EtiquetaActualizado actualizadoEn={dataUpdatedAt} sinActualizar={isRefetchError} onRecargar={() => refetch({ throwOnError: true })} />
  }

  it('consulta real: un refresco con corte la pone en ámbar con la hora de la carga buena; el siguiente bueno la devuelve', async () => {
    server.use(http.get('*/api/clientes', () => HttpResponse.json([])))
    const { queryClient } = renderConProviders(<Vista />)
    await screen.findByRole('button', { name: /^Actualizado \d\d:\d\d$/ })
    const buena = queryClient.getQueryState(['etiqueta-aviso'])!.dataUpdatedAt
    server.use(http.get('*/api/clientes', () => HttpResponse.text('boom', { status: 503 })))
    await queryClient.refetchQueries({ queryKey: ['etiqueta-aviso'] })
    expect(await screen.findByRole('button', { name: `Sin actualizar desde ${hhmm(buena)} · pulsa para reintentar` })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(`Lista sin actualizar desde las ${hhmm(buena)}.`)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    server.use(http.get('*/api/clientes', () => HttpResponse.json([])))
    await queryClient.refetchQueries({ queryKey: ['etiqueta-aviso'] })
    expect(await screen.findByRole('button', { name: /^Actualizado \d\d:\d\d$/ })).toBeInTheDocument()
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('consulta real: cualquier error de refresco cuenta, también un 422 (tras su diálogo, sigue en ámbar)', async () => {
    server.use(http.get('*/api/clientes', () => HttpResponse.json([])))
    const { queryClient } = renderConProviders(<Vista />)
    await screen.findByRole('button', { name: /^Actualizado / })
    server.use(http.get('*/api/clientes', () => HttpResponse.json({ message: 'Regla' }, { status: 422 })))
    await queryClient.refetchQueries({ queryKey: ['etiqueta-aviso'] })
    await userEvent.click(await screen.findByRole('button', { name: 'Aceptar' }))
    expect(await screen.findByRole('button', { name: /^Sin actualizar desde \d\d:\d\d · pulsa para reintentar$/ })).toBeInTheDocument()
  })

  it('al pulsarla en ámbar recarga como siempre y, si sale bien, vuelve a «Actualizado»', async () => {
    server.use(http.get('*/api/clientes', () => HttpResponse.json([])))
    const { queryClient } = renderConProviders(<Vista />)
    await screen.findByRole('button', { name: /^Actualizado / })
    server.use(http.get('*/api/clientes', () => HttpResponse.text('boom', { status: 503 })))
    await queryClient.refetchQueries({ queryKey: ['etiqueta-aviso'] })
    const aviso = await screen.findByRole('button', { name: /^Sin actualizar desde / })
    server.use(http.get('*/api/clientes', () => HttpResponse.json([])))
    await userEvent.click(aviso)
    expect(await screen.findByRole('button', { name: /^Actualizado \d\d:\d\d$/ })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('EtiquetaActualizado: el aviso se pone al día solo mientras dura (pestaña abierta toda la noche)', () => {
  const ultimaBuena = new Date(2026, 11, 16, 18, 5).getTime()
  const etiqueta = (sinActualizar: boolean) => (
    <AlertaProvider>
      <EtiquetaActualizado actualizadoEn={ultimaBuena} sinActualizar={sinActualizar} onRecargar={() => Promise.resolve()} />
    </AlertaProvider>
  )

  it('al cruzar la medianoche con el ámbar puesto, la hora gana la fecha sin que nada más cambie', () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(new Date(2026, 11, 16, 23, 58, 30))
      render(etiqueta(true))
      expect(screen.getByRole('button', { name: 'Sin actualizar desde 18:05 · pulsa para reintentar' })).toBeInTheDocument()
      const region = screen.getByRole('status')
      expect(region).toHaveTextContent('Lista sin actualizar desde las 18:05.')
      // Mientras el texto de la región no cambie, no se toca (no se vuelve a anunciar).
      const cambios: MutationRecord[] = []
      const observador = new MutationObserver((m) => cambios.push(...m))
      observador.observe(region, { childList: true, characterData: true, subtree: true })
      act(() => vi.advanceTimersByTime(60_000)) // 23:59:30, el mismo día
      expect(screen.getByRole('button', { name: 'Sin actualizar desde 18:05 · pulsa para reintentar' })).toBeInTheDocument()
      expect(observador.takeRecords().length + cambios.length).toBe(0)
      act(() => vi.advanceTimersByTime(60_000)) // 00:00:30 del 17/12
      expect(screen.getByRole('button', { name: 'Sin actualizar desde 16/12 18:05 · pulsa para reintentar' })).toBeInTheDocument()
      expect(region).toHaveTextContent('Lista sin actualizar desde el 16/12 a las 18:05.')
      observador.disconnect()
    } finally {
      vi.useRealTimers()
    }
  })

  it('el reloj solo corre mientras hay aviso: se para al volver a «Actualizado» y al desmontar', () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(new Date(2026, 11, 16, 20, 0))
      const { rerender, unmount } = render(etiqueta(false))
      expect(vi.getTimerCount()).toBe(0)
      rerender(etiqueta(true))
      expect(vi.getTimerCount()).toBe(1)
      rerender(etiqueta(false))
      expect(vi.getTimerCount()).toBe(0)
      rerender(etiqueta(true))
      unmount()
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })
})
