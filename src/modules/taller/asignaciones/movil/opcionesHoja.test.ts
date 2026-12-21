import { describe, expect, it } from 'vitest'
import { resumen } from '../../test/fabrica'
import { opcionesHojaAsignacion } from './opcionesHoja'

const textos = (idRep: string, extra = {}, soloLectura = false) =>
  opcionesHojaAsignacion(resumen({ idRep, ...extra }), soloLectura).map((o) => o.texto)

describe('opciones del «⋯» de una asignación (móvil)', () => {
  it('reparación: tipo, editores, urgente, chasis, copiar y borrar, en ese orden', () => {
    expect(textos('A20261214_1')).toEqual(['Cambiar a glass', 'Editar comentario', 'Editar cliente', 'Marcar urgente', 'Marcar chasis', 'Copiar IMEI', 'Borrar asignación'])
  })
  it('los interruptores dicen lo contrario de lo que hay', () => {
    expect(textos('A20261214_1', { urgente: true, esChasis: true })).toContain('Quitar urgente')
    expect(textos('A20261214_1', { urgente: true, esChasis: true })).toContain('Quitar chasis')
  })
  it('glass: «Cambiar a reparación» y sin chasis', () => {
    expect(textos('AG20261214_1')).toEqual(['Cambiar a reparación', 'Editar comentario', 'Editar cliente', 'Marcar urgente', 'Copiar IMEI', 'Borrar asignación'])
  })
  it('pulido: sin tipo, sin urgente ni chasis, con «Editar modelo»', () => {
    expect(textos('AP20261214_1')).toEqual(['Editar comentario', 'Editar modelo', 'Editar cliente', 'Copiar IMEI', 'Borrar asignación'])
  })
  it('solo lectura: solo copiar', () => {
    expect(textos('A20261214_1', {}, true)).toEqual(['Copiar IMEI'])
  })
  it('borrar va en rojo', () => {
    expect(opcionesHojaAsignacion(resumen({ idRep: 'A1' }), false).find((o) => o.clave === 'borrar')?.peligro).toBe(true)
  })
})
