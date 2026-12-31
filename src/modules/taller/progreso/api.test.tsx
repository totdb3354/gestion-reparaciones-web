import { act, screen, waitFor } from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import type { MiProgreso } from '@/shared/api/client'
import { CLAVE_CARGA_TECNICOS } from '@/shared/api/cargaTecnicos'
import { estaConectado } from '@/shared/api/conexion'
import { INTERVALO_CARGA_MS } from '@/shared/api/refresco'
import type { Sesion } from '@/shared/session/storage'
import { renderConProviders, SESION_ADMIN, SESION_RENDIMIENTO, SESION_SUPER, SESION_TEC } from '@/test/render'
import { server } from '@/test/server'
import { CLAVE_MI_PROGRESO, useMiProgreso } from './api'
import { progreso } from './test/fabrica'

function Sonda() {
  const { progreso: p } = useMiProgreso()
  return <p>{p ? `pct ${p.pct}` : 'nada'}</p>
}
const abrir = (sesion: Sesion) => renderConProviders(<Sonda />, { sesion })

/** Cuenta las peticiones y contesta lo que haya en `respuesta` en ese momento. */
function servir(inicial: MiProgreso | { status: number }) {
  const s = { n: 0, respuesta: inicial }
  server.use(http.get('*/api/mi-progreso', () => {
    s.n++
    return 'status' in s.respuesta
      ? HttpResponse.json({ message: 'Fallo de prueba' }, { status: s.respuesta.status })
      : HttpResponse.json(s.respuesta)
  }))
  return s
}

describe('useMiProgreso (spec 2026-12-29 §6.5)', () => {
  it.each([['técnico', SESION_TEC], ['técnico que además es de logística', SESION_SUPER]])('%s: lo pide y lo entrega', async (_n, sesion) => {
    servir(progreso({ pct: 92 }))
    abrir(sesion)
    expect(await screen.findByText('pct 92')).toBeInTheDocument()
  })

  it.each([
    ['admin', SESION_ADMIN],
    ['solo Rendimiento', SESION_RENDIMIENTO],
    ['TECNICO sin ficha', { ...SESION_TEC, idTec: null }],
  ])('%s: ni lo pide', async (_n, sesion) => {
    const s = servir(progreso())
    abrir(sesion)
    await new Promise((r) => setTimeout(r, 50))
    expect(s.n).toBe(0)
    expect(screen.getByText('nada')).toBeInTheDocument()
  })

  it('oculto (Apoyo): nada', async () => {
    const s = servir(progreso({ visible: false, mide: false, pct: null }))
    const { queryClient } = abrir(SESION_TEC)
    await waitFor(() => expect(queryClient.getQueryData(CLAVE_MI_PROGRESO)).toBeDefined())
    expect(s.n).toBe(1)
    expect(screen.getByText('nada')).toBeInTheDocument()
  })

  it.each([404, 503])('si la primera carga da %i: nada, sin diálogo y sin banner', async (status) => {
    servir({ status })
    const { queryClient } = abrir(SESION_TEC)
    await waitFor(() => expect(queryClient.getQueryState(CLAVE_MI_PROGRESO)?.status).toBe('error'))
    expect(screen.getByText('nada')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(estaConectado()).toBe(true)
  })

  it('se vuelve a pedir con la regla del panel (tras cualquier escritura) y, si entonces falla, se queda lo último', async () => {
    const s = servir(progreso({ pct: 64 }))
    const { queryClient } = abrir(SESION_TEC)
    await screen.findByText('pct 64')
    s.respuesta = progreso({ pct: 71 })
    await act(() => queryClient.invalidateQueries({ queryKey: CLAVE_CARGA_TECNICOS }))
    expect(await screen.findByText('pct 71')).toBeInTheDocument()
    s.respuesta = { status: 503 }
    await act(() => queryClient.invalidateQueries({ queryKey: CLAVE_CARGA_TECNICOS }))
    await waitFor(() => expect(queryClient.getQueryState(CLAVE_MI_PROGRESO)?.status).toBe('error'))
    expect(screen.getByText('pct 71')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(estaConectado()).toBe(true)
  })

  it('de respaldo, cada 30 s; y no enciende la capa de carga', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const s = servir(progreso())
      const { queryClient } = abrir(SESION_TEC)
      await waitFor(() => expect(s.n).toBe(1))
      expect(queryClient.getQueryCache().find({ queryKey: CLAVE_MI_PROGRESO })?.meta).toEqual({ silenciarError: true, sinCapa: true })
      await screen.findByText('pct 64')
      await act(async () => { await vi.advanceTimersByTimeAsync(INTERVALO_CARGA_MS) })
      await waitFor(() => expect(s.n).toBe(2))
    } finally {
      vi.useRealTimers()
    }
  })
})
