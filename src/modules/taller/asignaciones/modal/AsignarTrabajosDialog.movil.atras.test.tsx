import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { server } from '@/test/server'
import { simularMovil } from '@/test/movil'
import { renderConRouter, SESION_SUPER } from '@/test/render'
import { AsignarTrabajosDialog } from './AsignarTrabajosDialog'
import { filaCarga, tecnico } from '../../test/fabrica'

// Bloqueo controlable: `reset()` NO lo cambia, como en el navegador, donde react-router aplica el reset en una transición que
// aún no se ha confirmado. Así se prueba la ventana entre `reset()` y la llegada del bloqueo «unblocked», que con el router de
// verdad en jsdom no se ve (va en un fichero aparte para que el mock no toque las demás pruebas del modal).
const guardia = vi.hoisted(() => {
  let b: unknown = { state: 'unblocked' }
  const subs = new Set<() => void>()
  return { get: () => b, set: (n: unknown) => { b = n; subs.forEach((f) => f()) }, sub: (f: () => void) => { subs.add(f); return () => { subs.delete(f) } } }
})
vi.mock('@/shared/ui/GuardiaAtras', async () => {
  const { useEffect, useSyncExternalStore } = await import('react')
  return {
    // El mismo contrato que la de verdad: onBloqueo(bloqueo) en un efecto con [bloqueo, onBloqueo] y onBloqueo(null) al limpiar.
    GuardiaAtras: ({ onBloqueo }: { onBloqueo: (b: unknown) => void }) => {
      const b = useSyncExternalStore(guardia.sub, guardia.get)
      useEffect(() => { onBloqueo(b); return () => onBloqueo(null) }, [b, onBloqueo])
      return null
    },
  }
})

beforeEach(() => {
  simularMovil()
  guardia.set({ state: 'unblocked' })
  server.use(
    http.get('*/api/tecnicos/activos', () => HttpResponse.json([tecnico({ idTec: 3, nombre: 'Técnico A' }), tecnico({ idTec: 4, nombre: 'Técnico G', esGlass: true })])),
    http.get('*/api/reparaciones/carga-tecnicos', () => HttpResponse.json({ pedidos: [filaCarga({ idTec: 3 })], total: [] })),
    http.get('*/api/clientes', () => HttpResponse.json([])),
    http.get('*/api/telefonos/:imei/modelo', () => HttpResponse.json({ value: '14' })),
    http.get('*/api/telefonos/:imei/cliente', () => HttpResponse.json({ value: '' })),
    http.post('*/api/glass/prediccion', () => HttpResponse.json({ idTec: 4, nombre: 'Técnico G' })),
    http.post('*/api/asignaciones/lote', () => HttpResponse.json({ creadas: [], conflictos: [] })),
  )
})

afterEach(() => { vi.unstubAllGlobals() })

const abrir = () => renderConRouter([{ path: '/', element: <AsignarTrabajosDialog tabla={[]} onCerrar={vi.fn()} onInteraccion={vi.fn()} /> }], { sesion: SESION_SUPER })
const escribir = async (imei: string) => userEvent.type(screen.getByPlaceholderText('Escanea o escribe el IMEI (15 dígitos)...'), imei)
const bloquear = (reset = vi.fn()) => act(async () => { guardia.set({ state: 'blocked', reset, proceed: vi.fn(), location: {} }) })

describe('Atrás en «Asignar trabajos» del móvil con el reset del bloqueo aún pendiente', () => {
  it('en un detalle: vuelve a la lista y NO monta «Descartar»', async () => {
    abrir()
    await escribir('111111111111111')
    await screen.findByTestId('imei-en-curso')
    const reset = vi.fn()
    await bloquear(reset)
    await waitFor(() => expect(screen.queryByTestId('imei-en-curso')).toBeNull())
    expect(reset).toHaveBeenCalledTimes(1)
    expect(screen.queryByText(/Se descartarán/)).toBeNull()
  })

  it('control: en la lista, Atrás bloqueado sí monta «Descartar»', async () => {
    abrir()
    await escribir('111111111111111')
    await screen.findByTestId('imei-en-curso')
    await userEvent.click(screen.getByRole('button', { name: '← Lista' }))
    await bloquear()
    expect(await screen.findByText('Se descartarán los 1 IMEIs escaneados.')).toBeInTheDocument()
  })
})
