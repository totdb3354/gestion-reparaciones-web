import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { Outlet } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CLAVE_CARGA_TECNICOS } from '@/shared/api/cargaTecnicos'
import type { CargaTecnicosRespuesta } from '@/shared/api/client'
import { INTERVALO_CARGA_MS } from '@/shared/api/refresco'
import {
  abrirPanelCarga, CLAVE_PANEL_CARGA, cerrarPanelCarga, minimizarPanelCarga, moverPanelCarga, panelCarga, recibirFiltroPorTecnico,
} from '@/shared/lib/panelCarga'
import { renderConProviders, renderConRouter, SESION_ADMIN, SESION_RENDIMIENTO, SESION_SUPER, SESION_TEC, SESION_TEC_RENDIMIENTO } from '@/test/render'
import { server } from '@/test/server'
import { desglose, filaCarga } from '../../test/fabrica'
import { Dialog, DialogContent, DialogTitle } from '@/shared/ui/dialog'
import { PanelCarga } from './PanelCarga'

// Pedidos: B 95 (≥ 90), A 50, C 0. Total: A 95 y C 92 (los dos ≥ 90), B 0. El toggle reordena y cambia el contador.
const RESPUESTA: CargaTecnicosRespuesta = {
  pedidos: [
    filaCarga({ idTec: 1, nombre: 'Técnico A', pctHecho: 20, pctPendiente: 30, pendiente: desglose({ normales: 3 }) }),
    filaCarga({ idTec: 2, nombre: 'Técnico B', pctHecho: 40, pctPendiente: 55 }),
    filaCarga({ idTec: 3, nombre: 'Técnico C' }),
  ],
  total: [
    filaCarga({ idTec: 1, nombre: 'Técnico A', pctHecho: 50, pctPendiente: 45 }),
    filaCarga({ idTec: 2, nombre: 'Técnico B' }),
    filaCarga({ idTec: 3, nombre: 'Técnico C', pctHecho: 60, pctPendiente: 32 }),
  ],
}

// Lo que llega en el refresco siguiente: en Pedidos, C 99, A 92 (dos ≥ 90) y B 10. Orden C, A, B.
const SIGUIENTE: CargaTecnicosRespuesta = {
  pedidos: [
    filaCarga({ idTec: 1, nombre: 'Técnico A', pctHecho: 42, pctPendiente: 50 }),
    filaCarga({ idTec: 2, nombre: 'Técnico B', pctPendiente: 10 }),
    filaCarga({ idTec: 3, nombre: 'Técnico C', pctHecho: 9, pctPendiente: 90 }),
  ],
  total: RESPUESTA.total,
}

function servirCarga(respuesta: CargaTecnicosRespuesta = RESPUESTA) {
  const peticiones = { n: 0 }
  server.use(
    http.get('*/api/reparaciones/carga-tecnicos', () => {
      peticiones.n += 1
      return HttpResponse.json(respuesta)
    }),
  )
  return peticiones
}

/** Como `servirCarga`, pero la respuesta espera a `soltar()`: deja el panel en la primera carga el tiempo que haga falta. */
function servirCargaRetenida() {
  let soltar!: () => void
  const espera = new Promise<void>((r) => {
    soltar = r
  })
  server.use(
    http.get('*/api/reparaciones/carga-tecnicos', async () => {
      await espera
      return HttpResponse.json(RESPUESTA)
    }),
  )
  return { soltar }
}

const montar = (sesion = SESION_SUPER) => renderConProviders(<PanelCarga />, { sesion })
const panel = () => screen.getByRole('region', { name: 'Carga de técnicos' })
const esperarLista = async () =>
  within(await screen.findByRole('region', { name: 'Carga de técnicos' })).findByRole('list', { name: 'Carga por técnico' })
/** Nombres en el orden pintado: el primer <span> de cada fila es el nombre. */
const nombres = () =>
  within(within(panel()).getByRole('list', { name: 'Carga por técnico' }))
    .getAllByRole('listitem')
    .map((li) => li.querySelector('span')?.textContent)
const filaDe = (nombre: string) => within(panel()).getByText(nombre).closest('button')!
const pastilla = () => screen.getByTestId('pastilla-carga')
const guardado = () => JSON.parse(localStorage.getItem(CLAVE_PANEL_CARGA) ?? 'null')
const avanzar = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })

afterEach(() => {
  vi.useRealTimers()
})

describe('PanelCarga: quién lo ve', () => {
  it('el técnico: ni panel ni pastilla, y no pide la carga', async () => {
    const peticiones = servirCarga()
    montar(SESION_TEC)
    await act(() => new Promise((r) => setTimeout(r, 50)))
    expect(screen.queryByRole('region', { name: 'Carga de técnicos' })).not.toBeInTheDocument()
    expect(screen.queryByTestId('pastilla-carga')).not.toBeInTheDocument()
    expect(peticiones.n).toBe(0)
  })

  it('el supertécnico, de fábrica: abierto, en Pedidos, de más a menos carga y arriba a la derecha', async () => {
    servirCarga()
    montar()
    await esperarLista()
    expect(nombres()).toEqual(['Técnico B', 'Técnico A', 'Técnico C'])
    expect(within(panel()).getByRole('button', { name: 'Pedidos' })).toHaveAttribute('aria-pressed', 'true')
    expect(panel()).toHaveStyle({ right: '16px', top: '80px' })
  })

  it('el admin también lo ve', async () => {
    servirCarga()
    montar(SESION_ADMIN)
    expect(await esperarLista()).toBeInTheDocument()
  })
})

describe('PanelCarga: RENDIMIENTO sin LOGISTICA', () => {
  it('ve la lista y la fila no es un botón: pulsarla no navega', async () => {
    servirCarga()
    montar(SESION_RENDIMIENTO)
    const lista = await esperarLista()
    expect(within(lista).queryAllByRole('button').filter((b) => !b.getAttribute('aria-label')?.startsWith('Salida de hoy'))).toHaveLength(0)
    await userEvent.click(within(panel()).getByText('Técnico A'))
    expect(screen.getByRole('region', { name: 'Carga de técnicos' })).toBeInTheDocument()
  })
})

describe('PanelCarga: técnico con RENDIMIENTO', () => {
  it('ve el panel como RENDIMIENTO aunque también sea técnico', async () => {
    servirCarga()
    montar(SESION_TEC_RENDIMIENTO)
    expect(await esperarLista()).toBeInTheDocument()
  })
})

