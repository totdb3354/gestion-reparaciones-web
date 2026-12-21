import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { NoEncontradoError, StaleDataError } from '@/shared/api/errors'
import { crearQueryClient } from '@/shared/api/queryClient'
import { onError } from '@/shared/ui/alertas'
import { server } from '@/test/server'
import { consultarTieneHistorial, useBorrarPeriodo, useCambiarActivo, useCambiarPapel, useCambiarRoles, useEliminar, useGuardarPeriodo, usePeriodosHorario, useRegistrar } from './api'
import { MSG_ERROR_REGISTRO } from './textos'

function envoltorio() {
  const qc = crearQueryClient({ retry: false })
  // Datos en caché de las consultas que una escritura debe marcar como caducadas (y una ajena que no).
  qc.setQueryData(['usuarios', 'lista'], [])
  qc.setQueryData(['tecnicos'], [])
  qc.setQueryData(['tecnicos', 'activos'], [])
  qc.setQueryData(['clientes'], [])
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  return { qc, wrapper }
}
function caducadas(qc: ReturnType<typeof crearQueryClient>) {
  return {
    usuarios: qc.getQueryState(['usuarios', 'lista'])?.isInvalidated,
    tecnicos: qc.getQueryState(['tecnicos'])?.isInvalidated,
    activos: qc.getQueryState(['tecnicos', 'activos'])?.isInvalidated,
    clientes: qc.getQueryState(['clientes'])?.isInvalidated,
  }
}
const RECARGADAS = { usuarios: true, tecnicos: true, activos: true, clientes: false }
const INTACTAS = { usuarios: false, tecnicos: false, activos: false, clientes: false }

type Peticion = { metodo: string; ruta: string; query: string; cuerpo: unknown; clave?: string }
function registrar(patron: string, respuesta: () => Response = () => new HttpResponse(null, { status: 204 })) {
  const peticiones: Peticion[] = []
  server.use(
    http.all(patron, async ({ request }) => {
      const texto = await request.text()
      const url = new URL(request.url)
      peticiones.push({
        metodo: request.method, ruta: url.pathname, query: url.search, cuerpo: texto ? JSON.parse(texto) : null,
        clave: request.headers.get('Idempotency-Key') ?? undefined,
      })
      return respuesta()
    }),
  )
  return peticiones
}

