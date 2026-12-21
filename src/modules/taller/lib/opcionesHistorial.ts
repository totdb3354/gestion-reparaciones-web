import type { ReparacionResumen } from '@/shared/api/client'
import { tipoDe } from '@/shared/lib/tipoTrabajo'

export type ClaveOpcionHistorial = 'editar' | 'borrar' | 'corregirCliente' | 'anadirIncidencia' | 'cancelarIncidencia'
/** `grupo`: en el menú del escritorio, las del trabajo van antes de «Copiar celda» y las de la incidencia, después. */
export type OpcionHistorial = { clave: ClaveOpcionHistorial; texto: string; grupo: 'trabajo' | 'incidencia' }

/** Las acciones de un trabajo del Historial y del detalle de IMEIs, en el orden del menú. Las usan el clic derecho del escritorio
 *  (`MenuHistorial`) y la hoja «⋯» del móvil, para que nunca se separen (como `opcionesPendiente`, 1.9.0). Editar, solo filas R y G;
 *  Corregir cliente, con el trabajo cerrado y si se puede (supertécnico y administrador); sin permisos de edición, solo eso. */
export function opcionesHistorial(rep: ReparacionResumen, puedeEditar: boolean, puedeCorregirCliente: boolean): OpcionHistorial[] {
  const corregir = puedeCorregirCliente && !!rep.fechaFin
  const opciones: OpcionHistorial[] = []
  if (!puedeEditar) {
    if (corregir) opciones.push({ clave: 'corregirCliente', texto: 'Corregir cliente', grupo: 'trabajo' })
    return opciones
  }
  const tipo = tipoDe(rep.idRep)
  if (tipo === 'REPARACION' || tipo === 'GLASS') opciones.push({ clave: 'editar', texto: 'Editar', grupo: 'trabajo' })
  opciones.push({ clave: 'borrar', texto: 'Borrar', grupo: 'trabajo' })
  if (corregir) opciones.push({ clave: 'corregirCliente', texto: 'Corregir cliente', grupo: 'trabajo' })
  if (!rep.esIncidencia) opciones.push({ clave: 'anadirIncidencia', texto: 'Añadir incidencia', grupo: 'incidencia' })
  if (rep.esIncidencia && !rep.esResuelto) opciones.push({ clave: 'cancelarIncidencia', texto: 'Cancelar incidencia', grupo: 'incidencia' })
  return opciones
}
