import type { ReparacionResumen } from '@/shared/api/client'
import { textoForzado } from '@/shared/lib/csv'
import { formatear } from '@/shared/lib/fechas'
import { TIPO_TRABAJO, tipoDe } from '@/shared/lib/tipoTrabajo'
import { textoCsvEntrega } from '../lib/entregaGlass'
import { nombreTrabajo } from '../lib/modelos'

/** Calco de ReparacionControllerSuperTecnico.exportarCSV con la tabla de asignaciones visible (hotfix 0.16.3, :1170-1186):
 *  fichero `reparaciones_pendientes`, las filas visibles tras los filtros y estas 16 columnas: las 14 del JavaFX (spec SP6 §6.5,
 *  G7) y, desde la 0.9.21, «Capacidad» y «Color» de NSYS detrás de «Modelo» (spec «Descripción completa donde pone «Modelo»»).
 *  Desde la 0.9.24, «Modelo» lleva «eSIM» detrás si NSYS lo dice («iPhone 14 eSIM»). */
export const NOMBRE_CSV_ASIGNACIONES = 'reparaciones_pendientes'

export const CABECERAS_ASIGNACIONES = [
  'ID', 'Tipo', 'Técnico', 'IMEI', 'Modelo', 'Capacidad', 'Color', 'Fecha asignación', 'Comentario', 'Cliente', 'Asignado por',
  'Urgente', 'Chasis', 'Por cerrar', 'Entregado', 'En espera de pieza',
]

const siNo = (valor: boolean) => (valor ? 'Sí' : 'No')

/** Mismo criterio que CargaTecnicos.enEsperaDePieza: solicitud activa y aún no recibida (gestionada y con stock). */
function enEsperaDePieza(r: ReparacionResumen): boolean {
  return r.esSolicitud > 0 && !(r.estadoSolicitud === 'GESTIONADA' && r.stockSolicitud > 0)
}

/** Calco de filaAsignacion (hotfix 0.16.3, :1242-1266). */
export function filaAsignacionCsv(r: ReparacionResumen): string[] {
  return [
    r.idRep,
    TIPO_TRABAJO[tipoDe(r.idRep)].etiqueta,
    r.nombreTecnico ?? '',
    textoForzado(r.imei),
    nombreTrabajo(r),
    r.capacidad ?? '',
    r.color ?? '',
    formatear(r.fechaAsig, 'dd/MM/yyyy HH:mm'),
    r.comentarioAsignacion ?? '',
    r.cliente ?? '',
    r.nombreTecnicoAsigna ?? '—',
    siNo(r.urgente),
    // 1.7.0: una glass puede llevar la marca de chasis dormida (de cuando era reparación): no cuenta, no se exporta.
    siNo(r.esChasis && tipoDe(r.idRep) === 'REPARACION'),
    siNo(r.porCerrar),
    textoCsvEntrega(r),
    siNo(enEsperaDePieza(r)),
  ]
}
