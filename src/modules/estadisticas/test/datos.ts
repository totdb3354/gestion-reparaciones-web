import type { EstFilaTecnico, EstPeriodo, KpiEst } from '@/shared/api/client'

/** Datos inventados para las pruebas de Estadísticas. */
export function kpi(p: Partial<KpiEst> = {}): KpiEst {
  return {
    telefonos: 0, telefonosTotal: 0, telefonosSoloExtra: 0, telefonosExtra: 0, telefonosApoyo: 0, jornadas: 0, horasOrdinarias: 0,
    puntos: 0, puntosExtra: 0, horasExtra: 0, tecnicosConExtra: 0, diasTrabajados: 0, diasConTrabajo: 0, diasConExtra: 0,
    telPorJornada: null, puntosPorTelefono: null, puntosPorJornada: null, puntosPorHora: null, puntosPorHoraExtra: null, pctPuntosExtra: null,
    ...p,
  }
}

export function periodo(p: Partial<EstPeriodo> = {}): EstPeriodo {
  return {
    id: 'semana:2026-12-07', tipo: 'semana', etiqueta: 'Semana del 7-dic al 13-dic', desde: '2026-12-07', hasta: '2026-12-13',
    enCurso: false, incompleto: false, festivos: [], laborables: 5, minJornadas: 2, ...p,
  }
}

export function fila(p: Partial<EstFilaTecnico> = {}): EstFilaTecnico {
  return { idTec: 1, nombre: 'Técnico A', papel: 'REPARACION', kpi: kpi(), referencia: null, objetivo: null, color: null, cumple: null,
    tendencia: null, ...p }
}
