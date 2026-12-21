export type Sesion = {
  idUsu: number
  nombreUsuario: string
  /** Rol único de la 1.3.1 (el servidor lo sigue mandando para poder volver atrás). Para decidir, `roles` (ver `tiene`). */
  rol: string
  /** 1.4.0: roles efectivos (con ADMIN va LOGISTICA). Una sesión guardada por la 1.3.1 no los trae: `tiene` traduce `rol`. */
  roles?: string[]
  /** 1.4.0: nombre visible de la persona. */
  nombre?: string
  /** Color de la cuenta (spec 2026-12-18-color-cuenta): uno de `COLORES_CUENTA`; null o ausente = azul. Una sesión guardada
   *  por una versión anterior no lo trae. */
  color?: string | null
  idTec: number | null
  token: string
  /** La contraseña con la que se ha entrado la entregó el administrador: hay que cambiarla antes de usar la aplicación. */
  passwordTemporal: boolean
}

/**
 * La sesión vive en `localStorage`: una sola para todas las pestañas del navegador (abrir otra pestaña o un enlace en
 * pestaña nueva entra sin pedir usuario). Que se cierre al cerrar el navegador lo decide el latido de pestaña viva
 * (`CLAVE_LATIDO`, ver `latido.ts` y `arranque.ts`), no el navegador; que se cierre tras dos horas sin nadie delante lo
 * decide la marca de actividad de la persona (`CLAVE_ACTIVIDAD`, ver `actividad.ts`). Si el almacenamiento falla o está
 * bloqueado, se comporta como "sin sesión".
 */
export const CLAVE_SESION = 'fsgr.sesion'
/** Hora (ms desde epoch, `String(Date.now())`) de la última señal de actividad de alguna pestaña con la sesión abierta. */
export const CLAVE_LATIDO = 'fsgr.latido'
/** Hora de la ultima senal de que hay ALGUIEN usando el ERP. La politica (que eventos cuentan, el tope de dos
 *  horas) vive en `actividad.ts`; aqui solo la clave y el acceso al almacenamiento, como con el latido. */
export const CLAVE_ACTIVIDAD = 'fsgr.actividad'

/**
 * Token de la sesión con la que trabaja ESTA pestaña. Lo fija la pestaña al adoptar una sesión (al arrancar, al entrar) y
 * lo quita al cerrarla (cerrar sesión, sesión caducada, cierre desde otra pestaña). Si la sesión guardada deja de ser esta
 * (otra pestaña entró con otro usuario o cerró la sesión), las peticiones de esta pestaña no salen: ver `client.ts`.
 */
let tokenDePestana: string | null = null

export function leerSesion(): Sesion | null {
  try {
    const raw = localStorage.getItem(CLAVE_SESION)
    if (!raw) return null
    const s = JSON.parse(raw) as Partial<Sesion>
    if (typeof s.token !== 'string' || typeof s.nombreUsuario !== 'string') return null
    if (typeof s.idUsu !== 'number' || typeof s.rol !== 'string') return null
    if (s.roles !== undefined && !(Array.isArray(s.roles) && s.roles.every((r) => typeof r === 'string'))) return null
    // La marca se normaliza a booleano: una sesión guardada antes de que existiera el campo no la trae, y entonces la
    // contraseña es la de siempre (solo el login la enciende).
    return { ...(s as Sesion), passwordTemporal: s.passwordTemporal === true }
  } catch {
    return null
  }
}
/** Guarda la sesión, la adopta como la de esta pestaña y escribe la señal de actividad: una pestaña que se abra justo
 *  después la encuentra al día. */
export function guardarSesion(s: Sesion) {
  try {
    localStorage.setItem(CLAVE_SESION, JSON.stringify(s))
  } catch {
    return
  }
  tokenDePestana = s.token
  escribirLatido()
  // Entrar ES actividad. Sin esto, una marca rancia de la jornada anterior sobrevive al cierre de sesion y la
  // vigilancia expulsa en el mismo instante de entrar, en bucle y sin salida desde la aplicacion.
  escribirActividad()
}

/** Anota que hay alguien usando el ERP ahora mismo. */
export function escribirActividad(ahora: number = Date.now()) {
  try {
    localStorage.setItem(CLAVE_ACTIVIDAD, String(ahora))
  } catch {
    // Almacenamiento no disponible: sin marca, la vigilancia trata la sesion como recien activa.
  }
}

/** Hora de la ultima actividad, o null si no hay marca o no se puede leer. */
export function leerActividad(): number | null {
  try {
    const raw = localStorage.getItem(CLAVE_ACTIVIDAD)
    if (raw === null || raw.trim() === '') return null
    const n = Number(raw)
    return Number.isFinite(n) ? n : null
  } catch {
    return null
  }
}
/** Borra la sesión y la señal de actividad, y esta pestaña deja de tener sesión; las demás lo reciben por el evento
 *  `storage`. */
export function borrarSesion() {
  tokenDePestana = null
  try {
    localStorage.removeItem(CLAVE_SESION)
    localStorage.removeItem(CLAVE_LATIDO)
    // Una marca de actividad sin sesion no significa nada, y dejarla envenena el proximo inicio de sesion.
    localStorage.removeItem(CLAVE_ACTIVIDAD)
  } catch {
    // Almacenamiento no disponible: no hay nada que borrar.
  }
}
/** Esta pestaña adopta la sesión guardada, si la hay (al cargar el documento, tras la comprobación de arranque). */
export function adoptarSesionGuardada() {
  tokenDePestana = leerSesion()?.token ?? null
}
/**
 * Lo que hay guardado sigue siendo lo de esta pestaña: la misma sesión (mismo token) o, en las dos, ninguna. Falso si otra
 * pestaña entró con otra sesión o la cerró.
 */
/** Token de la sesión con la que trabaja esta pestaña (null si no tiene). */
export function tokenDeEstaPestana(): string | null {
  return tokenDePestana
}
export function esSesionDeEstaPestana(): boolean {
  return (leerSesion()?.token ?? null) === tokenDePestana
}
export function escribirLatido(ahora: number = Date.now()) {
  try {
    localStorage.setItem(CLAVE_LATIDO, String(ahora))
  } catch {
    // Almacenamiento no disponible: sin señal, el próximo arranque se comporta como "sin sesión".
  }
}
/** Hora de la última señal de actividad, o null si falta, no es un número o el almacenamiento falla. */
export function leerLatido(): number | null {
  try {
    const raw = localStorage.getItem(CLAVE_LATIDO)
    if (raw === null || raw.trim() === '') return null
    const n = Number(raw)
    return Number.isFinite(n) ? n : null
  } catch {
    return null
  }
}
// 1.4.0: esAdmin / esSuperTecnico / esAdminOSuperTecnico se sustituyen por `tiene(sesion, rol)` (shared/session/roles.ts).