describe('api de usuarios (1.4.0)', () => {
  it('useRegistrar: POST /api/usuarios con el cuerpo tal cual y la Idempotency-Key recibida; devuelve la temporal y recarga usuarios y técnicos', async () => {
    const peticiones = registrar('*/api/usuarios', () => HttpResponse.json({ value: 'Temporal23' }, { status: 201 }))
    const { qc, wrapper } = envoltorio()
    const { result } = renderHook(() => useRegistrar(), { wrapper })
    const temporal = await result.current.mutateAsync({ cuerpo: { nombre: 'Persona C', nombreUsuario: 'usuario-c', roles: ['TECNICO', 'LOGISTICA'] }, clave: 'clave-alta' })
    expect(temporal).toBe('Temporal23')
    expect(peticiones).toEqual([
      {
        metodo: 'POST', ruta: '/api/usuarios', query: '', clave: 'clave-alta',
        cuerpo: { nombre: 'Persona C', nombreUsuario: 'usuario-c', roles: ['TECNICO', 'LOGISTICA'] },
      },
    ])
    expect(caducadas(qc)).toEqual(RECARGADAS)
  })
  it('useRegistrar con 409: rechaza con el message del servidor, sin diálogo global y sin recargar', async () => {
    const avisos = vi.fn()
    const quitar = onError(avisos)
    registrar('*/api/usuarios', () => HttpResponse.json({ message: 'Ese nombre de usuario ya existe.' }, { status: 409 }))
    const { qc, wrapper } = envoltorio()
    const { result } = renderHook(() => useRegistrar(), { wrapper })
    const error = await result.current.mutateAsync({ cuerpo: { nombre: 'Persona C', nombreUsuario: 'usuario-a', roles: ['TECNICO'] }, clave: 'clave-alta' }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(StaleDataError)
    expect((error as StaleDataError).message).toBe('Ese nombre de usuario ya existe.')
    expect(avisos).not.toHaveBeenCalled()
    expect(caducadas(qc)).toEqual(INTACTAS)
    quitar()
  })
  it('useRegistrar con 201 sin value: termina en error con MSG_ERROR_REGISTRO', async () => {
    registrar('*/api/usuarios', () => HttpResponse.json({}, { status: 201 }))
    const { wrapper } = envoltorio()
    const { result } = renderHook(() => useRegistrar(), { wrapper })
    const error = await result.current.mutateAsync({ cuerpo: { nombre: 'Persona C', nombreUsuario: 'usuario-c', roles: ['TECNICO'] }, clave: 'clave-alta' }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toBe(MSG_ERROR_REGISTRO)
  })
  it('useCambiarRoles → PUT /api/usuarios/11/roles con los roles y recarga', async () => {
    const peticiones = registrar('*/api/usuarios/11/roles')
    const { qc, wrapper } = envoltorio()
    const { result } = renderHook(() => useCambiarRoles(), { wrapper })
    await result.current.mutateAsync({ idUsu: 11, roles: ['LOGISTICA'] })
    expect(peticiones).toEqual([{ metodo: 'PUT', ruta: '/api/usuarios/11/roles', query: '', cuerpo: { roles: ['LOGISTICA'] } }])
    expect(caducadas(qc)).toEqual(RECARGADAS)
  })
  it.each([
    [true, '/api/usuarios/11/activar'],
    [false, '/api/usuarios/11/desactivar'],
  ])('useCambiarActivo(activar: %s) → PATCH %s sin cuerpo y recarga', async (activar, ruta) => {
    const peticiones = registrar('*/api/usuarios/11/*')
    const { qc, wrapper } = envoltorio()
    const { result } = renderHook(() => useCambiarActivo(), { wrapper })
    await result.current.mutateAsync({ idUsu: 11, activar })
    expect(peticiones).toEqual([{ metodo: 'PATCH', ruta, query: '', cuerpo: null }])
    expect(caducadas(qc)).toEqual(RECARGADAS)
  })
  it('useEliminar → DELETE /api/usuarios/11 y recarga', async () => {
    const peticiones = registrar('*/api/usuarios/11')
    const { qc, wrapper } = envoltorio()
    const { result } = renderHook(() => useEliminar(), { wrapper })
    await result.current.mutateAsync({ idUsu: 11 })
    expect(peticiones).toEqual([{ metodo: 'DELETE', ruta: '/api/usuarios/11', query: '', cuerpo: null }])
    expect(caducadas(qc)).toEqual(RECARGADAS)
  })
  it('usePeriodosHorario: GET /api/usuarios/{idUsu}/horario', async () => {
    const peticiones = registrar('*/api/usuarios/5/horario', () => HttpResponse.json([{ desde: '2026-09-01', hasta: null, taller: false, dias: [] }]))
    const { wrapper } = envoltorio()
    const { result } = renderHook(() => usePeriodosHorario(5), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.[0].desde).toBe('2026-09-01')
    expect(peticiones.map((p) => `${p.metodo} ${p.ruta}`)).toEqual(['GET /api/usuarios/5/horario'])
  })
  it('useGuardarPeriodo: PUT …/horario/{desde} con { taller, dias } y recarga usuarios y técnicos', async () => {
    const peticiones = registrar('*/api/usuarios/5/horario/2026-09-01', () => HttpResponse.json([]))
    const { qc, wrapper } = envoltorio()
    const { result } = renderHook(() => useGuardarPeriodo(), { wrapper })
    await result.current.mutateAsync({ idUsu: 5, desde: '2026-09-01', taller: false, dias: [{ dia: 1, entrada: '08:30', salida: '14:30' }] })
    expect(peticiones).toEqual([{
      metodo: 'PUT', ruta: '/api/usuarios/5/horario/2026-09-01', query: '', clave: undefined,
      cuerpo: { taller: false, dias: [{ dia: 1, entrada: '08:30', salida: '14:30' }] },
    }])
    expect(caducadas(qc)).toEqual(RECARGADAS)
  })
  it('useBorrarPeriodo: DELETE …/horario/{desde} y recarga', async () => {
    const peticiones = registrar('*/api/usuarios/5/horario/2026-09-01')
    const { qc, wrapper } = envoltorio()
    const { result } = renderHook(() => useBorrarPeriodo(), { wrapper })
    await result.current.mutateAsync({ idUsu: 5, desde: '2026-09-01' })
    expect(peticiones.map((p) => `${p.metodo} ${p.ruta}`)).toEqual(['DELETE /api/usuarios/5/horario/2026-09-01'])
    expect(caducadas(qc)).toEqual(RECARGADAS)
  })
  it('consultarTieneHistorial lee value de GET …/{idUsu}/tiene-historial', async () => {
    server.use(http.get('*/api/usuarios/:idUsu/tiene-historial', ({ params }) => HttpResponse.json({ value: params.idUsu === '11' })))
    expect(await consultarTieneHistorial(11)).toBe(true)
    expect(await consultarTieneHistorial(12)).toBe(false)
  })
  it('consultarTieneHistorial con 404 rechaza con NoEncontradoError', async () => {
    server.use(http.get('*/api/usuarios/:idUsu/tiene-historial', () => HttpResponse.json({ message: 'Usuario no encontrado.' }, { status: 404 })))
    await expect(consultarTieneHistorial(99)).rejects.toBeInstanceOf(NoEncontradoError)
  })
  it('useCambiarPapel manda el grupo y recarga la lista, las estadísticas y el rendimiento', async () => {
    let cuerpo: unknown = null
    server.use(http.put('*/api/usuarios/:idUsu/papel-estadistica', async ({ request, params }) => {
      cuerpo = { id: params.idUsu, ...(await request.json() as object) }
      return new HttpResponse(null, { status: 204 })
    }))
    const { qc, wrapper } = envoltorio()
    qc.setQueryData(['estadisticas', 'dia'], {})
    qc.setQueryData(['rendimiento', 'vista'], {})
    const { result } = renderHook(() => useCambiarPapel(), { wrapper })
    result.current.mutate({ idUsu: 11, papel: 'APOYO' })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(cuerpo).toEqual({ id: '11', papel: 'APOYO' })
    expect(caducadas(qc).usuarios).toBe(true)
    // El servidor recalcula las estadísticas y rehace el mes del rendimiento.
    expect(qc.getQueryState(['estadisticas', 'dia'])?.isInvalidated).toBe(true)
    expect(qc.getQueryState(['rendimiento', 'vista'])?.isInvalidated).toBe(true)
  })
})
