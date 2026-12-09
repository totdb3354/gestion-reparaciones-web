import { HttpResponse, http } from 'msw'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { server } from '@/test/server'
import { SESION_ADMIN, SESION_SUPER, SESION_TEC } from '@/test/render'
import { crearQueryClient } from '@/shared/api/queryClient'
import { guardarSesion, type Sesion } from '@/shared/session/storage'
import { SessionProvider } from '@/shared/session/SessionProvider'
import { useContadorIncidencias, useFichaIncidencia, useImeisConIncidencia, useIncidencias } from './api'
import { CONTADOR_CON_AVISOS, IMEIS_ABIERTOS, LISTA, RESUMENES, fichaDe } from './test/datos'

function envoltura(sesion: Sesion) {
  guardarSesion(sesion)
  const qc = crearQueryClient({ retry: false })
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>
      <SessionProvider>{children}</SessionProvider>
    </QueryClientProvider>
  )
}

function contar(ruta: string) {
  const n = { v: 0 }
  server.use(http.get(ruta, () => { n.v++; return HttpResponse.json(ruta.endsWith('contador') ? { avisos: 3 } : IMEIS_ABIERTOS) }))
  return n
}

describe('consultas de Incidencias', () => {
  it('useImeisConIncidencia devuelve un Map por IMEI', async () => {
    server.use(http.get('*/api/incidencias/imeis-abiertos', () => HttpResponse.json(IMEIS_ABIERTOS)))
    const { result } = renderHook(() => useImeisConIncidencia(), { wrapper: envoltura(SESION_SUPER) })
    await waitFor(() => expect(result.current.size).toBe(IMEIS_ABIERTOS.length))
    expect(result.current.get('350000000012345')?.numero).toBe('R2051')
  })

  it('useImeisConIncidencia con un TÉCNICO no hace la petición', async () => {
    const n = contar('*/api/incidencias/imeis-abiertos')
    const { result } = renderHook(() => useImeisConIncidencia(), { wrapper: envoltura(SESION_TEC) })
    await new Promise((r) => setTimeout(r, 100))
    expect(n.v).toBe(0)
    expect(result.current.size).toBe(0)
  })

  it('useImeisConIncidencia pregunta también al ADMIN (roles efectivos con LOGISTICA)', async () => {
    const n = contar('*/api/incidencias/imeis-abiertos')
    renderHook(() => useImeisConIncidencia(), { wrapper: envoltura(SESION_ADMIN) })
    await waitFor(() => expect(n.v).toBe(1))
  })

  it('useContadorIncidencias(false) no pide nada; con true, sí', async () => {
    const n = contar('*/api/incidencias/contador')
    renderHook(() => useContadorIncidencias(false), { wrapper: envoltura(SESION_SUPER) })
    await new Promise((r) => setTimeout(r, 100))
    expect(n.v).toBe(0)
    const { result } = renderHook(() => useContadorIncidencias(true), { wrapper: envoltura(SESION_SUPER) })
    await waitFor(() => expect(result.current.data?.avisos).toBe(3))
  })

  it('useIncidencias y useFichaIncidencia leen la lista y la ficha; sin id, la ficha no pregunta', async () => {
    server.use(
      http.get('*/api/incidencias/:id', ({ params }) => HttpResponse.json(fichaDe(Number(params.id)))),
      http.get('*/api/incidencias', () => HttpResponse.json(LISTA)),
    )
    const lista = renderHook(() => useIncidencias(), { wrapper: envoltura(SESION_SUPER) })
    await waitFor(() => expect(lista.result.current.data?.incidencias).toHaveLength(RESUMENES.length))
    const sin = renderHook(() => useFichaIncidencia(null), { wrapper: envoltura(SESION_SUPER) })
    expect(sin.result.current.fetchStatus).toBe('idle')
    const con = renderHook(() => useFichaIncidencia(2051), { wrapper: envoltura(SESION_SUPER) })
    await waitFor(() => expect(con.result.current.data?.resumen.numero).toBe('R2051'))
  })

  it('los datos de prueba cubren los avisos por tarde', () => {
    expect(CONTADOR_CON_AVISOS.avisos).toBeGreaterThan(0)
    expect(RESUMENES.find((r) => r.numero === 'R2030')?.avisoTarde).toMatch(/esperando el móvil/)
    // Calculados a mano con HOY = 10/12/2026 09:30.
    const por = (numero: string) => RESUMENES.find((r) => r.numero === numero)
    // estadoDesde 05/12 10:00 → 4 días completos (> 2 del umbral «sin revisar»).
    expect(por('R2047')?.avisoTarde).toBe('Lleva 4 días sin revisar')
    // Recogida pendiente desde 08/12 17:00 → 1 día (no supera 1): sin aviso, y le toca al equipo.
    expect(por('R2052')?.avisoTarde).toBeNull()
    expect(por('R2052')?.quienToca).toBe('TOCA')
    // Atascada: sin aviso por tarde, y le toca al equipo.
    expect(por('R1990')?.avisoTarde).toBeNull()
    expect(por('R1990')?.quienToca).toBe('TOCA')
    // Esperando al cliente.
    expect(por('R2049')?.quienToca).toBe('CLIENTE')
    expect(por('R2049')?.fueraDeGarantia).toBe(false)
    // Compra 01/10/2025, creada 28/11/2026: pasó el año.
    expect(por('R2039')?.fueraDeGarantia).toBe(true)
  })
})
