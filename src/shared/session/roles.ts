/**
 * Roles que se suman (1.4.0, spec 2026-12-03 §6.1). Lo que puede hacer alguien es la suma de sus roles: TECNICO repara y
 * recibe trabajo, LOGISTICA gestiona (asignar, corregir, compras, proveedores, teléfonos) y ADMIN administra. El servidor
 * manda los roles EFECTIVOS (con ADMIN van también LOGISTICA y RENDIMIENTO), así que aquí no se repite esa regla.
 * RENDIMIENTO ve los puntos y Estadísticas › Rendimiento; con ADMIN van LOGISTICA y RENDIMIENTO.
 */
export type Rol = 'TECNICO' | 'LOGISTICA' | 'ADMIN' | 'RENDIMIENTO'

/** Lo mínimo de una sesión para saber sus roles: los de la 1.4.0 o, en una sesión guardada por la 1.3.1, su rol único. */
type ConRoles = { roles?: readonly string[] | null; rol?: string | null }

/** Roles efectivos equivalentes al rol único de la 1.3.1 (mismo orden que el servidor). Desconocido: ninguno. */
export function rolesDesdeAntiguo(rol: string): Rol[] {
  switch (rol) {
    case 'TECNICO':
      return ['TECNICO']
    case 'SUPERTECNICO':
      return ['TECNICO', 'LOGISTICA']
    case 'ADMIN':
      return ['LOGISTICA', 'ADMIN', 'RENDIMIENTO']
    default:
      return []
  }
}

/** Roles efectivos de la sesión. */
export function rolesDe(sesion: ConRoles | null): readonly string[] {
  if (!sesion) return []
  if (Array.isArray(sesion.roles)) return sesion.roles
  return typeof sesion.rol === 'string' ? rolesDesdeAntiguo(sesion.rol) : []
}

export function tiene(sesion: ConRoles | null, rol: Rol): boolean {
  return rolesDe(sesion).includes(rol)
}
