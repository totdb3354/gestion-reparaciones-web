import type { UsuarioVista } from '@/shared/api/client'

/** Los roles que se marcan en la pantalla: Técnico, Logística y (carga por puntos) Rendimiento. ADMIN se gestiona fuera de
 *  la aplicación y «Supertécnico» es marcar Técnico y Logística (sin atajo). Rendimiento nunca va con Técnico. */
export const ROLES_PANTALLA = ['TECNICO', 'LOGISTICA', 'RENDIMIENTO'] as const
export type RolPantalla = (typeof ROLES_PANTALLA)[number]
export const ETIQUETA_ROL: Record<RolPantalla, string> = { TECNICO: 'Técnico', LOGISTICA: 'Logística', RENDIMIENTO: 'Rendimiento' }

/** Mismo texto que el 422 del servidor (ReglasRoles.MSG_RENDIMIENTO_CON_TECNICO). */
export const MSG_RENDIMIENTO_CON_TECNICO = 'Rendimiento no se puede dar a un técnico: los técnicos no ven los puntos.'
export const MSG_TECNICO_CON_RENDIMIENTO = 'Quien tiene Rendimiento no puede ser técnico: quita antes Rendimiento.'

/** Por qué no se puede marcar un rol con los que ya hay marcados, o null si se puede. */
export function motivoIncompatible(rol: RolPantalla, marcados: readonly RolPantalla[]): string | null {
  if (rol === 'RENDIMIENTO' && marcados.includes('TECNICO')) return MSG_RENDIMIENTO_CON_TECNICO
  if (rol === 'TECNICO' && marcados.includes('RENDIMIENTO')) return MSG_TECNICO_CON_RENDIMIENTO
  return null
}

/** Grupo de un técnico en Rendimiento: Taller (el equipo) o Apoyo (aparte) (spec 2026-12-17 §9.3). */
export const GRUPOS = ['TALLER', 'APOYO'] as const
export type Grupo = (typeof GRUPOS)[number]
export const ETIQUETA_GRUPO: Record<Grupo, string> = {
  TALLER: 'Taller', APOYO: 'Apoyo',
}

/** PUENTE hasta que las estadísticas de la 1.15.0 pasen a un solo equipo: Tecnico.PAPEL_ESTADISTICA guarda aún sus cinco
 *  papeles y el grupo sale de ellos, como en el servidor (rendimiento.Grupo): reparación y cristal son el Taller; apoyo,
 *  posventa y «no cuenta», Apoyo. Sin papel (null), Taller. Esa tarea deja la columna en TALLER/APOYO y borra esto. */
export function grupoDePapel(papel: string | null | undefined): Grupo {
  return papel == null || papel === 'TALLER' || papel === 'REPARACION' || papel === 'CRISTAL' ? 'TALLER' : 'APOYO'
}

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
