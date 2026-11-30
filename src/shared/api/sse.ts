/** Un evento del canal de avisos (spec avisos en directo §4.1). */
export type EventoSse = { evento: string; datos: string }

/**
 * Lector mínimo de text/event-stream por trozos (el cuerpo del fetch llega partido por donde quiera la red): líneas
 * `event:` y `data:` hasta la línea en blanco; los comentarios (`:ping`, el latido del servidor) y los bloques vacíos no
 * dan evento. Sin nombre, «message», como EventSource.
 */
export function crearLectorSse(alEvento: (e: EventoSse) => void): (trozo: string) => void {
  let resto = ''
  let evento = ''
  let datos: string[] = []
  let hayCampos = false

  function linea(l: string) {
    if (l === '') {
      if (hayCampos) alEvento({ evento: evento || 'message', datos: datos.join('\n') })
      evento = ''
      datos = []
      hayCampos = false
      return
    }
    if (l.startsWith(':')) return
    const i = l.indexOf(':')
    const campo = i === -1 ? l : l.slice(0, i)
    let valor = i === -1 ? '' : l.slice(i + 1)
    if (valor.startsWith(' ')) valor = valor.slice(1)
    if (campo === 'event') {
      evento = valor
      hayCampos = true
    } else if (campo === 'data') {
      datos.push(valor)
      hayCampos = true
    }
  }

  return (trozo: string) => {
    let buf = resto + trozo
    // Un \r al final puede ser la mitad de un \r\n: se espera al siguiente trozo.
    const cola = buf.endsWith('\r') ? '\r' : ''
    if (cola) buf = buf.slice(0, -1)
    const lineas = buf.split(/\r\n|\n|\r/)
    resto = (lineas.pop() ?? '') + cola
    lineas.forEach(linea)
  }
}
