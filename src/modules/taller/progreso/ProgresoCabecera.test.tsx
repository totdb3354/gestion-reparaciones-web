import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MiProgreso } from '@/shared/api/client'
import { onAviso } from '@/shared/ui/avisos'
import { simularMovil } from '@/test/movil'
import { renderConProviders, SESION_TEC } from '@/test/render'
import { server } from '@/test/server'
import { CLAVE_MI_PROGRESO } from './api'
import { ProgresoCabecera, ProgresoFormulario } from './ProgresoCabecera'
import { apuntarCelebrado, leerCelebrado } from './recuerdo'
import { progreso } from './test/fabrica'

vi.mock('./fuego/BarraFuego', () => ({
  BarraFuego: (p: { pct: number; terminado: boolean; tamano: string; desdeCero?: boolean; celebrar?: boolean; etiqueta: string; className?: string }) => (
    <div role="progressbar" className={p.className} aria-valuetext={p.etiqueta} data-pct={p.pct} data-terminado={p.terminado} data-tamano={p.tamano} data-desde-cero={p.desdeCero} data-celebrar={p.celebrar === true} />
  ),
}))

let avisos: string[] = []
let baja = () => {}
beforeEach(() => {
  // «Reducir movimiento»: el número sale directo. Sin `addEventListener`, `useEsMovil` no podría suscribirse.
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} }))
  avisos = []
  baja = onAviso((a) => { avisos.push(a.texto) })
})
afterEach(() => {
  baja()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** Deja que TanStack avise a la vista del dato ya guardado en la caché, y que corran los efectos. */
const asentar = () => act(() => new Promise<void>((r) => { setTimeout(r, 5) }))

async function abrir(inicial: MiProgreso) {
  let actual = inicial
  server.use(http.get('*/api/mi-progreso', () => HttpResponse.json(actual)))
  const vista = renderConProviders(<ProgresoCabecera />, { sesion: SESION_TEC })
  await waitFor(() => expect(vista.queryClient.getQueryData(CLAVE_MI_PROGRESO)).toBeDefined())
  await asentar()
  return {
    ...vista,
    /** Llega otro dato, como tras guardar un trabajo. */
    async llega(p: MiProgreso) {
      actual = p
      await act(() => vista.queryClient.invalidateQueries({ queryKey: CLAVE_MI_PROGRESO }))
      await waitFor(() => expect(vista.queryClient.getQueryData(CLAVE_MI_PROGRESO)).toEqual(p))
      await asentar()
    },
  }
}
const barra = () => screen.getByRole('progressbar')
const boton = () => screen.getByRole('button', { name: /^Tu progreso de hoy/ })

describe('ProgresoCabecera (spec 2026-12-29 §6.1)', () => {
  it('un botón con el porcentaje, la barra y la racha', async () => {
    await abrir(progreso({ pct: 92 }))
    expect(boton()).toHaveAccessibleName('Tu progreso de hoy. 92 % de tu objetivo de hoy. Racha de 4 días')
    expect(screen.getByTestId('progreso-pct')).toHaveTextContent('92 %')
    expect(barra()).toHaveAttribute('data-pct', '92')
    expect(barra()).toHaveAttribute('data-tamano', 'cabecera')
    expect(screen.getByTestId('racha-cabecera')).toHaveTextContent('4')
    expect(avisos).toEqual([])
  })
  it('sin objetivo: la barra, sin racha', async () => {
    await abrir(progreso({ pct: 64, conObjetivo: false, racha: 0, mejor: 0 }))
    expect(boton()).toHaveAccessibleName('Tu progreso de hoy. 64 %')
    expect(barra()).toBeInTheDocument()
    expect(screen.queryByTestId('racha-cabecera')).not.toBeInTheDocument()
  })
  it('si hoy no se mide, solo la racha; y si tampoco tiene objetivo, nada', async () => {
    const { unmount } = await abrir(progreso({ mide: false, pct: null }))
    expect(boton()).toHaveAccessibleName('Tu progreso de hoy. Racha de 4 días')
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    unmount()
    await abrir(progreso({ mide: false, pct: null, conObjetivo: false, racha: 0, mejor: 0 }))
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
  it('404 (servidor anterior): nada', async () => {
    const { queryClient } = renderConProviders(<ProgresoCabecera />, { sesion: SESION_TEC })
    await waitFor(() => expect(queryClient.getQueryState(CLAVE_MI_PROGRESO)?.status).toBe('error'))
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('el detalle', () => {
  it('escritorio: panel con su título; al cerrar, el foco vuelve al botón', async () => {
    await abrir(progreso({ pct: 64 }))
    await userEvent.click(boton())
    const panel = await screen.findByRole('dialog', { name: 'Tu progreso de hoy' })
    expect(within(panel).getByText('Buen ritmo.')).toBeInTheDocument()
    await userEvent.click(within(panel).getByRole('button', { name: 'Cerrar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(boton()).toHaveFocus()
  })
  it('móvil: hoja desde abajo; al cerrar, el foco vuelve al botón', async () => {
    simularMovil()
    await abrir(progreso({ pct: 64 }))
    await userEvent.click(boton())
    const hoja = await screen.findByRole('dialog', { name: 'Tu progreso de hoy' })
    expect(hoja).toHaveClass('bottom-0', 'rounded-t-2xl')
    expect(document.querySelector('[data-slot="dialog-overlay"]')).toBeInTheDocument()
    await userEvent.click(within(hoja).getByRole('button', { name: 'Cerrar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(boton()).toHaveFocus()
  })
  it('el mensaje cambia al guardar, no en cada refresco; y no sale cuánto suma', async () => {
    const { llega } = await abrir(progreso({ pct: 55 }))
    await userEvent.click(boton())
    const mensaje = () => screen.getByTestId('progreso-mensaje')
    expect(mensaje()).toHaveTextContent('Buen ritmo.')
    await llega(progreso({ pct: 55, mejor: 15 }))
    expect(mensaje()).toHaveTextContent('Buen ritmo.')
    await llega(progreso({ pct: 62 }))
    expect(mensaje()).toHaveTextContent('Más de la mitad, hecha.')
    await llega(progreso({ pct: 58 }))
    expect(mensaje()).toHaveTextContent('Más de la mitad, hecha.')
    expect(document.body.textContent).not.toMatch(/\+\s*\d|(^|\D)7\s*%/)
    expect(avisos).toEqual([])
  })
})

describe('la celebración (spec §6.4): una vez por nivel y día', () => {
  it('al llegar al 100 %, al cambiar de color, y ni en los refrescos ni al recuperarlo', async () => {
    const { llega } = await abrir(progreso({ pct: 92 }))
    expect(barra()).toHaveAttribute('data-celebrar', 'false')
    await llega(progreso({ pct: 101, racha: 5 }))
    expect(barra()).toHaveAttribute('data-celebrar', 'true')
    expect(avisos).toEqual(['Día completo. Bien hecho.'])
    await llega(progreso({ pct: 104, racha: 5 }))
    expect(barra()).toHaveAttribute('data-celebrar', 'false')
    await llega(progreso({ pct: 97 }))
    await llega(progreso({ pct: 103, racha: 5 }))
    expect(barra()).toHaveAttribute('data-celebrar', 'false')
    expect(avisos).toHaveLength(1)
    await llega(progreso({ pct: 121, racha: 5 }))
    expect(barra()).toHaveAttribute('data-celebrar', 'true')
    expect(avisos).toHaveLength(2)
    expect(avisos.join(' ')).not.toMatch(/\d/)
  })
  it('al recargar con el 110 % ya celebrado no se repite; otro usuario sí celebra lo suyo', async () => {
    const primera = await abrir(progreso({ pct: 112, racha: 5 }))
    expect(avisos).toHaveLength(1)
    primera.unmount()
    const segunda = await abrir(progreso({ pct: 112, racha: 5 }))
    expect(barra()).toHaveAttribute('data-celebrar', 'false')
    expect(avisos).toHaveLength(1)
    segunda.unmount()
    server.use(http.get('*/api/mi-progreso', () => HttpResponse.json(progreso({ pct: 112 }))))
    renderConProviders(<ProgresoCabecera />, { sesion: { ...SESION_TEC, idUsu: 88 } })
    await waitFor(() => expect(avisos).toHaveLength(2))
  })
  it('con récord, en el mismo aviso', async () => {
    const { llega } = await abrir(progreso({ pct: 92, racha: 12 }))
    await llega(progreso({ pct: 100, racha: 13, mejor: 13, esRecord: true }))
    expect(avisos).toEqual(['Día completo. Bien hecho. Nueva mejor racha: 13\u00a0días.'])
  })
  it('al terminar todo sin llegar al 100 %, una vez; y el 100 % de después también se celebra', async () => {
    const { llega } = await abrir(progreso({ pct: 82 }))
    await llega(progreso({ pct: 82, terminado: true }))
    expect(barra()).toHaveAttribute('data-terminado', 'true')
    expect(avisos).toEqual(['Todo lo de hoy, terminado.'])
    await llega(progreso({ pct: 82 }))
    await llega(progreso({ pct: 86, terminado: true }))
    expect(avisos).toHaveLength(1)
    await llega(progreso({ pct: 100, racha: 5 }))
    expect(avisos).toHaveLength(2)
  })
  it('la chispa no se celebra, y si baja no se avisa', async () => {
    const { llega } = await abrir(progreso({ pct: 84 }))
    await llega(progreso({ pct: 95 }))
    await llega(progreso({ pct: 62 }))
    expect(barra()).toHaveAttribute('data-pct', '62')
    expect(avisos).toEqual([])
  })
})

describe('con dos pestañas (spec §10, caso 6): la que no se ve no gasta la celebración', () => {
  const FECHA = progreso().fecha
  const pestana = () => {
    const oculta = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    return { volver: () => { oculta.mockReturnValue(false); act(() => { document.dispatchEvent(new Event('visibilitychange')) }) } }
  }

  it('oculta ni apunta ni avisa; al volver, avisa', async () => {
    const { volver } = pestana()
    const { llega } = await abrir(progreso({ pct: 92 }))
    await llega(progreso({ pct: 101, racha: 5 }))
    expect(leerCelebrado(SESION_TEC.idUsu, FECHA)).toBe(0)
    expect(avisos).toEqual([])
    volver()
    expect(avisos).toEqual(['Día completo. Bien hecho.'])
    expect(leerCelebrado(SESION_TEC.idUsu, FECHA)).toBe(2)
  })
  it('al volver, si otra pestaña ya lo celebró, calla', async () => {
    const { volver } = pestana()
    const { llega } = await abrir(progreso({ pct: 92 }))
    await llega(progreso({ pct: 101, racha: 5 }))
    apuntarCelebrado(SESION_TEC.idUsu, FECHA, 2)
    volver()
    expect(avisos).toEqual([])
  })
})

describe('con el formulario de reparación abierto (spec §6.1): una sola barra y una sola celebración', () => {
  type Formulario = 'cerrado' | 'abierto' | 'terminando'
  /** La cabecera y, debajo, el sitio que le deja el formulario. */
  async function abrirCon(inicial: MiProgreso, al: Formulario = 'cerrado') {
    let actual = inicial
    let poner: (f: Formulario) => void = () => {}
    function Pantalla() {
      const [formulario, setFormulario] = useState(al)
      poner = setFormulario
      return (
        <>
          <header><ProgresoCabecera /></header>
          <main>{formulario !== 'cerrado' && <ProgresoFormulario terminando={formulario === 'terminando'} />}</main>
        </>
      )
    }
    server.use(http.get('*/api/mi-progreso', () => HttpResponse.json(actual)))
    const { queryClient } = renderConProviders(<Pantalla />, { sesion: SESION_TEC })
    await waitFor(() => expect(queryClient.getQueryData(CLAVE_MI_PROGRESO)).toBeDefined())
    await asentar()
    return {
      formulario: (f: Formulario) => act(() => poner(f)),
      async llega(p: MiProgreso) {
        actual = p
        await act(() => queryClient.invalidateQueries({ queryKey: CLAVE_MI_PROGRESO }))
        await asentar()
      },
    }
  }
  const enCabecera = () => within(screen.getByRole('banner'))
  const enFormulario = () => within(screen.getByRole('main'))

  it('al abrirlo, la barra pasa al formulario; la de la cabecera guarda el sitio sin verse ni moverse; al cerrarlo, vuelve', async () => {
    const { formulario } = await abrirCon(progreso({ pct: 104 }))
    expect(enCabecera().getByRole('progressbar')).toHaveAttribute('data-desde-cero', 'true') // la primera vez, desde cero
    formulario('abierto')
    expect(enFormulario().getByRole('button', { name: /^Tu progreso de hoy\. 104 %/ })).toBeInTheDocument()
    expect(barra()).toBe(enFormulario().getByRole('progressbar'))
    const hueco = screen.getByRole('banner').querySelector('.progreso-cabecera')!
    expect(hueco).toHaveClass('invisible')
    expect(hueco.querySelector('button, [role="progressbar"], .fuego-viva')).toBeNull()
    formulario('cerrado')
    expect(barra()).toBe(enCabecera().getByRole('progressbar'))
    expect(screen.getByRole('banner').querySelector('.progreso-cabecera')).not.toHaveClass('invisible')
  })
  it('ni al abrirlo ni al cerrarlo se cuenta desde cero: sale en su sitio, con el aspecto de la cabecera', async () => {
    const { formulario } = await abrirCon(progreso({ pct: 64 }))
    for (const f of ['abierto', 'cerrado'] as const) {
      formulario(f)
      expect(barra()).toHaveAttribute('data-desde-cero', 'false')
      expect(barra()).toHaveAttribute('data-tamano', 'cabecera')
    }
  })
  it('entrando por la dirección del formulario, la barra sale solo en él y se llena desde cero', async () => {
    await abrirCon(progreso({ pct: 64 }), 'abierto')
    expect(barra()).toBe(enFormulario().getByRole('progressbar'))
    expect(barra()).toHaveAttribute('data-desde-cero', 'true')
  })
  it('guardar una fila sube la del formulario y celebra una vez; al cerrar no se repite', async () => {
    const { formulario, llega } = await abrirCon(progreso({ pct: 92 }))
    formulario('abierto')
    await llega(progreso({ pct: 101, racha: 5 }))
    expect(barra()).toHaveAttribute('data-pct', '101')
    expect(barra()).toHaveAttribute('data-celebrar', 'true')
    expect(avisos).toHaveLength(1)
    formulario('cerrado')
    await asentar()
    expect(barra()).toHaveAttribute('data-pct', '101')
    expect(avisos).toHaveLength(1)
  })
  it('al terminar, lo nuevo espera al cierre: sube y celebra en la cabecera', async () => {
    const { formulario, llega } = await abrirCon(progreso({ pct: 92 }))
    formulario('abierto')
    formulario('terminando')
    await llega(progreso({ pct: 101, racha: 5 }))
    expect(barra()).toHaveAttribute('data-pct', '92')
    expect(avisos).toEqual([])
    formulario('cerrado')
    expect(barra()).toBe(enCabecera().getByRole('progressbar'))
    expect(barra()).toHaveAttribute('data-pct', '101')
    expect(barra()).toHaveAttribute('data-celebrar', 'true')
    expect(avisos).toHaveLength(1)
  })
  it('si terminar falla, el formulario enseña lo que llegó entretanto', async () => {
    const { formulario, llega } = await abrirCon(progreso({ pct: 62 }))
    formulario('terminando')
    await llega(progreso({ pct: 70 }))
    formulario('abierto')
    expect(enFormulario().getByRole('progressbar')).toHaveAttribute('data-pct', '70')
  })
  it('el detalle abierto en el formulario no pasa a la cabecera al cerrarlo', async () => {
    const { formulario } = await abrirCon(progreso({ pct: 64 }), 'abierto')
    await userEvent.click(boton())
    expect(await screen.findByRole('dialog', { name: 'Tu progreso de hoy' })).toBeInTheDocument()
    formulario('cerrado')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
  it('sin nada que enseñar, el formulario no pinta nada', async () => {
    await abrirCon(progreso({ visible: false }), 'abierto')
    expect(screen.getByRole('main')).toBeEmptyDOMElement()
  })
})

describe('cambio de día', () => {
  it('se empieza de cero: la barra se monta de nuevo; con otro dato del mismo día, es la misma', async () => {
    const { llega } = await abrir(progreso({ pct: 112, racha: 5 }))
    const deAyer = barra()
    await llega(progreso({ pct: 114, racha: 5 }))
    expect(barra()).toBe(deAyer)
    await llega(progreso({ fecha: '2026-12-30', pct: 0, racha: 5 }))
    expect(barra()).not.toBe(deAyer)
    expect(barra()).toHaveAttribute('data-pct', '0')
    await llega(progreso({ fecha: '2026-12-30', pct: 110, racha: 6 }))
    expect(avisos).toHaveLength(2)
  })
})
