import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent, { PointerEventsCheckLevel } from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { Outlet } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MiProgreso } from '@/shared/api/client'
import type { Sesion } from '@/shared/session/storage'
import { AvisoBreveHost } from '@/shared/ui/AvisoBreve'
import { avisar } from '@/shared/ui/avisos'
import { simularMovil } from '@/test/movil'
import { renderConRouter, SESION_ADMIN, SESION_SUPER, SESION_TEC } from '@/test/render'
import { server } from '@/test/server'
import { ProgresoCabecera } from '../progreso/ProgresoCabecera'
import { progreso } from '../progreso/test/fabrica'
import { detalleEdicion } from '../test/fabrica'
import { FormularioReparacion } from './FormularioReparacion'
import { conRegistro } from './test/handlers'
import { borradorEnReposo } from './useBorrador'

// El progreso del técnico en la cabecera del formulario (spec 2026-12-29-progreso-tecnicos §6.1), con la cabecera de la web detrás.

beforeEach(() => { simularMovil(false) })
afterEach(async () => {
  cleanup()
  await borradorEnReposo()
  vi.unstubAllGlobals()
})

type Opciones = { modelo?: string; modo?: 'nuevo' | 'editar'; sesion?: Sesion; respuesta?: MiProgreso | number }

async function abrir({ modelo = '13', modo = 'nuevo', sesion = SESION_TEC, respuesta = progreso({ pct: 92 }) }: Opciones = {}) {
  let actual = respuesta
  let peticiones = 0
  const { handlers, llamadas } = conRegistro({ modeloTelefono: modelo, detalle: detalleEdicion() })
  server.use(...handlers, http.get('*/api/mi-progreso', () => {
    peticiones++
    return typeof actual === 'number' ? new HttpResponse(null, { status: actual }) : HttpResponse.json(actual)
  }))
  const rutas = [{
    path: '/',
    element: <><header><ProgresoCabecera /></header><Outlet /><AvisoBreveHost /></>,
    children: [{ index: true, element: <p>Lista</p> }, {
      path: 'form',
      element: modo === 'editar'
        ? <FormularioReparacion modo="editar" idRep="R20260916_5" onCerrar={() => void router.navigate('/', { replace: true })} />
        : <FormularioReparacion modo="nuevo" idAsignacion="A20260916_1" onCerrar={() => void router.navigate('/', { replace: true })} />,
    }],
  }]
  const { router } = renderConRouter(rutas, { sesion, ruta: '/form' })
  const formulario = await screen.findByRole('dialog')
  return { formulario, router, llamadas, peticiones: () => peticiones, poner: (p: MiProgreso) => { actual = p } }
}

const nombre = /^Tu progreso de hoy/
const boton = (formulario: HTMLElement) => within(formulario).findByRole('button', { name: nombre })

async function guardarBateria() {
  await userEvent.click(screen.getByRole('button', { name: 'Nueva Batería' }))
  await userEvent.click(screen.getByTestId('boton-derecho-bat'))
  await userEvent.click(screen.getByTestId('boton-derecho-bat'))
}

