import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { renderConProviders, SESION_ADMIN, SESION_RENDIMIENTO, SESION_SUPER, SESION_TEC_RENDIMIENTO } from '@/test/render'
import { EntradaEstadisticas, RequiereAdminEstadisticas, RequiereRendimiento } from './rutas'

const rutas = (
  <Routes>
    <Route element={<RequiereRendimiento />}>
      <Route path="/estadisticas/rendimiento" element={<p>Pantalla de rendimiento</p>} />
    </Route>
    <Route path="/reparaciones" element={<p>Inicio de reparaciones</p>} />
  </Routes>
)

describe('RequiereRendimiento', () => {
  it('con RENDIMIENTO se ve la pantalla', () => {
    renderConProviders(rutas, { sesion: SESION_RENDIMIENTO, ruta: '/estadisticas/rendimiento', patron: '*' })
    expect(screen.getByText('Pantalla de rendimiento')).toBeInTheDocument()
  })
  it('un técnico con RENDIMIENTO también ve la pantalla', () => {
    renderConProviders(rutas, { sesion: SESION_TEC_RENDIMIENTO, ruta: '/estadisticas/rendimiento', patron: '*' })
    expect(screen.getByText('Pantalla de rendimiento')).toBeInTheDocument()
  })
  it('sin RENDIMIENTO se sale a /reparaciones', () => {
    renderConProviders(rutas, { sesion: SESION_SUPER, ruta: '/estadisticas/rendimiento', patron: '*' })
    expect(screen.getByText('Inicio de reparaciones')).toBeInTheDocument()
    expect(screen.queryByText('Pantalla de rendimiento')).toBeNull()
  })
})

/** Las dos pantallas mientras conviven (merge de la 1.15.0): la ruta fija de la carga por puntos gana a /estadisticas/:pestana. */
describe('carga por puntos y Estadísticas 1.15.0 juntas', () => {
  const juntas = (
    <Routes>
      <Route element={<RequiereRendimiento />}>
        <Route path="/estadisticas/rendimiento" element={<p>Carga por puntos</p>} />
      </Route>
      <Route path="/estadisticas" element={<EntradaEstadisticas />} />
      <Route element={<RequiereAdminEstadisticas />}>
        <Route path="/estadisticas/:pestana" element={<p>Rendimiento del taller</p>} />
      </Route>
      <Route path="/reparaciones" element={<p>Inicio de reparaciones</p>} />
    </Routes>
  )
  it('el admin llega a las dos', () => {
    renderConProviders(juntas, { sesion: SESION_ADMIN, ruta: '/estadisticas/rendimiento', patron: '*' })
    expect(screen.getByText('Carga por puntos')).toBeInTheDocument()
  })
  it('/estadisticas: el admin va a la de la 1.15.0 y RENDIMIENTO sin ADMIN a la carga por puntos', () => {
    const { unmount } = renderConProviders(juntas, { sesion: SESION_ADMIN, ruta: '/estadisticas', patron: '*' })
    expect(screen.getByText('Rendimiento del taller')).toBeInTheDocument()
    unmount()
    renderConProviders(juntas, { sesion: SESION_RENDIMIENTO, ruta: '/estadisticas', patron: '*' })
    expect(screen.getByText('Carga por puntos')).toBeInTheDocument()
  })
  it('/estadisticas sin ninguno de los dos roles: aviso y a /reparaciones', () => {
    renderConProviders(juntas, { sesion: SESION_SUPER, ruta: '/estadisticas', patron: '*' })
    expect(screen.getByText('Inicio de reparaciones')).toBeInTheDocument()
  })
  it('RENDIMIENTO sin ADMIN entra en la carga por puntos, no en la de la 1.15.0', () => {
    const { unmount } = renderConProviders(juntas, { sesion: SESION_RENDIMIENTO, ruta: '/estadisticas/rendimiento', patron: '*' })
    expect(screen.getByText('Carga por puntos')).toBeInTheDocument()
    unmount()
    renderConProviders(juntas, { sesion: SESION_RENDIMIENTO, ruta: '/estadisticas/dia', patron: '*' })
    expect(screen.getByText('Inicio de reparaciones')).toBeInTheDocument()
  })
})
