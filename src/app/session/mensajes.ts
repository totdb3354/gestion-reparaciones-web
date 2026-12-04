import type { MotivoExpiracion } from '@/shared/session/expiracion'

export const MSG_SESION_EXPIRADA_UI = 'Tu sesión ha expirado. Inicia sesión de nuevo.'
export const MSG_SESION_INACTIVIDAD_UI = 'Se cerró la sesión tras dos horas sin uso. Inicia sesión de nuevo.'
/** 1.4.0: le han cambiado los roles con la sesión abierta (el texto del 401 del servidor). */
export const MSG_SESION_PERMISOS_UI = 'Tus permisos han cambiado; vuelve a entrar.'

/** Mensaje del login cuando la aplicación cierra la sesión (spec 0.9.5 §5). */
export function mensajeSesionCerrada(motivo?: MotivoExpiracion): string {
  if (motivo === 'inactividad') return MSG_SESION_INACTIVIDAD_UI
  if (motivo === 'permisos') return MSG_SESION_PERMISOS_UI
  return MSG_SESION_EXPIRADA_UI
}
