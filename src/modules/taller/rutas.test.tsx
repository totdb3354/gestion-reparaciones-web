import { render, screen } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { ClipboardList, History, Smartphone, Wrench } from 'lucide-react'
import { crearQueryClient } from '@/shared/api/queryClient'
import { SessionProvider } from '@/shared/session/SessionProvider'
import { guardarSesion, type Sesion } from '@/shared/session/storage'
import { renderConProviders, renderConRouter, SESION_ADMIN, SESION_RENDIMIENTO, SESION_SUPER, SESION_TEC, SESION_TEC_RENDIMIENTO } from '@/test/render'
import { enlacesReparaciones, InicioReparaciones, RequiereSupertecnicoOAdmin, RequiereTecnico } from './rutas'

const con = (roles: string[], idTec: number | null): Sesion => ({ idUsu: 9, nombreUsuario: 'persona', rol: 'TECNICO', roles, idTec, token: 'jwt', passwordTemporal: false })

const destinos = (
  <>
    <Route path="/reparaciones/historial" element={<p>HISTORIAL</p>} />
    <Route path="/reparaciones/asignaciones" element={<p>ASIGNACIONES</p>} />
    <Route path="/estadisticas/rendimiento" element={<p>CARGA POR PUNTOS</p>} />
    <Route path="/stock" element={<p>STOCK</p>} />
  </>
)

/** RequiereTecnico es una ruta de layout (envuelve con <Outlet/>, como en router.tsx): la ruta protegida tiene que ser hija
 *  suya de verdad, y renderConProviders solo añade hermanas. */
function montarRequiereTecnico(sesion: Sesion) {
  guardarSesion(sesion)
  const qc = crearQueryClient({ retry: false })
  return render(
    <QueryClientProvider client={qc}>
      <SessionProvider>
        <MemoryRouter initialEntries={['/reparaciones/pendientes']}>
          <Routes>
            <Route element={<RequiereTecnico />}>
              <Route path="/reparaciones/pendientes" element={<p>PROTEGIDO</p>} />
            </Route>
            {destinos}
          </Routes>
        </MemoryRouter>
      </SessionProvider>
    </QueryClientProvider>,
  )
}

/** Entrada por rol (spec 2026-12-29-progreso-tecnicos §8). */
const ENTRADAS: [string, Sesion, string][] = [
  ['ADMIN', SESION_ADMIN, 'HISTORIAL'],
  ['ADMIN + TECNICO', con(['TECNICO', 'LOGISTICA', 'ADMIN', 'RENDIMIENTO'], 5), 'HISTORIAL'],
  ['TECNICO + LOGISTICA', SESION_SUPER, 'ASIGNACIONES'],
  ['LOGISTICA', con(['LOGISTICA'], null), 'ASIGNACIONES'],
  ['TECNICO', SESION_TEC, 'PENDIENTES'],
  ['TECNICO + RENDIMIENTO', SESION_TEC_RENDIMIENTO, 'PENDIENTES'],
  ['RENDIMIENTO', SESION_RENDIMIENTO, 'CARGA POR PUNTOS'],
  ['TECNICO sin ficha', con(['TECNICO'], null), 'STOCK'],
  ['sin roles', con([], null), 'STOCK'],
]

describe('rutas del taller', () => {
  it.each(ENTRADAS)('/reparaciones con %s entra en su pantalla', (_rol, sesion, destino) => {
    renderConProviders(<InicioReparaciones />, {
      sesion, ruta: '/reparaciones',
      rutas: <>{destinos}<Route path="/reparaciones/pendientes" element={<p>PENDIENTES</p>} /></>,
    })
    expect(screen.getByText(destino)).toBeInTheDocument()
  })

  it.each(ENTRADAS)('Mis pendientes con %s: pasa quien tiene técnico y ficha; el resto va a su entrada', (_rol, sesion, destino) => {
    montarRequiereTecnico(sesion)
    const pasa = (sesion.roles ?? [sesion.rol]).some((r) => r === 'TECNICO' || r === 'SUPERTECNICO') && sesion.idTec !== null
    expect(screen.getByText(pasa ? 'PROTEGIDO' : destino)).toBeInTheDocument()
  })

  it('enlaces de la columna por rol: Historial e IMEIs solo con LOGISTICA (1.21.0)', () => {
    expect(enlacesReparaciones(SESION_TEC).map((e) => e.label)).toEqual(['Pendientes'])
    expect(enlacesReparaciones(SESION_TEC_RENDIMIENTO).map((e) => e.label)).toEqual(['Pendientes'])
    expect(enlacesReparaciones(SESION_RENDIMIENTO)).toEqual([])
    expect(enlacesReparaciones(SESION_SUPER).map((e) => e.label)).toEqual(['Asignaciones', 'Pendientes', 'Historial', 'IMEIs'])
    expect(enlacesReparaciones(SESION_ADMIN).map((e) => e.label)).toEqual(['Asignaciones', 'Historial', 'IMEIs'])
    expect(enlacesReparaciones(SESION_TEC)[0].badge).toBe('pendientes')
    // 1.4.0: el badge de Asignaciones es de LOGISTICA, que el ADMIN incluye (antes era solo del supertécnico).
    expect(enlacesReparaciones(SESION_SUPER)[0].badge).toBe('asignaciones')
    expect(enlacesReparaciones(SESION_ADMIN)[0].badge).toBe('asignaciones')
  })

  it('cada enlace de la columna lleva su icono (0.9.10)', () => {
    expect(enlacesReparaciones(SESION_SUPER).map((e) => e.icono)).toEqual([ClipboardList, Wrench, History, Smartphone])
    expect(enlacesReparaciones(SESION_TEC).map((e) => e.icono)).toEqual([Wrench])
    expect(enlacesReparaciones(SESION_ADMIN)[0].icono).toBe(ClipboardList)
  })

  it('RequiereSupertecnicoOAdmin: pasan supertécnico y admin; el TECNICO por URL recibe el aviso y sale a /reparaciones', async () => {
    const rutas = [
      { element: <RequiereSupertecnicoOAdmin />, children: [{ path: '/reparaciones/asignaciones', element: <p>ASIGNACIONES</p> }] },
      { path: '/reparaciones', element: <p>INICIO POR ROL</p> },
    ]
    const tec = renderConRouter(rutas, { sesion: SESION_TEC, ruta: '/reparaciones/asignaciones' })
    expect(await screen.findByRole('dialog', { name: 'Error' })).toHaveTextContent('No tienes permisos para realizar esta acción.')
    expect(tec.router.state.location.pathname).toBe('/reparaciones')
    expect(screen.queryByText('ASIGNACIONES')).not.toBeInTheDocument()
    tec.unmount()

    const superTec = renderConRouter(rutas, { sesion: SESION_SUPER, ruta: '/reparaciones/asignaciones' })
    expect(await screen.findByText('ASIGNACIONES')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Error' })).not.toBeInTheDocument()
    superTec.unmount()

    renderConRouter(rutas, { sesion: SESION_ADMIN, ruta: '/reparaciones/asignaciones' })
    expect(await screen.findByText('ASIGNACIONES')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Error' })).not.toBeInTheDocument()
  })
})
