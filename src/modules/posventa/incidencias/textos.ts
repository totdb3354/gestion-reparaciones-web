/** Textos de Incidencias (1.6.0), los de la app externa. */
export const ESTADOS: Record<string, string> = {
  abierta: 'Abierta',
  llegada: 'Ha llegado',
  reparacion: 'En reparación',
  pieza: 'Esperando pieza',
  cliente: 'Esperando al cliente',
  devolver: 'Lista para devolver',
  enviada: 'Enviada de vuelta',
  cerrada: 'Cerrada',
}

/** Una atascada (importada del Excel y sin revisar) se rotula así en vez de con su estado. */
export const ESTADO_ATASCADA = 'Sin revisar'

export const SOLUCIONES: Record<string, string> = {
  reparado: 'Reparado',
  reemplazado: 'Reemplazado',
  sin_fallo: 'Sin fallo',
  abono: 'Abono / reembolso',
  rechazada: 'Rechazada (plazo / manipulado)',
  devuelto: 'Devuelto sin reparar',
  no_nuestro: 'No es nuestro',
  stock: 'Metido a stock',
}

export const AVISO: Record<string, string> = {
  web: 'Web',
  telefono: 'Llamada',
  whatsapp: 'WhatsApp',
  simulador: 'Simulador',
  tienda: 'Tienda',
  importada: 'Del Excel',
}

export const COMO_LLEGA: Record<string, string> = {
  cliente: 'Lo envía el cliente',
  recogida_pendiente: 'Recogida por pedir',
  recogida_pedida: 'Recogida pedida',
}

export const MSG_SIN_ACCESO = 'No tienes acceso a Incidencias.'
export const TEXTO_SOLO_LECTURA = 'se trabaja en la app externa'
