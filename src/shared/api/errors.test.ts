import { describe, expect, it } from 'vitest'
import {
  ConexionError, MSG_401_ROLES_CAMBIADOS, MSG_403_PASSWORD_TEMPORAL, MSG_SIN_CONEXION, NoEncontradoError, PasswordTemporalError, PermisoError,
  ReglaNegocioError, SesionExpiradaError, StaleDataError, clasificar, esErrorGestionadoGlobalmente, extraerMensaje,
  mensajeSinConexion,
} from './errors'

describe('clasificar (port de ApiClient.clasificar)', () => {
  it('401 → sesión expirada con el texto fijo', () => {
    const e = clasificar(401, null)
    expect(e).toBeInstanceOf(SesionExpiradaError)
    expect(e.message).toBe('Sesión expirada. Vuelve a iniciar sesión.')
  })
  it('1.3.0: 401 con el texto de roles cambiados → sesión expirada que conserva ese texto (contrato con el servidor)', () => {
    // Contrato con el servidor: JwtAuthFilter.MSG_ROLES_CAMBIADOS.
    expect(MSG_401_ROLES_CAMBIADOS).toBe('Tus permisos han cambiado; vuelve a entrar.')
    const e = clasificar(401, MSG_401_ROLES_CAMBIADOS)
    expect(e).toBeInstanceOf(SesionExpiradaError)
    expect(e.message).toBe(MSG_401_ROLES_CAMBIADOS)
    // Cualquier otro texto de 401 sigue siendo la sesión expirada de siempre.
    expect(clasificar(401, 'Token inválido o expirado').message).toBe('Sesión expirada. Vuelve a iniciar sesión.')
  })
  it('el texto del 403 de contrasena temporal es el que manda el servidor', () => {
    // Contrato con el servidor: JwtAuthFilter.MSG_PASSWORD_TEMPORAL, fijado alli por su propio test. Si dejan de
    // coincidir, ese 403 vuelve a verse como falta de permisos (degradacion segura, pero el desvio se pierde).
    expect(MSG_403_PASSWORD_TEMPORAL).toBe('Tienes que cambiar la contraseña antes de seguir.')
  })
  it('403 con el mensaje de contrasena temporal no es falta de permisos y lo lleva el mecanismo global', () => {
    const e = clasificar(403, MSG_403_PASSWORD_TEMPORAL)
    expect(e).toBeInstanceOf(PasswordTemporalError)
    expect(e).not.toBeInstanceOf(PermisoError)
    expect(esErrorGestionadoGlobalmente(e)).toBe(true)
  })
  it('403 → sin permisos', () => {
    expect(clasificar(403, 'lo que sea')).toBeInstanceOf(PermisoError)
    expect(esErrorGestionadoGlobalmente(clasificar(403, 'lo que sea'))).toBe(false)
    expect(clasificar(403, null).message).toBe('No tienes permisos para realizar esta acción.')
  })
  it('404 → recurso no encontrado', () => {
    expect(clasificar(404, null)).toBeInstanceOf(NoEncontradoError)
    expect(clasificar(404, null).message).toBe('Recurso no encontrado.')
  })
  it('409 → StaleData con el mensaje del servidor', () => {
    const e = clasificar(409, 'El cliente tiene teléfonos asociados')
    expect(e).toBeInstanceOf(StaleDataError)
    expect(e.message).toBe('El cliente tiene teléfonos asociados')
  })
  it('422 conserva el mensaje de negocio del servidor', () => {
    expect(clasificar(422, 'Contraseña actual incorrecta.').message).toBe('Contraseña actual incorrecta.')
    expect(clasificar(422, 'x')).toBeInstanceOf(ReglaNegocioError)
  })
  it('422 sin mensaje usa un texto genérico', () => {
    expect(clasificar(422, null).message).toBe('El servidor ha rechazado la operación.')
  })
  it('5xx → error de conexión con el detalle HTTP para el diálogo', () => {
    expect(clasificar(500, null)).toBeInstanceOf(ConexionError)
    const e = clasificar(503, null) as ConexionError
    expect(e).toBeInstanceOf(ConexionError)
    // El mensaje sigue siendo el del banner; el detalle solo lo usa el diálogo de la acción.
    expect(e.message).toBe(MSG_SIN_CONEXION)
    expect(e.detalle).toBe('HTTP 503')
  })
  it('503 con mensaje del servidor (tipo de cambio no disponible) es un error de negocio, no de conexión', () => {
    const e = clasificar(503, 'No se pudo obtener el tipo de cambio de USD. Inténtalo de nuevo.')
    expect(e).toBeInstanceOf(ReglaNegocioError)
    expect(e.status).toBe(503)
    expect(e.message).toBe('No se pudo obtener el tipo de cambio de USD. Inténtalo de nuevo.')
  })
  it('503 sin mensaje (nginx) sigue siendo sin conexión', () => {
    expect(clasificar(503, null)).toBeInstanceOf(ConexionError)
    expect(clasificar(503, '')).toBeInstanceOf(ConexionError)
  })
  it('otros códigos → ApiError genérico con el mensaje o el código', () => {
    expect(clasificar(400, 'Body inválido').message).toBe('Body inválido')
    expect(clasificar(418, null).message).toBe('Error del servidor (418).')
  })
})

describe('extraerMensaje', () => {
  it('lee message de un JSON de Spring', () => {
    expect(extraerMensaje({ message: 'hola', status: 422 })).toBe('hola')
  })
  it('devuelve null si no hay message', () => {
    expect(extraerMensaje({})).toBeNull()
    expect(extraerMensaje(null)).toBeNull()
    expect(extraerMensaje('texto plano')).toBe('texto plano')
    expect(extraerMensaje('')).toBeNull()
  })
})

describe('mensajeSinConexion', () => {
  it('compone el texto del diálogo del JavaFX con el detalle', () => {
    const e = new ConexionError(503, MSG_SIN_CONEXION, 'HTTP 503')
    expect(mensajeSinConexion(e)).toBe('Sin conexión con el servidor: HTTP 503')
  })
  it('sin detalle (caso defensivo) usa el mensaje propio del error, más concreto que el genérico', () => {
    const e = new ConexionError(0, 'Respuesta vacía del servidor.')
    expect(mensajeSinConexion(e)).toBe('Respuesta vacía del servidor.')
  })
  it('sin detalle ni mensaje cae en el texto genérico', () => {
    expect(mensajeSinConexion(new ConexionError(0, ''))).toBe(MSG_SIN_CONEXION)
  })
})
