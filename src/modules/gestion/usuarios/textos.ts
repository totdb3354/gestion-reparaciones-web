/** Textos fijos de Gestión › Usuarios (1.4.0; antes «Técnicos», RegisterController de hotfix/0.16.3). */
export const MSG_ERROR_CARGA = 'Error al cargar los usuarios.'
export const MSG_ERROR_REGISTRO = 'Error al registrar. Inténtalo de nuevo.'
export const MSG_ERROR_ESTADO = 'Error al cambiar el estado del usuario.'
export const MSG_ERROR_ELIMINAR = 'Error al eliminar el usuario.'
export const MSG_ERROR_COMPROBAR = 'Error al comprobar el historial del usuario.'
export const MSG_ERROR_ROLES = 'Error al cambiar los roles. Inténtalo de nuevo.'
/** 404 del servidor (UsuariosController.MSG_NO_ENCONTRADO): clasificar() no conserva el mensaje de un 404. */
export const MSG_NO_ENCONTRADO = 'Usuario no encontrado.'

/** Aviso INFORMATION antes de borrar (calco de :223-228): con historial no se borra, se desactiva. */
export const TITULO_NO_ELIMINAR = 'No se puede eliminar'
export const textoNoEliminar = (n: string) =>
  `"${n}" tiene historial asociado.\nNo es posible eliminarlo para conservarlo.\nPuedes desactivarlo para bloquear su acceso.`

export const TITULO_ELIMINAR = 'Eliminar usuario'
export const textoEliminar = (n: string) => `¿Eliminar a "${n}" definitivamente?\nSe borrarán sus credenciales de acceso.`

/** Placeholder por defecto del TableView (RegisterView.fxml no define uno); fijado con la captura del JavaFX el 2026-09-26 (spec 6, §12). */
export const TEXTO_VACIO_TABLA = 'Tabla sin contenido'

/** Tooltip del candado (:179); la papelera no tiene tooltip. */
export const TOOLTIP_DESACTIVAR = 'Desactivar acceso'
export const TOOLTIP_ACTIVAR = 'Activar acceso'
export const TOOLTIP_ROLES = 'Cambiar roles'
/** El reloj (carga por puntos, §12.3): horario y días que no viene. */
export const TOOLTIP_HORARIO = 'Horario y días que no viene'

/** Contraseña temporal (spec sp7b §5.4): confirmación, entrega y aviso de que se enseña una sola vez. */
export const MSG_ERROR_RESTABLECER = 'Error al restablecer la contraseña del usuario.'
export const TOOLTIP_RESTABLECER = 'Restablecer contraseña'
export const TITULO_RESTABLECER = 'Restablecer contraseña'
export const textoRestablecer = (n: string) =>
  `¿Entregar una contraseña temporal a "${n}"?\nSu contraseña actual dejará de servir y tendrá que poner una propia al entrar.`
export const TITULO_PASSWORD_ENTREGADA = 'Contraseña temporal'
export const textoPasswordEntregada = (n: string) =>
  `Entrégasela a "${n}" en persona. Solo se muestra ahora: al cerrar esta ventana no se vuelve a ver.\nAl entrar con ella tendrá que cambiarla por una propia.`

/** Cambiar roles (1.4.0). */
export const TITULO_ROLES = 'Cambiar roles'

/** Días que no viene (carga por puntos, spec 2026-12-17 §17). */
export const MSG_ERROR_AUSENCIAS = 'No se pudieron guardar los días.'
/** 1.15.0: papel de cada técnico en Estadísticas › Rendimiento (spec §4.6). */
export const PAPELES: [string, string][] = [
  ['REPARACION', 'Reparación'], ['CRISTAL', 'Línea de cristal'], ['POSVENTA', 'Posventa'], ['APOYO', 'Apoyo'], ['NO_CUENTA', 'No cuenta'],
]
export const MSG_ERROR_PAPEL = 'No se pudo cambiar el papel en estadísticas.'
