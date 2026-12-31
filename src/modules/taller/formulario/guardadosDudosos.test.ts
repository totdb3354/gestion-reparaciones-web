import { describe, expect, it } from 'vitest'
import { ConexionError, PermisoError, ReglaNegocioError, SesionDeOtraPestanaError, SesionExpiradaError, StaleDataError } from '@/shared/api/errors'
import { agrupados } from '../test/fabrica'
import { cuerpoGuardarAccion, cuerpoGuardarFila, estadoInicial, reducir, type AccionFormulario, type EstadoFormulario } from './estado'
import { accionEnvioGuardado, cambioTrasElFallo, clasificarFallo, textoCambiosNoGuardados, textoReenvioFallido, type EnvioFila } from './guardadosDudosos'

function aplicar(e: EstadoFormulario, ...acciones: AccionFormulario[]): EstadoFormulario {
  return acciones.reduce(reducir, e)
}
/** Modelo libre (combo sin bloquear) con una batería Nueva y la acción 1 escrita. */
const ESTADO = aplicar(
  estadoInicial({ modo: 'nuevo', idAsignacion: 'A20260916_1', imei: '355400000000111', agrupados: agrupados(), solicitudes: [], incidencia: null, modeloTelefono: null }),
  { tipo: 'CAMBIAR_MODELO', modelo: '13' },
  { tipo: 'ELEGIR', prefijo: 'bat', eleccion: 'nueva' },
  { tipo: 'ANADIR_ACCION' },
  { tipo: 'ESCRIBIR_ACCION', id: 1, texto: 'Limpieza' },
)
const ENVIO: EnvioFila = {
  operacion: 'fila:bat', destino: { tipo: 'fila', prefijo: 'bat' }, nombre: '«Batería»', idAsignacion: 'A20260916_1',
  cuerpo: cuerpoGuardarFila(ESTADO, 'bat', 4), clave: 'k1',
}
const CUERPO_ACCION = cuerpoGuardarAccion(ESTADO, 1, 4)
if (CUERPO_ACCION === null) throw new Error('la acción debería tener cuerpo')
const ENVIO_ACCION: EnvioFila = { ...ENVIO, operacion: 'accion:1', destino: { tipo: 'accion', id: 1 }, nombre: 'la acción «Limpieza»', cuerpo: CUERPO_ACCION }
const bat = (e: EstadoFormulario) => e.filas.find((f) => f.prefijo === 'bat')