for (const movil of [false, true]) {
  describe(`el progreso en el formulario, ${movil ? 'móvil' : 'escritorio'}`, () => {
    beforeEach(() => { simularMovil(movil) })

    it('va en la barra de arriba, antes de lo que ya había; el foco inicial y el orden del tabulador, los de siempre', async () => {
      const { formulario } = await abrir({ modelo: '' })
      const progresoBtn = await boton(formulario)
      const combo = within(formulario).getByRole('combobox', { name: 'Filtrar por modelo' })
      const cerrar = within(formulario).getByRole('button', { name: 'Cerrar formulario' })
      const [primero, segundo] = movil ? [cerrar, combo] : [combo, cerrar]
      expect(progresoBtn.compareDocumentPosition(primero) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      await waitFor(() => expect(primero).toHaveFocus())
      await userEvent.tab()
      expect(segundo).toHaveFocus()
    })

    it('con el modelo fijado por el teléfono, el foco inicial va a la ✕, como siempre', async () => {
      const { formulario } = await abrir()
      await boton(formulario)
      await waitFor(() => expect(within(formulario).getByRole('button', { name: 'Cerrar formulario' })).toHaveFocus())
    })

    it('el detalle: Escape y su ✕ lo cierran solo a él, y el foco vuelve al botón', async () => {
      const { formulario, router } = await abrir()
      const abridor = await boton(formulario)
      for (const cerrar of [() => userEvent.keyboard('{Escape}'), () => userEvent.click(screen.getByRole('button', { name: 'Cerrar' }))]) {
        await userEvent.click(abridor)
        expect(await screen.findByRole('dialog', { name: 'Tu progreso de hoy' })).toBeInTheDocument()
        await cerrar()
        await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Tu progreso de hoy' })).not.toBeInTheDocument())
        expect(router.state.location.pathname).toBe('/form')
        expect(formulario).toBeInTheDocument()
        await waitFor(() => expect(abridor).toHaveFocus())
      }
    })

    it('«✓ Guardar fila» vuelve a pedir el progreso, sube y celebra una vez, con el aviso a la vista del lector de pantalla', async () => {
      const { formulario, poner, peticiones } = await abrir()
      await boton(formulario)
      if (movil) await userEvent.click(screen.getByTestId('alternar-bat'))
      const antes = peticiones()
      poner(progreso({ pct: 101, racha: 5 }))
      await guardarBateria()
      expect(await within(formulario).findByRole('button', { name: /^Tu progreso de hoy\. 101 %/ })).toBeInTheDocument()
      expect(peticiones()).toBe(antes + 1)
      await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Día completo. Bien hecho.'))
    })
  })
}

describe('el progreso en el formulario: al terminar y cuando no sale', () => {
  it('«Terminar asignación» cierra, y la cifra nueva y la celebración salen en la cabecera', async () => {
    const { formulario, poner, llamadas } = await abrir()
    await boton(formulario)
    await userEvent.click(screen.getByRole('button', { name: 'Nueva Batería' }))
    poner(progreso({ pct: 101, racha: 5 }))
    const zona = within(screen.getByTestId('zona-guardar'))
    await userEvent.click(zona.getByRole('button'))
    await userEvent.click(zona.getByRole('button'))
    expect(await screen.findByText('Lista')).toBeInTheDocument()
    expect(await within(screen.getByRole('banner')).findByRole('button', { name: /^Tu progreso de hoy\. 101 %/ })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Día completo. Bien hecho.'))
    expect(llamadas.filter((l) => l.ruta.endsWith('/completa'))).toHaveLength(1)
  })

  it('en el móvil, con el detalle abierto, tocar el aviso quita solo el aviso', async () => {
    simularMovil(true)
    const { formulario } = await abrir()
    await userEvent.click(await boton(formulario))
    const hoja = await screen.findByRole('dialog', { name: 'Tu progreso de hoy' })
    act(() => avisar({ texto: 'Día completo. Bien hecho.', tipo: 'ok' }))
    // Sin la hoja de estilos no llega el `pointer-events: auto` que el aviso tiene con el formulario abierto.
    await userEvent.setup({ pointerEventsCheck: PointerEventsCheckLevel.Never }).click(screen.getByTestId('aviso-breve'))
    expect(screen.queryByTestId('aviso-breve')).not.toBeInTheDocument()
    await new Promise((r) => { setTimeout(r, 30) })
    expect(hoja).toBeInTheDocument()
    expect(formulario).toBeInTheDocument()
  })

  it('si el progreso falla al guardar, el guardado sigue bien y no sale nada', async () => {
    const { formulario, poner } = await abrir()
    await boton(formulario)
    poner(503 as unknown as MiProgreso)
    await guardarBateria()
    expect(await within(formulario).findByText(/✓ Guardada/)).toBeInTheDocument()
    await waitFor(() => expect(within(formulario).getByRole('button', { name: /^Tu progreso de hoy\. 92 %/ })).toBeInTheDocument())
    expect(screen.queryByText(/Sin conexión/)).not.toBeInTheDocument()
    expect(screen.queryByTestId('aviso-breve')).not.toBeInTheDocument()
  })

  it.each<[string, Opciones]>([
    ['404', { respuesta: 404 }],
    ['503', { respuesta: 503 }],
    ['no visible', { respuesta: progreso({ visible: false }) }],
    ['sin ficha de técnico', { sesion: SESION_ADMIN }],
    ['modo «editar»', { modo: 'editar', sesion: SESION_SUPER }],
  ])('sin progreso (%s), la cabecera del formulario tiene lo de siempre', async (_, opciones) => {
    const { formulario } = await abrir(opciones)
    const combo = await within(formulario).findByRole('combobox', { name: 'Filtrar por modelo' })
    await new Promise((r) => { setTimeout(r, 30) })
    expect(within(formulario).queryByRole('button', { name: nombre })).not.toBeInTheDocument()
    // IMEI, hueco, rótulo, desplegable y ✕: nada más, ni un contenedor vacío que añada separación.
    expect(combo.parentElement!.children).toHaveLength(5)
  })
})
