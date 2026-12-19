import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { UsuarioVista } from '@/shared/api/client'
import { crearQueryClient } from '@/shared/api/queryClient'
import { onError } from '@/shared/ui/alertas'
import { server } from '@/test/server'
import { CLAVE_LISTA_USUARIOS, CLAVE_TECNICOS_LITERAL, CLAVE_USUARIOS, useUsuarios } from './api'

const usuarios: UsuarioVista[] = [
  { idUsu: 11, nombre: 'Persona A', nombreUsuario: 'usuario-a', roles: ['TECNICO'], activo: true, idTec: 21, esGlass: false, esEstadistica: true, papelEstadistica: null, horarioDesde: null, horarioDias: null, ausenteHoy: false, ausenciaDesde: null, ausenciaHasta: null },
  { idUsu: 12, nombre: 'Persona B', nombreUsuario: 'usuario-b', roles: ['LOGISTICA'], activo: false, idTec: null, esGlass: null, esEstadistica: null, papelEstadistica: null, horarioDesde: null, horarioDias: null, ausenteHoy: false, ausenciaDesde: null, ausenciaHasta: null },
]

function envoltorio() {
  const qc = crearQueryClient({ retry: false })
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  return { qc, wrapper }
}

describe('api de gestión', () => {
  it('claves: usuarios, usuarios/lista (colgada de usuarios) y el literal de técnicos del taller', () => {
    expect(CLAVE_USUARIOS).toEqual(['usuarios'])
    expect(CLAVE_LISTA_USUARIOS).toEqual(['usuarios', 'lista'])
    expect(CLAVE_TECNICOS_LITERAL).toEqual(['tecnicos'])
  })
  it('useUsuarios lee GET /api/usuarios en el orden del servidor y no recarga por foco', async () => {
    let peticiones = 0
    server.use(http.get('*/api/usuarios', () => { peticiones += 1; return HttpResponse.json(usuarios) }))
    const { qc, wrapper } = envoltorio()
    const { result } = renderHook(() => useUsuarios(), { wrapper })
    await waitFor(() => expect(result.current.data).toEqual(usuarios))
    expect(peticiones).toBe(1)
    // `Query.options` es `QueryOptions` (sin las opciones de observer: tsc -b fallaría con TS2339); se lee del observer.
    expect(qc.getQueryCache().find({ queryKey: CLAVE_LISTA_USUARIOS })?.observers[0]?.options.refetchOnWindowFocus).toBe(false)
  })
  it('con habilitada: false no pide nada', () => {
    const { wrapper } = envoltorio()
    const { result } = renderHook(() => useUsuarios({ habilitada: false }), { wrapper })
    expect(result.current.fetchStatus).toBe('idle')
    expect(result.current.data).toBeUndefined()
  })
  it('un fallo de carga no abre el diálogo global: lo pinta la página de usuarios o lo calla el filtro de logs', async () => {
    const avisos = vi.fn()
    const quitar = onError(avisos)
    server.use(http.get('*/api/usuarios', () => HttpResponse.json({ message: 'Fallo de prueba' }, { status: 400 })))
    const { wrapper } = envoltorio()
    const { result } = renderHook(() => useUsuarios(), { wrapper })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(avisos).not.toHaveBeenCalled()
    quitar()
  })
})
