import { resumen, tecnico } from '../../src/modules/taller/test/fabrica'

// Asignaciones inventadas para las pruebas locales de Asignaciones (escritorio y móvil). IMEIs sintéticos «3500…», nombres genéricos.
export type AsignacionesFalsas = { reparaciones: unknown[]; glass: unknown[]; pulidos: unknown[]; tecnicos: unknown[]; clientes: unknown[] }

export const ASIGNACIONES_FALSAS: AsignacionesFalsas = {
  reparaciones: [
    resumen({ idRep: 'A20261214_31', imei: '350000000000017', modelo: '13', idTec: 1, nombreTecnico: 'Técnico A', cliente: 'CLIENTE DEMO', nombreTecnicoAsigna: 'Logística 1', urgente: true, esSolicitud: 1, tiposSolicitud: 'Pantalla', comentarioAsignacion: 'No enciende tras caída', fechaAsig: '2026-12-14T09:42:00' }),
    resumen({ idRep: 'A20261214_27', imei: '350000000000025', modelo: '14', idTec: 2, nombreTecnico: 'Técnico B', cliente: null, nombreTecnicoAsigna: 'Logística 2', fechaAsig: '2026-12-14T08:15:00' }),
    resumen({ idRep: 'A20261213_112', imei: '350000000000033', modelo: '12', idTec: 3, nombreTecnico: 'Técnico C', cliente: 'OTRO CLIENTE', esIncidencia: true, comentarioAsignacion: 'Revisar también el altavoz', nombreTecnicoAsigna: 'Logística 1', fechaAsig: '2026-12-13T17:20:00' }),
  ],
  glass: [
    resumen({ idRep: 'AG20261214_8', imei: '350000000000058', modelo: '13mini', idTec: 2, nombreTecnico: 'Técnico B', cliente: null, nombreTecnicoAsigna: 'Logística 1', fechaAsig: '2026-12-14T10:02:00' }),
  ],
  pulidos: [
    resumen({ idRep: 'AP20261214_3', imei: '350000000000074', modelo: '12pro', idTec: 4, nombreTecnico: 'Técnico D', cliente: null, nombreTecnicoAsigna: 'Logística 1', fechaAsig: '2026-12-14T07:30:00' }),
  ],
  tecnicos: [
    tecnico({ idTec: 1, nombre: 'Técnico A' }), tecnico({ idTec: 2, nombre: 'Técnico B', esGlass: true }),
    tecnico({ idTec: 3, nombre: 'Técnico C' }), tecnico({ idTec: 4, nombre: 'Técnico D' }),
  ],
  clientes: [
    { idCli: 1, nombre: 'CLIENTE DEMO', activo: true, updatedAt: '2026-09-01T00:00:00' },
    { idCli: 2, nombre: 'OTRO CLIENTE', activo: true, updatedAt: '2026-09-01T00:00:00' },
  ],
}

/** IMEIs nuevos para «Asignar trabajos»: el falso responde modelo «13», ningún cliente y «está en NSYS». */
export const IMEIS_NUEVOS = ['350000000000108', '350000000000116', '350000000000124'] as const