describe('PanelCarga: abierto', () => {
  it('Total reordena sin volver a pedir y se recuerda', async () => {
    const peticiones = servirCarga()
    montar()
    await esperarLista()
    await userEvent.click(within(panel()).getByRole('button', { name: 'Total' }))
    expect(nombres()).toEqual(['Técnico A', 'Técnico C', 'Técnico B'])
    expect(peticiones.n).toBe(1)
    expect(guardado()).toMatchObject({ alcance: 'total' })
  })

  it('pinta el sitio recordado (arriba se cuenta desde la barra azul de 64 px)', async () => {
    moverPanelCarga({ esq: 'tl', x: 20, y: 36 })
    servirCarga()
    montar()
    await esperarLista()
    expect(panel()).toHaveStyle({ left: '20px', top: '100px' })
  })

  it('la burbuja de la fila: lo de su alcance, la pista del clic y sin title (1.20.0)', async () => {
    servirCarga({
      pedidos: [{ ...RESPUESTA.pedidos[0], hechoPorTarea: [{ tarea: 'Batería', cantidad: 2, detalle: null }] }, ...RESPUESTA.pedidos.slice(1)],
      total: [{ ...RESPUESTA.total[0], hechoPorTarea: [{ tarea: 'Batería', cantidad: 3, detalle: null }, { tarea: 'Chasis', cantidad: 4, detalle: null }] }, ...RESPUESTA.total.slice(1)],
    })
    montar()
    await esperarLista()
    expect(filaDe('Técnico A')).not.toHaveAttribute('title')
    await userEvent.hover(filaDe('Técnico A'))
    const enPedidos = await screen.findByRole('tooltip')
    expect(enPedidos).toHaveTextContent('Pedidos 50 % · 20 % hecho')
    expect(enPedidos).toHaveTextContent(/Hecho hoy\s*2\s*Batería\s*Pendiente\s*3\s*normales/)
    expect(enPedidos).toHaveTextContent('Click: ver sus asignaciones')
    await userEvent.unhover(filaDe('Técnico A'))
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull())
    // «Pedidos | Total» cambia lo que cuentan las dos secciones
    await userEvent.click(within(panel()).getByRole('button', { name: 'Total' }))
    await userEvent.hover(filaDe('Técnico A'))
    const enTotal = await screen.findByRole('tooltip')
    expect(enTotal).toHaveTextContent('Total 95 % · 50 % hecho')
    expect(enTotal).toHaveTextContent(/Hecho hoy\s*3\s*Batería\s*4\s*Chasis\s*Pendiente\s*nada asignado/)
  })

  it('sin técnicos activos lo dice', async () => {
    servirCarga({ pedidos: [], total: [] })
    montar()
    expect(await screen.findByText('Sin técnicos activos')).toBeInTheDocument()
  })

  it('si falla sin datos, el mensaje va en el panel y no se apila el diálogo de error global', async () => {
    server.use(http.get('*/api/reparaciones/carga-tecnicos', () => new HttpResponse(null, { status: 500 })))
    montar()
    expect(await screen.findByText('No se pudo cargar la carga de técnicos.')).toBeInTheDocument()
    expect(screen.queryByText(/HTTP 500/)).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('Escape y un clic fuera no lo cierran', async () => {
    servirCarga()
    montar()
    await esperarLista()
    await userEvent.keyboard('{Escape}')
    await userEvent.click(document.body)
    expect(panel()).toBeInTheDocument()
    expect(panelCarga.get().estado).toBe('abierto')
  })
})

describe('PanelCarga: minimizado y cerrado', () => {
  it('«–» deja la pastilla con una mini-barra por técnico y el contador; un clic la abre', async () => {
    servirCarga()
    montar()
    await esperarLista()
    await userEvent.click(within(panel()).getByRole('button', { name: 'Minimizar el panel de carga' }))
    expect(screen.queryByRole('region', { name: 'Carga de técnicos' })).not.toBeInTheDocument()
    expect(within(pastilla()).getByText('1 al 90 %+')).toBeInTheDocument()
    expect(pastilla().querySelectorAll('i')).toHaveLength(3)
    expect(guardado()).toMatchObject({ estado: 'minimizado' })
    await userEvent.click(within(pastilla()).getByRole('button', { name: 'Abrir el panel de carga' }))
    expect(await esperarLista()).toBeInTheDocument()
  })

  it('el contador de la pastilla sigue al alcance', async () => {
    servirCarga()
    montar()
    await esperarLista()
    await userEvent.click(within(panel()).getByRole('button', { name: 'Total' }))
    await userEvent.click(within(panel()).getByRole('button', { name: 'Minimizar el panel de carga' }))
    expect(within(pastilla()).getByText('2 al 90 %+')).toBeInTheDocument()
  })

  it('la × de la pastilla lo cierra', async () => {
    servirCarga()
    minimizarPanelCarga()
    montar()
    await within(await screen.findByTestId('pastilla-carga')).findByText('1 al 90 %+')
    await userEvent.click(within(pastilla()).getByRole('button', { name: 'Cerrar el panel de carga' }))
    expect(screen.queryByTestId('pastilla-carga')).not.toBeInTheDocument()
    expect(panelCarga.get().estado).toBe('cerrado')
  })
})

describe('PanelCarga: actualización', () => {
  it('abierto o minimizado vuelve a pedir cada 30 s; cerrado no pide nada', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const peticiones = servirCarga()
    montar()
    await esperarLista()
    expect(peticiones.n).toBe(1)
    await avanzar(INTERVALO_CARGA_MS)
    await waitFor(() => expect(peticiones.n).toBe(2))
    act(() => minimizarPanelCarga())
    await avanzar(INTERVALO_CARGA_MS)
    await waitFor(() => expect(peticiones.n).toBe(3))
    act(() => cerrarPanelCarga())
    await avanzar(INTERVALO_CARGA_MS * 2)
    expect(peticiones.n).toBe(3)
  })

  it('con el ratón encima no cambia nada; al salir se pone al día', async () => {
    servirCarga()
    const { queryClient } = montar()
    await esperarLista()
    fireEvent.pointerEnter(panel())
    const peticiones = servirCarga(SIGUIENTE)
    await act(() => queryClient.invalidateQueries({ queryKey: CLAVE_CARGA_TECNICOS }))
    await waitFor(() => expect(peticiones.n).toBe(1))
    expect(nombres()).toEqual(['Técnico B', 'Técnico A', 'Técnico C'])
    fireEvent.pointerLeave(panel())
    expect(nombres()).toEqual(['Técnico C', 'Técnico A', 'Técnico B'])
  })

  it('pasar por la burbuja al salir no deja el panel congelado', async () => {
    servirCarga()
    const { queryClient } = montar()
    await esperarLista()
    await userEvent.hover(filaDe('Técnico A'))
    await screen.findByRole('tooltip')
    fireEvent.pointerLeave(panel())
    fireEvent.pointerEnter(document.querySelector('[data-slot="tooltip-content"]')!)
    servirCarga(SIGUIENTE)
    await act(() => queryClient.invalidateQueries({ queryKey: CLAVE_CARGA_TECNICOS }))
    await waitFor(() => expect(nombres()).toEqual(['Técnico C', 'Técnico A', 'Técnico B']))
  })

  it('mientras llega la primera respuesta, el panel dice «Cargando…»', async () => {
    const compuerta = servirCargaRetenida()
    montar()
    expect(await within(await screen.findByRole('region', { name: 'Carga de técnicos' })).findByText('Cargando…')).toBeInTheDocument()
    compuerta.soltar()
    await esperarLista()
  })

  it('con el ratón encima durante la primera carga, la lista sale en cuanto llegan los datos', async () => {
    const compuerta = servirCargaRetenida()
    montar()
    await screen.findByRole('region', { name: 'Carga de técnicos' })
    fireEvent.pointerEnter(panel())
    compuerta.soltar()
    // Aún no se había pintado nada: no hay copia que congelar, así que no se queda en «Cargando…» hasta que salga el ratón.
    expect(await esperarLista()).toBeInTheDocument()
    expect(nombres()).toEqual(['Técnico B', 'Técnico A', 'Técnico C'])
  })

  it('si se minimiza con el ratón encima, la pastilla no se queda congelada', async () => {
    servirCarga()
    const { queryClient } = montar()
    await esperarLista()
    fireEvent.pointerEnter(panel())
    await userEvent.click(within(panel()).getByRole('button', { name: 'Minimizar el panel de carga' }))
    servirCarga(SIGUIENTE)
    await act(() => queryClient.invalidateQueries({ queryKey: CLAVE_CARGA_TECNICOS }))
    expect(await within(pastilla()).findByText('2 al 90 %+')).toBeInTheDocument()
  })

  it('minimizar con el ratón encima y reabrir desde fuera no deja el panel congelado', async () => {
    servirCarga()
    const { queryClient } = montar()
    await esperarLista()
    fireEvent.pointerEnter(panel())
    await userEvent.click(within(panel()).getByRole('button', { name: 'Minimizar el panel de carga' }))
    act(() => abrirPanelCarga())
    servirCarga(SIGUIENTE)
    await act(() => queryClient.invalidateQueries({ queryKey: CLAVE_CARGA_TECNICOS }))
    await waitFor(() => expect(nombres()).toEqual(['Técnico C', 'Técnico A', 'Técnico B']))
  })

  it('cerrar con el ratón encima y reabrir desde fuera no deja el panel congelado', async () => {
    servirCarga()
    const { queryClient } = montar()
    await esperarLista()
    fireEvent.pointerEnter(panel())
    await userEvent.click(within(panel()).getByRole('button', { name: 'Cerrar el panel de carga' }))
    act(() => abrirPanelCarga())
    servirCarga(SIGUIENTE)
    await act(() => queryClient.invalidateQueries({ queryKey: CLAVE_CARGA_TECNICOS }))
    await waitFor(() => expect(nombres()).toEqual(['Técnico C', 'Técnico A', 'Técnico B']))
  })

  it('si el refresco falla teniendo datos, se siguen viendo y no sale el mensaje de error', async () => {
    servirCarga()
    const { queryClient } = montar()
    await esperarLista()
    server.use(http.get('*/api/reparaciones/carga-tecnicos', () => new HttpResponse(null, { status: 500 })))
    await act(() => queryClient.invalidateQueries({ queryKey: CLAVE_CARGA_TECNICOS }))
    await act(() => new Promise((r) => setTimeout(r, 50)))
    expect(nombres()).toEqual(['Técnico B', 'Técnico A', 'Técnico C'])
    expect(screen.queryByText('No se pudo cargar la carga de técnicos.')).not.toBeInTheDocument()
  })

  it('la pastilla sin datos solo dice «Carga»', async () => {
    server.use(http.get('*/api/reparaciones/carga-tecnicos', () => new HttpResponse(null, { status: 500 })))
    minimizarPanelCarga()
    montar()
    const caja = await screen.findByTestId('pastilla-carga')
    await act(() => new Promise((r) => setTimeout(r, 50)))
    expect(within(caja).getByText('Carga')).toBeInTheDocument()
    expect(within(caja).queryByText(/al 90 %\+/)).not.toBeInTheDocument()
  })
})