describe('guardados dudosos', () => {
  it('clasificarFallo: solo queda en duda lo que pudo escribirse', () => {
    for (const e of [new ConexionError(0, 'corte'), new ConexionError(500, 'x'), new ReglaNegocioError(503, 'x'), new SyntaxError('json'), new StaleDataError(409, 'La operación ya se está procesando')]) {
      expect(clasificarFallo(e)).toBe('dudoso')
    }
    for (const e of [new StaleDataError(409, 'Stock insuficiente'), new ReglaNegocioError(422, 'x')]) expect(clasificarFallo(e)).toBe('rechazado')
    for (const e of [new SesionExpiradaError(401, 'x'), new PermisoError(403, 'x'), new SesionDeOtraPestanaError()]) expect(clasificarFallo(e)).toBe('sinEjecutar')
  })

  it('cambioTrasElFallo en una fila: cantidad, observación, quitarla o cambiar de modelo; volver a lo enviado no es cambio', () => {
    expect(cambioTrasElFallo(ESTADO, ENVIO)).toBe(false)
    const conDos = aplicar(ESTADO, { tipo: 'SUMAR', prefijo: 'bat' })
    expect(cambioTrasElFallo(conDos, ENVIO)).toBe(true)
    expect(cambioTrasElFallo(aplicar(conDos, { tipo: 'RESTAR', prefijo: 'bat' }), ENVIO)).toBe(false)
    expect(cambioTrasElFallo(aplicar(ESTADO, { tipo: 'PONER_OBSERVACION', prefijo: 'bat', texto: 'nota' }), ENVIO)).toBe(true)
    expect(cambioTrasElFallo(aplicar(ESTADO, { tipo: 'VOLVER', prefijo: 'bat' }), ENVIO)).toBe(true)
    expect(cambioTrasElFallo(aplicar(ESTADO, { tipo: 'CAMBIAR_MODELO', modelo: '14' }), ENVIO)).toBe(true)
  })

  it('cambioTrasElFallo: pasarla a solicitud de pieza cuenta aunque la cantidad sea la misma', () => {
    const solicitada = { ...ESTADO, filas: ESTADO.filas.map((f) => (f.prefijo === 'bat' ? { ...f, agotado: { descripcion: null, registrado: false } } : f)) }
    expect(cambioTrasElFallo(solicitada, ENVIO)).toBe(true)
  })

  it('cambioTrasElFallo en una acción: otro texto o quitada', () => {
    expect(cambioTrasElFallo(ESTADO, ENVIO_ACCION)).toBe(false)
    expect(cambioTrasElFallo(aplicar(ESTADO, { tipo: 'ESCRIBIR_ACCION', id: 1, texto: 'Otra' }), ENVIO_ACCION)).toBe(true)
    expect(cambioTrasElFallo(aplicar(ESTADO, { tipo: 'QUITAR_ACCION', id: 1 }), ENVIO_ACCION)).toBe(true)
  })

  it('una fila cambiada vuelve a lo que se guardó, también si se cambió de modelo', () => {
    for (const cambio of [{ tipo: 'SUMAR', prefijo: 'bat' }, { tipo: 'VOLVER', prefijo: 'bat' }, { tipo: 'CAMBIAR_MODELO', modelo: '14' }] satisfies AccionFormulario[]) {
      const e = aplicar(ESTADO, cambio, accionEnvioGuardado(ENVIO, 'R20260916_9', '16/09 09:15', true))
      expect(bat(e)).toMatchObject({ idCom: 101, cantidad: 1, reutilizado: false, eleccion: 'nueva', guardada: { idRep: 'R20260916_9', fecha: '16/09 09:15' } })
      expect(bat(e)?.opciones.some((c) => c.idCom === 101)).toBe(true)
    }
  })

  it('una acción cambiada vuelve al texto que se guardó', () => {
    const e = aplicar(ESTADO, { tipo: 'ESCRIBIR_ACCION', id: 1, texto: 'Otra' }, accionEnvioGuardado(ENVIO_ACCION, 'R20260916_9', '16/09 09:15', true))
    expect(e.otros[0]).toMatchObject({ texto: 'Limpieza', guardada: { idRep: 'R20260916_9' } })
  })

  it('el aviso distingue el rechazo de lo que sigue en duda', () => {
    expect(textoReenvioFallido(ENVIO, new StaleDataError(409, 'Stock insuficiente'))).toBe('No se ha terminado la asignación. No se pudo guardar «Batería»: Stock insuficiente')
    expect(textoReenvioFallido(ENVIO, new ConexionError(0, 'x', 'tiempo de espera agotado'))).toContain('no se sabe si se guardó «Batería» y no se ha podido comprobar (Sin conexión con el servidor: tiempo de espera agotado)')
  })

  it('lo cambiado después del fallo se corrige en el historial con LOGISTICA; sin ella, lo hace logística (1.21.0)', () => {
    const comun = 'Ya consta guardado con los datos del primer intento: «Batería», «Cámara».\nLo que cambiaste después no se ha guardado. '
    expect(textoCambiosNoGuardados(['«Batería»', '«Cámara»'], true)).toBe(`${comun}Si hay que corregirlo, se hace desde el historial.`)
    expect(textoCambiosNoGuardados(['«Batería»', '«Cámara»'], false)).toBe(`${comun}Si hay que corregirlo, díselo a logística.`)
  })
})
