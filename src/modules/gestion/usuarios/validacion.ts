import type { UsuarioVista } from '@/shared/api/client'

/** Los roles que se marcan en la pantalla (1.4.0): Técnico y Logística. ADMIN se gestiona fuera de la aplicación y
 *  «Supertécnico» es marcar los dos (sin atajo). */
export const ROLES_PANTALLA = ['TECNICO', 'LOGISTICA'] as const
export type RolPantalla = (typeof ROLES_PANTALLA)[number]
export const ETIQUETA_ROL: Record<RolPantalla, string> = { TECNICO: 'Técnico', LOGISTICA: 'Logística' }

/** Ordenados como ROLES_PANTALLA y sin roles que la pantalla no marca. */
export function rolesDePantalla(roles: readonly string[]): RolPantalla[] {
  return ROLES_PANTALLA.filter((r) => roles.includes(r))
}

export type DatosAlta = { nombre: string; nombreUsuario: string; roles: RolPantalla[] }
export type CuerpoAlta = { nombre: string; nombreUsuario: string; roles: RolPantalla[] }

export const MSG_CAMPOS = 'Todos los campos son obligatorios.'
export const MSG_SIN_ROLES = 'Elige al menos un rol.'
export const MSG_NOMBRE_DUPLICADO = 'Ya existe una persona con ese nombre.'
export const MSG_USUARIO_DUPLICADO = 'Ese nombre de usuario ya existe.'

/** Nombres con trim y al menos un rol; para en el primer fallo. La contraseña la genera el servidor (0.9.2). */
export function validarAlta(d: DatosAlta): string | null {
  if (d.nombre.trim() === '' || d.nombreUsuario.trim() === '') return MSG_CAMPOS
  if (d.roles.length === 0) return MSG_SIN_ROLES
  return null
}

/** Cuerpo de POST /api/usuarios con los nombres recortados (el servidor también recorta). */
export function cuerpoAlta(d: DatosAlta): CuerpoAlta {
  return { nombre: d.nombre.trim(), nombreUsuario: d.nombreUsuario.trim(), roles: rolesDePantalla(d.roles) }
}

const normalizar = (s: string) => s.trim().toLowerCase()

/** Calco de validarNombresEnVivo (:67-81): cada nombre contra su columna de la lista cargada, sin mayúsculas y con trim a
 *  los dos lados; un campo vacío no avisa. La lista no trae a los administradores: su nombre pasa aquí y lo frena el 409. */
export function duplicadosEnVivo(usuarios: UsuarioVista[], nombre: string, nombreUsuario: string): { nombre: string | null; usuario: string | null } {
  const n = normalizar(nombre)
  const u = normalizar(nombreUsuario)
  const nombreDup = n !== '' && usuarios.some((x) => normalizar(x.nombre) === n)
  const usuarioDup = u !== '' && usuarios.some((x) => normalizar(x.nombreUsuario) === u)
  return { nombre: nombreDup ? MSG_NOMBRE_DUPLICADO : null, usuario: usuarioDup ? MSG_USUARIO_DUPLICADO : null }
}