describe('PanelCarga: arrastre', () => {
  // jsdom no pinta: las cajas miden 0 × 0 y están en el origen, y la ventana mide 1024 × 768 (innerWidth/innerHeight).
  it('soltar la pastilla en otro sitio guarda la esquina más cercana y no la abre', async () => {
    servirCarga()
    minimizarPanelCarga()
    montar()
    const caja = await screen.findByTestId('pastilla-carga')
    const abrir = within(caja).getByRole('button', { name: 'Abrir el panel de carga' })
    // 300 px a la izquierda y 250 hacia arriba: la caja queda en (0, 64), recortada (nunca bajo la barra azul).
    fireEvent.pointerDown(abrir, { pointerId: 1, button: 0, clientX: 500, clientY: 400 })
    fireEvent.pointerMove(caja, { pointerId: 1, clientX: 200, clientY: 150 })
    expect(caja).toHaveStyle({ left: '0px', top: '64px' })
    fireEvent.pointerUp(caja, { pointerId: 1, clientX: 200, clientY: 150 })
    fireEvent.click(caja) // el clic que el navegador manda al soltar: con la captura, al contenedor
    expect(panelCarga.get()).toMatchObject({ estado: 'minimizado', ancla: { esq: 'tl', x: 0, y: 0 } })
    expect(guardado()).toMatchObject({ ancla: { esq: 'tl', x: 0, y: 0 } })
    expect(screen.getByTestId('pastilla-carga')).toHaveStyle({ left: '0px', top: '64px' })
  })

  it('un clic sin moverse (por debajo de 4 px) la abre', async () => {
    servirCarga()
    minimizarPanelCarga()
    montar()
    const caja = await screen.findByTestId('pastilla-carga')
    const abrir = within(caja).getByRole('button', { name: 'Abrir el panel de carga' })
    fireEvent.pointerDown(abrir, { pointerId: 1, button: 0, clientX: 500, clientY: 400 })
    fireEvent.pointerMove(caja, { pointerId: 1, clientX: 502, clientY: 401 })
    fireEvent.pointerUp(caja, { pointerId: 1, clientX: 502, clientY: 401 })
    fireEvent.click(caja) // con la captura del puntero, el navegador manda el clic al contenedor, no al botón
    expect(await esperarLista()).toBeInTheDocument()
  })

  it('con el teclado (Intro sobre «Abrir») la pastilla se abre sin eventos de puntero', async () => {
    servirCarga()
    minimizarPanelCarga()
    montar()
    const caja = await screen.findByTestId('pastilla-carga')
    fireEvent.click(within(caja).getByRole('button', { name: 'Abrir el panel de carga' }))
    expect(await esperarLista()).toBeInTheDocument()
  })

  it('un arrastre cancelado no se traga el siguiente clic del teclado', async () => {
    servirCarga()
    minimizarPanelCarga()
    montar()
    const caja = await screen.findByTestId('pastilla-carga')
    fireEvent.pointerDown(caja, { pointerId: 1, button: 0, clientX: 500, clientY: 400 })
    fireEvent.pointerMove(caja, { pointerId: 1, clientX: 200, clientY: 150 })
    fireEvent.pointerCancel(caja, { pointerId: 1 })
    fireEvent.click(within(caja).getByRole('button', { name: 'Abrir el panel de carga' }))
    expect(await esperarLista()).toBeInTheDocument()
  })

  it('el panel se arrastra por la cabecera, y sus botones no arrastran', async () => {
    servirCarga()
    montar()
    await esperarLista()
    const asa = within(panel()).getByTitle('Arrastra para moverlo')
    fireEvent.pointerDown(within(panel()).getByRole('button', { name: 'Total' }), { pointerId: 1, button: 0, clientX: 500, clientY: 400 })
    fireEvent.pointerMove(asa, { pointerId: 1, clientX: 100, clientY: 100 })
    expect(panel()).toHaveStyle({ right: '16px', top: '80px' }) // empezó en un botón: no hay arrastre
    fireEvent.pointerUp(asa, { pointerId: 1, clientX: 100, clientY: 100 })
    fireEvent.pointerDown(asa, { pointerId: 2, button: 0, clientX: 500, clientY: 400 })
    fireEvent.pointerMove(asa, { pointerId: 2, clientX: 900, clientY: 700 })
    fireEvent.pointerUp(asa, { pointerId: 2, clientX: 900, clientY: 700 })
    // La caja, llevada a (400, 300): su centro cae arriba a la izquierda (la mitad vertical de 64..768 es 416).
    expect(panelCarga.get().ancla).toEqual({ esq: 'tl', x: 400, y: 236 })
  })
})

