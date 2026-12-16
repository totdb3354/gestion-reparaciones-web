import { glass, normal, resumen } from '../../src/modules/taller/test/fabrica'

// Pendientes inventados para las pruebas locales (escritorio y móvil). IMEIs sintéticos «3500…», nombres genéricos.
export const PENDIENTES = {
  reparaciones: [
    resumen({ idRep: 'A20261214_31', imei: '350000000000017', modelo: '13', cliente: 'CLIENTE DEMO', nombreTecnicoAsigna: 'Logística 1', urgente: true, esSolicitud: 1, tiposSolicitud: 'Pantalla', comentarioAsignacion: 'No enciende tras caída', fechaAsig: '2026-12-14T09:42:00' }),
    resumen({ idRep: 'A20261214_27', imei: '350000000000025', modelo: '14', cliente: null, nombreTecnicoAsigna: 'Logística 2', fechaAsig: '2026-12-14T08:15:00' }),
    resumen({ idRep: 'A20261213_112', imei: '350000000000033', modelo: '12', cliente: 'OTRO CLIENTE', nombreTecnicoAsigna: 'Logística 1', esIncidencia: true, comentarioAsignacion: 'Revisar también el altavoz', fechaAsig: '2026-12-13T17:20:00' }),
    { ...normal(true, null), idRep: 'A20261213_95', imei: '350000000000041', modelo: '15', porCerrar: true, nombreTecnicoAsigna: 'Logística 2', fechaAsig: '2026-12-13T11:05:00' },
  ],
  glass: [
    { ...glass(null), idRep: 'AG20261214_8', imei: '350000000000058', modelo: '13mini', nombreTecnicoAsigna: 'Logística 1', fechaAsig: '2026-12-14T10:02:00' },
    { ...glass('2026-12-13T16:40:00'), idRep: 'AG20261213_41', imei: '350000000000066', modelo: '14pro', comentarioAsignacion: 'Marco rayado', nombreTecnicoAsigna: 'Logística 2', fechaAsig: '2026-12-13T15:40:00' },
  ],
  pulidos: [
    resumen({ idRep: 'AP20261214_3', imei: '350000000000074', modelo: '12pro', cliente: null, nombreTecnicoAsigna: 'Logística 1', fechaAsig: '2026-12-14T07:30:00' }),
    resumen({ idRep: 'AP20261214_2', imei: '350000000000082', modelo: '13', cliente: null, nombreTecnicoAsigna: 'Logística 1', fechaAsig: '2026-12-14T07:29:00' }),
    resumen({ idRep: 'AP20261213_19', imei: '350000000000090', modelo: '11', cliente: null, nombreTecnicoAsigna: 'Logística 2', comentarioAsignacion: 'Solo la tapa', fechaAsig: '2026-12-13T18:11:00' }),
  ],
}
