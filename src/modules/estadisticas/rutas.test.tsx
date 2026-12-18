import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { renderConProviders, SESION_RENDIMIENTO, SESION_SUPER } from '@/test/render'
import { RequiereRendimiento } from './rutas'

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
  it('sin RENDIMIENTO se sale a /reparaciones', () => {
    renderConProviders(rutas, { sesion: SESION_SUPER, ruta: '/estadisticas/rendimiento', patron: '*' })
    expect(screen.getByText('Inicio de reparaciones')).toBeInTheDocument()
    expect(screen.queryByText('Pantalla de rendimiento')).toBeNull()
  })
})