describe('PanelCarga: pulsar un técnico', () => {
  it('desde otra pantalla lleva a Asignaciones y pide su filtro; el panel sigue abierto', async () => {
    servirCarga()
    const recibidos: number[] = []
    const baja = recibirFiltroPorTecnico((idTec) => {
      recibidos.push(idTec)
    })
    function Marco() {
      return (
        <>
          <Outlet />
          <PanelCarga />
        </>
      )
    }
    const { router } = renderConRouter(
      [
        {
          element: <Marco />,
          children: [
            { path: '/stock', element: <p>STOCK</p> },
            { path: '/reparaciones/asignaciones', element: <p>ASIGNACIONES</p> },
          ],
        },
      ],
      { sesion: SESION_SUPER, ruta: '/stock' },
    )
    await esperarLista()
    await userEvent.click(filaDe('Técnico B'))
    expect(await screen.findByText('ASIGNACIONES')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/reparaciones/asignaciones')
    expect(recibidos).toEqual([2])
    expect(panel()).toBeInTheDocument()
    baja()
  })
})

describe('PanelCarga: con una ventana abierta', () => {
  const montarConVentana = () =>
    renderConProviders(
      <>
        <Dialog open>
          <DialogContent aria-describedby={undefined}>
            <DialogTitle>Asignar trabajos</DialogTitle>
          </DialogContent>
        </Dialog>
        <PanelCarga />
      </>,
      { sesion: SESION_SUPER },
    )
  const ventana = () => screen.getByRole('dialog', { name: 'Asignar trabajos' })
  const tick = () => act(() => new Promise<void>((r) => setTimeout(r, 0)))

  it('el panel recibe el ratón: Total se pulsa y la ventana sigue', async () => {
    servirCarga()
    montarConVentana()
    await tick()
    const panelAbierto = await screen.findByRole('region', { name: 'Carga de técnicos', hidden: true })
    await userEvent.click(within(panelAbierto).getByRole('button', { name: 'Total', hidden: true }))
    expect(within(panelAbierto).getByRole('button', { name: 'Total', hidden: true })).toHaveAttribute('aria-pressed', 'true')
    expect(ventana()).toBeInTheDocument()
  })

  it('minimizar y reabrir desde la pastilla no cierran la ventana', async () => {
    servirCarga()
    montarConVentana()
    await tick()
    const panelAbierto = await screen.findByRole('region', { name: 'Carga de técnicos', hidden: true })
    await userEvent.click(within(panelAbierto).getByRole('button', { name: 'Minimizar el panel de carga', hidden: true }))
    expect(screen.getByTestId('pastilla-carga')).toBeInTheDocument()
    expect(ventana()).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Abrir el panel de carga', hidden: true }))
    expect(await screen.findByRole('region', { name: 'Carga de técnicos', hidden: true })).toBeInTheDocument()
    expect(ventana()).toBeInTheDocument()
  })

  it('el panel y la pastilla llevan la marca y la capa que sube con una ventana abierta', async () => {
    servirCarga()
    montarConVentana()
    const panelAbierto = await screen.findByRole('region', { name: 'Carga de técnicos', hidden: true })
    expect(panelAbierto).toHaveAttribute('data-encima-de-ventanas')
    expect(panelAbierto.className).toContain('dialog-overlay')
    act(() => minimizarPanelCarga())
    const pastillaViva = await screen.findByTestId('pastilla-carga')
    expect(pastillaViva).toHaveAttribute('data-encima-de-ventanas')
    expect(pastillaViva.className).toContain('dialog-overlay')
  })

  it('la rueda y el arrastre táctil sobre la lista no llegan a `document` con una ventana abierta (Radix los cancelaría ahí)', async () => {
    servirCarga()
    montarConVentana()
    await tick()
    const lista = await screen.findByRole('list', { name: 'Carga por técnico', hidden: true })
    const contenedor = lista.parentElement!
    const oyente = vi.fn()
    document.addEventListener('wheel', oyente)
    document.addEventListener('touchmove', oyente)
    try {
      fireEvent.wheel(contenedor, { deltaY: 120 })
      fireEvent.touchMove(contenedor)
      expect(oyente).not.toHaveBeenCalled()
    } finally {
      document.removeEventListener('wheel', oyente)
      document.removeEventListener('touchmove', oyente)
    }
  })

  it('la rueda sobre la lista tampoco llega a `document` sin ventana abierta', async () => {
    servirCarga()
    montar()
    const lista = await esperarLista()
    const oyente = vi.fn()
    document.addEventListener('wheel', oyente)
    try {
      fireEvent.wheel(lista.parentElement!, { deltaY: 120 })
      expect(oyente).not.toHaveBeenCalled()
    } finally {
      document.removeEventListener('wheel', oyente)
    }
  })

  it('tocar el panel no le quita el foco al campo de la ventana ni selecciona su texto', async () => {
    servirCarga()
    renderConProviders(
      <>
        <Dialog open>
          <DialogContent aria-describedby={undefined}>
            <DialogTitle>Asignar trabajos</DialogTitle>
            <input aria-label="IMEI" />
          </DialogContent>
        </Dialog>
        <PanelCarga />
      </>,
      { sesion: SESION_SUPER },
    )
    await tick()
    const campo = screen.getByRole('textbox', { name: 'IMEI' }) as HTMLInputElement
    campo.focus()
    await userEvent.type(campo, '35123')
    const panelAbierto = await screen.findByRole('region', { name: 'Carga de técnicos', hidden: true })
    await userEvent.click(within(panelAbierto).getByRole('button', { name: 'Total', hidden: true }))
    await tick()
    expect(document.activeElement).toBe(campo)
    expect(campo.selectionStart).toBe(5)
    expect(campo.selectionEnd).toBe(5)
  })

  it('pulsar la pastilla no le quita el foco al campo de la ventana y abre el panel', async () => {
    servirCarga()
    renderConProviders(
      <>
        <Dialog open>
          <DialogContent aria-describedby={undefined}>
            <DialogTitle>Asignar trabajos</DialogTitle>
            <input aria-label="IMEI" />
          </DialogContent>
        </Dialog>
        <PanelCarga />
      </>,
      { sesion: SESION_SUPER },
    )
    await tick()
    const campo = screen.getByRole('textbox', { name: 'IMEI' }) as HTMLInputElement
    campo.focus()
    await userEvent.type(campo, '35123')
    const panelAbierto = await screen.findByRole('region', { name: 'Carga de técnicos', hidden: true })
    await userEvent.click(within(panelAbierto).getByRole('button', { name: 'Minimizar el panel de carga', hidden: true }))
    campo.focus()
    campo.setSelectionRange(5, 5)
    await userEvent.click(await screen.findByRole('button', { name: 'Abrir el panel de carga', hidden: true }))
    expect(await screen.findByRole('region', { name: 'Carga de técnicos', hidden: true })).toBeInTheDocument()
    expect(document.activeElement).toBe(campo)
    expect(campo.selectionStart).toBe(5)
    expect(campo.selectionEnd).toBe(5)
  })

  describe('en «Teléfonos › Pedidos»', () => {
    const montarRuta = (ruta: string) => {
      const { router } = renderConRouter(
        [{ children: [{ path: '/telefonos/pedidos', element: <PanelCarga /> }, { path: '/stock', element: <PanelCarga /> }] }],
        { sesion: SESION_SUPER, ruta },
      )
      return router
    }

    it('no se pinta (ni pide la carga) y lo recordado queda como estaba; al salir vuelve', async () => {
      const peticiones = servirCarga()
      localStorage.setItem(CLAVE_PANEL_CARGA, JSON.stringify({ estado: 'abierto', alcance: 'total', ancla: { esq: 'tr', x: 40, y: 50 } }))
      const antes = localStorage.getItem(CLAVE_PANEL_CARGA)
      const router = montarRuta('/telefonos/pedidos')
      await tick()
      expect(screen.queryByRole('region', { name: 'Carga de técnicos', hidden: true })).not.toBeInTheDocument()
      expect(peticiones.n).toBe(0)
      expect(localStorage.getItem(CLAVE_PANEL_CARGA)).toBe(antes)
      await act(() => router.navigate('/stock'))
      expect(await screen.findByRole('region', { name: 'Carga de técnicos', hidden: true })).toBeInTheDocument()
      expect(localStorage.getItem(CLAVE_PANEL_CARGA)).toBe(antes)
    })

    it('en otra ruta se pinta', async () => {
      servirCarga()
      montarRuta('/stock')
      expect(await screen.findByRole('region', { name: 'Carga de técnicos', hidden: true })).toBeInTheDocument()
    })
  })

  describe('pulsar un técnico con una ventana abierta', () => {
    const montarEn = (ruta: string) => {
      function Marco() {
        return (
          <>
            <Outlet />
            <Dialog open>
              <DialogContent aria-describedby={undefined}>
                <DialogTitle>Asignar trabajos</DialogTitle>
              </DialogContent>
            </Dialog>
            <PanelCarga />
          </>
        )
      }
      return renderConRouter(
        [
          {
            element: <Marco />,
            children: [
              { path: '/stock', element: <p>STOCK</p> },
              { path: '/reparaciones/asignaciones', element: <p>ASIGNACIONES</p> },
            ],
          },
        ],
        { sesion: SESION_SUPER, ruta },
      )
    }

    it('fuera de Asignaciones no navega ni pide filtro (se perdería lo no guardado)', async () => {
      servirCarga()
      const recibidos: number[] = []
      const baja = recibirFiltroPorTecnico((idTec) => {
        recibidos.push(idTec)
      })
      const { router } = montarEn('/stock')
      try {
        await tick()
        await screen.findByRole('list', { name: 'Carga por técnico', hidden: true })
        const boton = within(screen.getByRole('region', { name: 'Carga de técnicos', hidden: true })).getByText('Técnico B').closest('button')!
        await userEvent.click(boton)
        await tick()
        expect(router.state.location.pathname).toBe('/stock')
        expect(recibidos).toEqual([])
        expect(ventana()).toBeInTheDocument()
      } finally {
        baja()
      }
    })

    it('en Asignaciones pide el filtro (filtra la tabla de detrás sin perder nada)', async () => {
      servirCarga()
      const recibidos: number[] = []
      const baja = recibirFiltroPorTecnico((idTec) => {
        recibidos.push(idTec)
      })
      const { router } = montarEn('/reparaciones/asignaciones')
      try {
        await tick()
        await screen.findByRole('list', { name: 'Carga por técnico', hidden: true })
        await userEvent.click(within(screen.getByRole('region', { name: 'Carga de técnicos', hidden: true })).getByText('Técnico B').closest('button')!)
        await waitFor(() => expect(recibidos).toEqual([2]))
        expect(router.state.location.pathname).toBe('/reparaciones/asignaciones')
      } finally {
        baja()
      }
    })
  })
})

describe('PanelCarga: arrastre en el móvil (< 768 px)', () => {
  const movil = () => vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(width < 48rem)', media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false }))
  afterEach(() => { vi.unstubAllGlobals() })

  it('arrastrar la pastilla no la mueve, no guarda ancla y un toque la abre', async () => {
    movil()
    servirCarga()
    minimizarPanelCarga()
    montar()
    const caja = await screen.findByTestId('pastilla-carga')
    const antes = localStorage.getItem(CLAVE_PANEL_CARGA)
    fireEvent.pointerDown(caja, { pointerId: 1, button: 0, clientX: 500, clientY: 400 })
    fireEvent.pointerMove(caja, { pointerId: 1, clientX: 200, clientY: 150 })
    expect(caja.style.left).toBe('')
    fireEvent.pointerUp(caja, { pointerId: 1, clientX: 200, clientY: 150 })
    expect(localStorage.getItem(CLAVE_PANEL_CARGA)).toBe(antes)
    fireEvent.click(caja) // el toque sigue abriendo: no se anula como si fuera un arrastre
    expect(await esperarLista()).toBeInTheDocument()
  })

  it('arrastrar la cabecera del panel no guarda ancla', async () => {
    movil()
    servirCarga()
    montar()
    await esperarLista()
    const antes = localStorage.getItem(CLAVE_PANEL_CARGA)
    const asa = within(panel()).getByTitle('Arrastra para moverlo')
    fireEvent.pointerDown(asa, { pointerId: 2, button: 0, clientX: 500, clientY: 400 })
    fireEvent.pointerMove(asa, { pointerId: 2, clientX: 900, clientY: 700 })
    fireEvent.pointerUp(asa, { pointerId: 2, clientX: 900, clientY: 700 })
    expect(panel().style.left).toBe('')
    expect(localStorage.getItem(CLAVE_PANEL_CARGA)).toBe(antes)
  })
})

describe('PanelCarga: quien no viene hoy', () => {
  const conAusente: CargaTecnicosRespuesta = {
    pedidos: [filaCarga({ idTec: 1, nombre: 'Técnico A', pctHecho: 20, pctPendiente: 30 }), filaCarga({ idTec: 2, nombre: 'Técnico B', ausente: true })],
    total: [filaCarga({ idTec: 1, nombre: 'Técnico A', pctHecho: 20, pctPendiente: 30 }), filaCarga({ idTec: 2, nombre: 'Técnico B', ausente: true })],
  }

  it('quien no viene hoy sale abajo, bajo «No vienen hoy», sin barras', async () => {
    servirCarga(conAusente)
    abrirPanelCarga()
    montar()
    const lista = await esperarLista()
    const items = within(lista).getAllByRole('listitem')
    expect(items.at(-1)).toHaveTextContent('Técnico B')
    expect(items.at(-1)).toHaveTextContent('Ausente')
    expect(within(items.at(-1)!).getByText('No viene hoy')).toBeInTheDocument()
    expect(screen.getByText('No vienen hoy')).toBeInTheDocument()
  })

  it('sin ausentes no sale el separador', async () => {
    servirCarga()
    abrirPanelCarga()
    montar()
    await esperarLista()
    expect(screen.queryByText('No vienen hoy')).not.toBeInTheDocument()
  })
})

describe('salida del día', () => {
  const VISTA = {
    hoy: '2026-12-28', entradaHoy: '08:30', salidaNormalHoy: '14:30',
    dias: [{ fecha: '2026-12-28', entrada: '08:30', salidaNormal: '14:30' }],
    marcadas: [] as { fecha: string; salida: string; por: string | null }[], saltados: [],
  }
  const servirSalidas = (vista = VISTA) => server.use(http.get('*/api/tecnicos/1/salidas', () => HttpResponse.json(vista)))
  const reloj = () => screen.findByRole('button', { name: 'Salida de hoy de Técnico A' })
  const ventanaSalida = () => screen.findByRole('dialog', { name: 'Salida de Técnico A' })
  const abrirVentana = async () => {
    await userEvent.click(await reloj())
    return ventanaSalida()
  }
  const SUBE = '[body:has([data-slot=dialog-overlay])_&]:z-[55]'

  it.each([['RENDIMIENTO', SESION_RENDIMIENTO], ['ADMIN', SESION_ADMIN]])('%s ve el reloj y abre la ventana', async (_rol, sesion) => {
    servirCarga()
    servirSalidas()
    abrirPanelCarga()
    montar(sesion)
    expect(await abrirVentana()).toBeInTheDocument()
  })

  it('LOGÍSTICA no tiene reloj, pero ve «hasta 18:00»', async () => {
    servirCarga({ ...RESPUESTA, pedidos: RESPUESTA.pedidos.map((f) => (f.idTec === 1 ? { ...f, salidaHoy: '18:00' } : f)) })
    abrirPanelCarga()
    montar(SESION_SUPER)
    await within(await screen.findByRole('region', { name: 'Carga de técnicos' })).findByText('Técnico A')
    expect(screen.queryByRole('button', { name: /Salida de hoy/ })).toBeNull()
    expect(screen.getByText('hasta 18:00')).toBeInTheDocument()
  })

  it('con la ventana abierta el panel se queda en su capa normal; cerrada, vuelve a subir con otras', async () => {
    servirCarga()
    servirSalidas()
    abrirPanelCarga()
    montar(SESION_RENDIMIENTO)
    await esperarLista()
    const caja = panel()
    expect(caja).toHaveClass(SUBE)
    await abrirVentana()
    expect(caja).not.toHaveClass(SUBE)
    expect(caja).toHaveClass('z-30')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(caja).toHaveClass(SUBE)
  })

  it('la ventana no cuelga del panel: pulsar en ella no anula el `mousedown` (sus campos toman el foco)', async () => {
    servirCarga()
    servirSalidas()
    abrirPanelCarga()
    montar(SESION_RENDIMIENTO)
    const ventana = await abrirVentana()
    // fireEvent devuelve false si alguien llamó a preventDefault.
    expect(fireEvent.mouseDown(ventana)).toBe(true)
  })

  it('al cerrar la ventana, el foco vuelve al reloj', async () => {
    servirCarga()
    servirSalidas()
    abrirPanelCarga()
    montar(SESION_RENDIMIENTO)
    const boton = await reloj()
    await abrirVentana()
    expect(boton).not.toHaveFocus()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(boton).toHaveFocus())
  })

  it('también vuelve al reloj si el navegador no da el foco al botón pulsado (Safari y Firefox en macOS)', async () => {
    servirCarga()
    servirSalidas()
    abrirPanelCarga()
    montar(SESION_RENDIMIENTO)
    const boton = await reloj()
    fireEvent.click(boton)   // sin mover el foco, como allí: se queda en <body>
    await ventanaSalida()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(boton).toHaveFocus())
  })

  it('con otra ventana abierta, el foco vuelve al campo de esa ventana, no al reloj', async () => {
    servirCarga()
    servirSalidas()
    abrirPanelCarga()
    renderConProviders(
      <>
        <Dialog open>
          <DialogContent aria-describedby={undefined}>
            <DialogTitle>Asignar trabajos</DialogTitle>
            <button type="button">Otro</button>
            <input aria-label="IMEI" />
          </DialogContent>
        </Dialog>
        <PanelCarga />
      </>,
      { sesion: SESION_RENDIMIENTO },
    )
    const campo = await screen.findByRole('textbox', { name: 'IMEI' })
    act(() => campo.focus())
    await userEvent.click(await within(screen.getByTestId('panel-carga')).findByLabelText('Salida de hoy de Técnico A'))
    await ventanaSalida()
    await waitFor(() => expect(campo).not.toHaveFocus())
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Salida de Técnico A' })).toBeNull())
    await waitFor(() => expect(campo).toHaveFocus())
  })

  it('pasar por la ventana y cerrarla no deja el panel congelado', async () => {
    servirCarga()
    servirSalidas()
    abrirPanelCarga()
    const { queryClient } = montar(SESION_RENDIMIENTO)
    const ventana = await abrirVentana()
    // Con la ventana abierta el panel queda `aria-hidden`: se busca por su testid, no por su papel.
    fireEvent.pointerLeave(screen.getByTestId('panel-carga'))
    fireEvent.pointerEnter(ventana)
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    servirCarga(SIGUIENTE)
    await act(() => queryClient.invalidateQueries({ queryKey: CLAVE_CARGA_TECNICOS }))
    await waitFor(() => expect(nombres()).toEqual(['Técnico C', 'Técnico A', 'Técnico B']))
  })

  it('al guardar, el panel se descongela y pinta la carga nueva aunque el ratón siga «encima»', async () => {
    servirCarga()
    servirSalidas({ ...VISTA, marcadas: [{ fecha: '2026-12-28', salida: '18:00', por: 'Responsable' }] })
    server.use(http.put('*/api/tecnicos/1/salidas', () => HttpResponse.json(VISTA)))
    abrirPanelCarga()
    montar(SESION_RENDIMIENTO)
    const ventana = await abrirVentana()
    const quitar = await within(ventana).findByRole('button', { name: 'Quitar el 28/12' })
    fireEvent.pointerEnter(screen.getByTestId('panel-carga'))
    servirCarga(SIGUIENTE)
    fireEvent.click(quitar)
    await waitFor(() => {
      const lista = within(screen.getByTestId('panel-carga')).getByRole('list', { name: 'Carga por técnico', hidden: true })
      expect(within(lista).getAllByRole('listitem', { hidden: true }).map((li) => li.querySelector('span')?.textContent))
        .toEqual(['Técnico C', 'Técnico A', 'Técnico B'])
    })
  })

  it('si el reloj ya no está al cerrar la ventana (pasó a ausente), el foco va al botón de minimizar', async () => {
    servirCarga()
    servirSalidas()
    abrirPanelCarga()
    const { queryClient } = montar(SESION_RENDIMIENTO)
    const boton = await reloj()
    await abrirVentana()
    servirCarga({ ...RESPUESTA, pedidos: RESPUESTA.pedidos.map((f) => (f.idTec === 1 ? { ...f, ausente: true } : f)) })
    fireEvent.pointerLeave(screen.getByTestId('panel-carga'))
    await act(() => queryClient.invalidateQueries({ queryKey: CLAVE_CARGA_TECNICOS }))
    await waitFor(() => expect(boton).not.toBeInTheDocument())
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(within(panel()).getByRole('button', { name: 'Minimizar el panel de carga' })).toHaveFocus()
  })

  describe('tras guardar, con el ratón encima del panel', () => {
    const ANTES = ['Técnico B', 'Técnico A', 'Técnico C']
    const DESPUES = ['Técnico C', 'Técnico A', 'Técnico B']
    const HOY = { fecha: '2026-12-28', salida: '18:00', por: 'Responsable' }
    const MANANA = { fecha: '2026-12-29', salida: '18:00', por: 'Responsable' }

    /** Cada petición de la carga espera su turno: `responder(n, …)` contesta a la n-ésima (desde 0); sin respuesta, un 500. */
    function cargaPorTurnos() {
      const turnos: ((r?: CargaTecnicosRespuesta) => void)[] = []
      server.use(
        http.get('*/api/reparaciones/carga-tecnicos', async () => {
          const r = await new Promise<CargaTecnicosRespuesta | undefined>((ok) => turnos.push(ok))
          return r ? HttpResponse.json(r) : new HttpResponse(null, { status: 500 })
        }),
      )
      return {
        pedidas: (n: number) => waitFor(() => expect(turnos).toHaveLength(n)),
        responder: async (n: number, r?: CargaTecnicosRespuesta) => {
          await act(async () => {
            turnos[n](r)
            await new Promise((ok) => setTimeout(ok, 50))
          })
        },
      }
    }
    /** Como `nombres`, también con la ventana abierta (el panel queda `aria-hidden`). */
    const orden = () =>
      within(within(screen.getByTestId('panel-carga')).getByRole('list', { name: 'Carga por técnico', hidden: true }))
        .getAllByRole('listitem', { hidden: true })
        .map((li) => li.querySelector('span')?.textContent)
    const ratonEncima = () => fireEvent.pointerEnter(screen.getByTestId('panel-carga'))

    /** Panel pintado con la carga de antes y la ventana abierta; las cargas siguientes van por turnos. */
    async function preparar(marcadas = VISTA.marcadas) {
      servirCarga()
      servirSalidas({ ...VISTA, marcadas })
      server.use(http.put('*/api/tecnicos/1/salidas', () => HttpResponse.json({ ...VISTA, marcadas: marcadas.slice(1) })))
      abrirPanelCarga()
      const { queryClient } = montar(SESION_RENDIMIENTO)
      const ventana = await abrirVentana()
      return { queryClient, ventana, carga: cargaPorTurnos() }
    }
    async function guardar1800() {
      await userEvent.click(await screen.findByRole('combobox', { name: 'Sale a las' }))
      await userEvent.click(within(screen.getByRole('listbox', { name: 'Sale a las' })).getByRole('button', { name: /^18:00/ }))
      await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    }
    /** La espera ya acabó: con el ratón encima, la carga siguiente (`n`) no se pinta hasta que sale. */
    async function esperarQueCongela(queryClient: ReturnType<typeof montar>['queryClient'], carga: ReturnType<typeof cargaPorTurnos>, n: number) {
      act(() => void queryClient.invalidateQueries({ queryKey: CLAVE_CARGA_TECNICOS }))
      await carga.pedidas(n + 1)
      await carga.responder(n, RESPUESTA)
      expect(orden()).toEqual(DESPUES)
      fireEvent.pointerLeave(screen.getByTestId('panel-carga'))
      expect(orden()).toEqual(ANTES)
    }

    it('la carga nueva se pinta al llegar aunque el ratón entre antes; luego vuelve a congelar', async () => {
      const { queryClient, carga } = await preparar()
      await guardar1800()
      await carga.pedidas(1)
      ratonEncima()
      expect(orden()).toEqual(ANTES)
      await carga.responder(0, SIGUIENTE)
      expect(orden()).toEqual(DESPUES)
      await esperarQueCongela(queryClient, carga, 1)
    })

    it('si esa carga falla, se pinta la siguiente que llegue; luego vuelve a congelar', async () => {
      const { queryClient, carga } = await preparar()
      await guardar1800()
      await carga.pedidas(1)
      ratonEncima()
      await carga.responder(0)
      expect(orden()).toEqual(ANTES)
      act(() => void queryClient.invalidateQueries({ queryKey: CLAVE_CARGA_TECNICOS }))
      await carga.pedidas(2)
      await carga.responder(1, SIGUIENTE)
      expect(orden()).toEqual(DESPUES)
      await esperarQueCongela(queryClient, carga, 2)
    })

    it('una carga pedida antes de guardar se descarta: ni se pinta ni acaba la espera', async () => {
      const { queryClient, carga } = await preparar()
      act(() => void queryClient.invalidateQueries({ queryKey: CLAVE_CARGA_TECNICOS }))
      await carga.pedidas(1)
      await guardar1800()
      await carga.pedidas(2)
      ratonEncima()
      await carga.responder(0, { pedidos: [], total: [] })
      expect(orden()).toEqual(ANTES)
      await carga.responder(1, SIGUIENTE)
      expect(orden()).toEqual(DESPUES)
    })

    it('una carga que llega entre pulsar «Guardar» y su respuesta no acaba la espera', async () => {
      const { queryClient, carga } = await preparar()
      let contestar!: () => void
      const espera = new Promise<void>((ok) => { contestar = ok })
      server.use(http.put('*/api/tecnicos/1/salidas', async () => { await espera; return HttpResponse.json(VISTA) }))
      await userEvent.click(await screen.findByRole('combobox', { name: 'Sale a las' }))
      await userEvent.click(within(screen.getByRole('listbox', { name: 'Sale a las' })).getByRole('button', { name: /^18:00/ }))
      await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
      act(() => void queryClient.invalidateQueries({ queryKey: CLAVE_CARGA_TECNICOS }))
      await carga.pedidas(1)
      await carga.responder(0, RESPUESTA)
      contestar()
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      await carga.pedidas(2)
      ratonEncima()
      await carga.responder(1, SIGUIENTE)
      expect(orden()).toEqual(DESPUES)
    })

    it('dos ✕ seguidas, sin cerrar la ventana: se pinta la carga de la segunda', async () => {
      const { queryClient, ventana, carga } = await preparar([HOY, MANANA])
      await userEvent.click(await within(ventana).findByRole('button', { name: 'Quitar el 28/12' }))
      await carga.pedidas(1)
      await waitFor(() => expect(within(ventana).queryByRole('button', { name: 'Quitar el 28/12' })).toBeNull())
      await userEvent.click(within(ventana).getByRole('button', { name: 'Quitar el 29/12' }))
      await carga.pedidas(2)
      ratonEncima()
      await carga.responder(0, { pedidos: [], total: [] })
      expect(orden()).toEqual(ANTES)
      await carga.responder(1, SIGUIENTE)
      expect(orden()).toEqual(DESPUES)
      expect(ventana).toBeInTheDocument()
      await esperarQueCongela(queryClient, carga, 2)
    })
  })
})
