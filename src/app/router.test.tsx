import { QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import { isValidElement } from 'react'
import { createMemoryRouter, Navigate, Outlet, RouterProvider, type RouteObject } from 'react-router'
import { describe, expect, it } from 'vitest'
import { RedirigirPedidosOtros } from '@/modules/almacen/pedidos/PedidosPage'
import { RequiereAccesoPedidos } from '@/modules/almacen/rutas'
import { EntradaEstadisticas, RequiereAdminEstadisticas, RequiereRendimiento } from '@/modules/estadisticas/rutas'
import { RequiereAdmin, RequiereAdminORendimiento } from '@/modules/gestion/rutas'
import { InicioReparaciones, RequiereSupertecnicoOAdmin, RequiereTecnico } from '@/modules/taller/rutas'
import { RequiereAccesoTelefonos } from '@/modules/telefonos/rutas'
import { crearQueryClient } from '@/shared/api/queryClient'
import { SessionProvider } from '@/shared/session/SessionProvider'
import { guardarSesion, type Sesion } from '@/shared/session/storage'
import { AlertaProvider } from '@/shared/ui/AlertaProvider'
import { SESION_TEC } from '@/test/render'
import { rutas } from './router'
import { RequireSesion } from './session/RequireSesion'

/** Lo que decide a dónde se va: se deja de verdad. Todo lo demás (páginas y marco) se cambia por un texto.
 *  Una guarda nueva se apunta aquí o la prueba no la comprueba. */
const GUARDAS = new Set<unknown>([
  Navigate, RequireSesion, InicioReparaciones, RequiereTecnico, RequiereSupertecnicoOAdmin, RequiereAccesoPedidos, RedirigirPedidosOtros,
  RequiereAccesoTelefonos, RequiereRendimiento, EntradaEstadisticas, RequiereAdminEstadisticas, RequiereAdminORendimiento, RequiereAdmin,
])

const sinPaginas = (rs: RouteObject[]): RouteObject[] => rs.map((r) => ({
  path: r.path,
  element: isValidElement(r.element) && GUARDAS.has(r.element.type) ? r.element : <><p>PÁGINA</p><Outlet /></>,
  children: r.children ? sinPaginas(r.children) : undefined,
}))
const ARBOL = sinPaginas(rutas)

const con = (roles: string[], idTec: number | null): Sesion => ({ idUsu: 9, nombreUsuario: 'persona', rol: 'TECNICO', roles, idTec, token: 'jwt', passwordTemporal: false })

const TOPE = 20

/** Como renderConRouter, pero corta el router con más de TOPE saltos. El corte se pone antes de pintar: un bucle de
 *  redirecciones ya da vueltas dentro de `render` y colgaría la prueba. */
function montar(sesion: Sesion, ruta: string) {
  guardarSesion(sesion)
  const router = createMemoryRouter(ARBOL, { initialEntries: [ruta] })
  const cuenta = { saltos: 0 }
  router.subscribe(() => {
    cuenta.saltos += 1
    if (cuenta.saltos > TOPE) router.dispose()
  })
  const { unmount } = render(
    <QueryClientProvider client={crearQueryClient({ retry: false })}>
      <SessionProvider>
        <AlertaProvider>
          <RouterProvider router={router} />
        </AlertaProvider>
      </SessionProvider>
    </QueryClientProvider>,
  )
  return { router, cuenta, unmount }
}

/** Entra por `ruta` y devuelve dónde se queda; `null` si no para. */
async function dondeAcaba(sesion: Sesion, ruta: string): Promise<string | null> {
  const { router, cuenta, unmount } = montar(sesion, ruta)
  let clave = ''
  let quietas = 0
  for (let i = 0; i < TOPE && quietas < 2; i++) {
    await act(async () => { await new Promise((ok) => setTimeout(ok, 0)) })
    quietas = router.state.location.key === clave ? quietas + 1 : 0
    clave = router.state.location.key
  }
  const final = quietas === 2 && cuenta.saltos <= TOPE ? router.state.location.pathname : null
  unmount()
  return final
}

const ROLES = ['TECNICO', 'LOGISTICA', 'ADMIN', 'RENDIMIENTO']
/** Los 16 conjuntos de roles, con ficha de técnico y sin ella (también los que el servidor no manda, como ADMIN sin LOGISTICA). */
const SESIONES = Array.from({ length: 16 }, (_, n) => ROLES.filter((_r, i) => n & (1 << i)))
  .flatMap((roles) => [null, 5].map((idTec) => ({ roles, idTec, nombre: `${roles.join(' + ') || 'sin roles'}${idTec === null ? ', sin ficha' : ''}` })))

const ENTRADAS = [
  '/', '/reparaciones', '/reparaciones/asignaciones', '/reparaciones/pendientes', '/reparaciones/historial',
  '/reparaciones/historial/glass/editar/G20260912_1', '/reparaciones/historial/pulidos', '/reparaciones/imeis',
  '/reparaciones/imeis/350000000000001', '/stock/pedidos', '/telefonos/stock', '/estadisticas', '/gestion/usuarios', '/no-existe',
]
const DE_LOGISTICA = /^\/reparaciones\/(historial|imeis|asignaciones)/

describe('árbol de rutas', () => {
  it.each(SESIONES)('$nombre: ninguna entrada da vueltas en bucle, y sin LOGISTICA nunca acaba en Historial, IMEIs o Asignaciones', async ({ roles, idTec }) => {
    for (const ruta of ENTRADAS) {
      const final = await dondeAcaba(con(roles, idTec), ruta)
      expect(final, `${ruta} da vueltas`).not.toBeNull()
      expect(['/', '/reparaciones'], ruta).not.toContain(final)
      if (!roles.includes('LOGISTICA')) expect(final, ruta).not.toMatch(DE_LOGISTICA)
    }
  }, 30_000)

  it.each([
    ['ADMIN', con(['LOGISTICA', 'ADMIN', 'RENDIMIENTO'], null), '/reparaciones/historial'],
    ['ADMIN + TECNICO', con(['TECNICO', 'LOGISTICA', 'ADMIN', 'RENDIMIENTO'], 5), '/reparaciones/historial'],
    ['LOGISTICA', con(['LOGISTICA'], null), '/reparaciones/asignaciones'],
    ['TECNICO + LOGISTICA', con(['TECNICO', 'LOGISTICA'], 5), '/reparaciones/asignaciones'],
    ['TECNICO', con(['TECNICO'], 5), '/reparaciones/pendientes'],
    ['TECNICO + RENDIMIENTO', con(['TECNICO', 'RENDIMIENTO'], 5), '/reparaciones/pendientes'],
    ['RENDIMIENTO', con(['RENDIMIENTO'], null), '/estadisticas/rendimiento'],
    ['sin roles', con([], null), '/stock'],
  ] as [string, Sesion, string][])('%s entra en su pantalla', async (_rol, sesion, destino) => {
    expect(await dondeAcaba(sesion, '/')).toBe(destino)
  })

  it.each([
    '/reparaciones/historial', '/reparaciones/historial/editar/R20260916_5', '/reparaciones/historial/glass', '/reparaciones/historial/pulidos',
    '/reparaciones/imeis', '/reparaciones/imeis/350000000000001', '/reparaciones/imeis/350000000000001/editar/R20260916_5',
  ])('el técnico que entra por %s recibe el aviso de permisos y vuelve a Mis pendientes', async (ruta) => {
    const { router } = montar(SESION_TEC, ruta)
    expect(await screen.findByRole('dialog', { name: 'Error' })).toHaveTextContent('No tienes permisos para realizar esta acción.')
    await waitFor(() => expect(router.state.location.pathname).toBe('/reparaciones/pendientes'))
  })

  it('con LOGISTICA se abren Historial, IMEIs y sus formularios de editar', async () => {
    const sesion = con(['LOGISTICA'], null)
    for (const ruta of [
      '/reparaciones/historial', '/reparaciones/historial/editar/R20260916_5', '/reparaciones/historial/glass/editar/G20260912_1',
      '/reparaciones/historial/pulidos', '/reparaciones/imeis', '/reparaciones/imeis/350000000000001/editar/R20260916_5',
    ]) expect(await dondeAcaba(sesion, ruta)).toBe(ruta)
  })
})
