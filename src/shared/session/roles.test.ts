import { describe, expect, it } from 'vitest'
import { rolesDesdeAntiguo, tiene } from './roles'

describe('roles que se suman (1.4.0)', () => {
  it('tiene: sin sesión, nada', () => {
    expect(tiene(null, 'TECNICO')).toBe(false)
    expect(tiene({ roles: ['TECNICO', 'LOGISTICA'] }, 'LOGISTICA')).toBe(true)
    expect(tiene({ roles: ['TECNICO'] }, 'ADMIN')).toBe(false)
  })

  it('el rol único de la 1.3.1 se traduce a sus roles efectivos (ADMIN incluye LOGISTICA, no TECNICO)', () => {
    expect(rolesDesdeAntiguo('TECNICO')).toEqual(['TECNICO'])
    expect(rolesDesdeAntiguo('SUPERTECNICO')).toEqual(['TECNICO', 'LOGISTICA'])
    expect(rolesDesdeAntiguo('ADMIN')).toEqual(['LOGISTICA', 'ADMIN', 'RENDIMIENTO'])
    expect(rolesDesdeAntiguo('OTRO')).toEqual([])
  })
  it('el admin de la 1.3.1 tiene también RENDIMIENTO (como manda el servidor)', () => {
    expect(rolesDesdeAntiguo('ADMIN')).toEqual(['LOGISTICA', 'ADMIN', 'RENDIMIENTO'])
    expect(tiene({ roles: ['RENDIMIENTO'] }, 'RENDIMIENTO')).toBe(true)
    expect(tiene({ roles: ['RENDIMIENTO'] }, 'LOGISTICA')).toBe(false)
  })
})
