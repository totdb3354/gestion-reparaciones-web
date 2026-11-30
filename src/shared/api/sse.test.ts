import { describe, expect, it } from 'vitest'
import { crearLectorSse, type EventoSse } from './sse'

function leer(...trozos: string[]): EventoSse[] {
  const eventos: EventoSse[] = []
  const lector = crearLectorSse((e) => eventos.push(e))
  trozos.forEach(lector)
  return eventos
}

describe('crearLectorSse', () => {
  it('lee un evento con nombre y datos vacíos', () => {
    expect(leer('event:taller-cambiado\ndata:\n\n')).toEqual([{ evento: 'taller-cambiado', datos: '' }])
  })
  it('junta un evento partido entre trozos', () => {
    expect(leer('event:taller-', 'cambiado\nda', 'ta:\n', '\n')).toEqual([{ evento: 'taller-cambiado', datos: '' }])
  })
  it('lee varios eventos de un mismo trozo y admite \\r\\n', () => {
    expect(leer('event:a\r\ndata:1\r\n\r\nevent:b\ndata:2\n\n')).toEqual([
      { evento: 'a', datos: '1' },
      { evento: 'b', datos: '2' },
    ])
  })
  it('no parte un evento si un \\r\\n cae entre dos trozos', () => {
    expect(leer('data:1\r', '\ndata:2\r\n\r\n')).toEqual([{ evento: 'message', datos: '1\n2' }])
  })
  it('ignora los comentarios (el latido) y los bloques sin datos ni nombre', () => {
    expect(leer(':ping\n\n', ':ping\n\n')).toEqual([])
  })
  it('sin nombre, el evento es «message» (como EventSource); quita un espacio tras los dos puntos', () => {
    expect(leer('data: hola\n\n')).toEqual([{ evento: 'message', datos: 'hola' }])
  })
})
