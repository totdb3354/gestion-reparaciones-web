import { agrupados } from '../../src/modules/taller/test/fabrica'
import { PENDIENTES } from './pendientesFalsos'

// Carga del formulario para las pruebas locales: la primera reparación de PENDIENTES (IMEI sintético, modelo «13») con los SKU
// inventados de la fábrica de pruebas. Con el iPhone 13 salen batería, chasis, LCD, cámara y «Otras acciones».
export const ASIGNACION_FORMULARIO = PENDIENTES.reparaciones[0] as { idRep: string; imei: string }
export const RUTA_FORMULARIO = `/reparaciones/pendientes/reparar/${ASIGNACION_FORMULARIO.idRep}`
export const FORMULARIO = { asignacion: ASIGNACION_FORMULARIO, agrupados: agrupados(), modelo: '13' }
