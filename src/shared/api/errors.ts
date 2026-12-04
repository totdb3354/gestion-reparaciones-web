/** Port de ApiClient.clasificar del cliente JavaFX: un tipo de error por familia de respuesta. */
export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = new.target.name
  }
}
export class SesionExpiradaError extends ApiError {}
export class PermisoError extends ApiError {}
/** 403 porque la contraseña sigue siendo la temporal que entregó el administrador: la sesión es válida y solo falta
 *  ese paso, así que no expulsa (a diferencia de un 401) sino que lleva a la pantalla de cambio obligatorio. */
export class PasswordTemporalError extends ApiError {}
export class NoEncontradoError extends ApiError {}
/** 409: bloqueo optimista (updatedAt) o conflicto de negocio; el mensaje del servidor es el bueno. */
export class StaleDataError extends ApiError {}
/** 422: regla de negocio del servidor; su mensaje se muestra tal cual. */
export class ReglaNegocioError extends ApiError {}
/** `POST /api/auth/login` rechazado por demasiados intentos (503 del servidor web, o 429): no es un corte de conexión,
 *  no se reintenta y no enciende el banner; el login enseña su texto bajo el formulario. */
export class LimiteLoginError extends ApiError {}
/** La petición no sale porque la sesión guardada ya no es la de esta pestaña (otra pestaña entró con otra sesión o la
 *  cerró). No se avisa: el aviso entre pestañas (`SessionProvider`) ya está llevando esta al login o recargándola. */
export class SesionDeOtraPestanaError extends ApiError {
  constructor() {
    super(0, '')
  }
}
/** 5xx, fallo de red o timeout: activa el banner de sin conexión. `detalle` es la causa técnica
 *  ("HTTP 503", "Failed to fetch", "tiempo de espera agotado") que el diálogo muestra cuando el fallo
 *  corta una acción del usuario; el banner sigue usando `message`. */
export class ConexionError extends ApiError {
  readonly detalle?: string
  constructor(status: number, message: string, detalle?: string) {
    super(status, message)
    this.detalle = detalle
  }
}

export const MSG_SESION_EXPIRADA = 'Sesión expirada. Vuelve a iniciar sesión.'
/** 1.3.0: texto del 401 cuando al usuario le han cambiado los roles con la sesión abierta. Contrato con el servidor
 *  (`JwtAuthFilter.MSG_ROLES_CAMBIADOS`): si allí cambia, aquí deja de reconocerse y sale el aviso de sesión expirada. */
export const MSG_401_ROLES_CAMBIADOS = 'Tus permisos han cambiado; vuelve a entrar.'
export const MSG_SIN_PERMISOS = 'No tienes permisos para realizar esta acción.'
/** Texto con el que el servidor distingue ese 403 de una falta de permisos de verdad. Vive en el servidor
 *  (`JwtAuthFilter.MSG_PASSWORD_TEMPORAL`); si allí cambia, aquí deja de reconocerse y el 403 vuelve a verse como falta
 *  de permisos, que es la degradación segura. Un test fija este texto a cada lado, y el javadoc del servidor avisa. */
export const MSG_403_PASSWORD_TEMPORAL = 'Tienes que cambiar la contraseña antes de seguir.'
export const MSG_NO_ENCONTRADO = 'Recurso no encontrado.'
/** Mismo texto para el 409 del teléfono en ImeisPage y en los editores de la vista de asignaciones (calco del JavaFX). */
export const MSG_TELEFONO_MODIFICADO = 'El teléfono fue modificado por otro usuario. Se recargan los datos.'
const SIN_CONEXION = 'Sin conexión con el servidor'
export const MSG_SIN_CONEXION = `${SIN_CONEXION}.`
export const MSG_TIMEOUT = 'tiempo de espera agotado'
export const MSG_LIMITE_LOGIN = 'Demasiados intentos de inicio de sesión. Espera unos segundos y vuelve a intentarlo.'

/** Texto del diálogo del JavaFX cuando una acción del usuario falla por falta de conexión: el detalle técnico
 *  si lo hay. Los `ConexionError` que nacen aquí (`clasificar`) o en el fetch siempre traen `detalle`; el
 *  resto de la rama es una defensa para cualquier `ConexionError` construido sin él, y entonces vale más su
 *  `message` (puede ser más concreto que el genérico) que el texto de siempre. */
export function mensajeSinConexion(error: ConexionError): string {
  if (error.detalle !== undefined) return `${SIN_CONEXION}: ${error.detalle}`
  return error.message.trim() === '' ? MSG_SIN_CONEXION : error.message
}

export function clasificar(status: number, msg: string | null): ApiError {
  switch (status) {
    case 401:
      return new SesionExpiradaError(401, msg !== null && msg.includes(MSG_401_ROLES_CAMBIADOS) ? MSG_401_ROLES_CAMBIADOS : MSG_SESION_EXPIRADA)
    case 403:
      // El servidor responde así a TODO mientras la contraseña sea la temporal. Sin distinguirlo, cada consulta de la
      // vista daría "No tienes permisos" en bucle y nadie deduciría que lo que falta es poner una contraseña propia.
      if (msg !== null && msg.includes(MSG_403_PASSWORD_TEMPORAL)) return new PasswordTemporalError(403, msg)
      return new PermisoError(403, MSG_SIN_PERMISOS)
    case 404:
      return new NoEncontradoError(404, MSG_NO_ENCONTRADO)
    case 409:
      return new StaleDataError(409, msg ?? 'El registro fue modificado por otro usuario.')
    case 422:
      return new ReglaNegocioError(422, msg ?? 'El servidor ha rechazado la operación.')
    default:
      // Un 503 con mensaje solo lo emite nuestro backend (p. ej. el tipo de cambio no disponible, sub-proyecto 4b):
      // es un error de negocio que la vista enseña inline. client.ts solo pasa el mensaje de un 503 si el cuerpo
      // es JSON {message}; los de nginx (vacíos, texto o HTML) llegan con msg null y siguen siendo "sin conexión".
      if (status === 503 && msg) return new ReglaNegocioError(503, msg)
      if (status >= 500) return new ConexionError(status, MSG_SIN_CONEXION, `HTTP ${status}`)
      return new ApiError(status, msg ?? `Error del servidor (${status}).`)
  }
}

export function extraerMensaje(body: unknown): string | null {
  if (typeof body === 'string') return body.trim() === '' ? null : body
  if (body && typeof body === 'object' && 'message' in body) {
    const m = (body as { message?: unknown }).message
    return typeof m === 'string' && m.trim() !== '' ? m : null
  }
  return null
}

/** Mensaje que se muestra al usuario. `staleData` permite sustituir el texto del 409 (bloqueo optimista)
 *  por el aviso propio de la vista ("... fue modificado por otro usuario"), como hace el JavaFX. */
export function mensajeDeError(e: unknown, opciones?: { staleData?: string }): string {
  if (opciones?.staleData !== undefined && e instanceof StaleDataError) return opciones.staleData
  return e instanceof Error ? e.message : String(e)
}

/** `true` si el error ya lo gestiona un mecanismo global (401 → redirección a login, 5xx/red → banner de
 *  conexión, sesión cambiada en otra pestaña → login o recarga) y por tanto ningún `onError` propio de una mutación debe volver a mostrarlo (evita el aviso
 *  doble: banner + diálogo). Un 503 con mensaje es ReglaNegocioError y NO se gestiona globalmente. */
export function esErrorGestionadoGlobalmente(e: unknown): boolean {
  return e instanceof SesionExpiradaError || e instanceof PasswordTemporalError || e instanceof ConexionError || e instanceof SesionDeOtraPestanaError
}
