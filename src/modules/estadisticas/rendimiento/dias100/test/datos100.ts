import type { Dias100, FilaDias100 } from '@/shared/api/client'

/** Datos inventados de «Días al 100 %»: hoy es martes 29/12/2026 y hay fotos desde el 16/11. */

/** Con la racha en curso, que además es su récord, y tres meses de mejor tramo. */
export const TECNICO_A: FilaDias100 = {
  idTec: 1, nombre: 'Técnico A', conObjetivo: true, jornadas: 150,
  racha: { desde: '2026-12-18', hasta: '2026-12-28', dias: 6, corte: null, pctCorte: null },
  ultimoCorte: '2026-12-17',
  mejorRacha: { desde: '2026-12-18', hasta: '2026-12-28', dias: 6, corte: null, pctCorte: null },
  esteMes: { al100: 14, medidos: 18 }, mesAnterior: { al100: 5, medidos: 11 }, mediaMes: 106, mejorDia: { fecha: '2026-12-22', pct: 131 },
  rachas: [
    { desde: '2026-12-18', hasta: '2026-12-28', dias: 6, corte: null, pctCorte: null },
    { desde: '2026-12-14', hasta: '2026-12-16', dias: 3, corte: '2026-12-17', pctCorte: 87 },
    { desde: '2026-12-02', hasta: '2026-12-02', dias: 1, corte: '2026-12-03', pctCorte: 71 },
  ],
  meses: [
    { mes: '2026-10', mejorTramo: 17.2, desde: '2026-08-24', hasta: '2026-09-21', objetivo: 18.4 },
    { mes: '2026-11', mejorTramo: 17.8, desde: '2026-10-06', hasta: '2026-10-30', objetivo: 18.7 },
    { mes: '2026-12', mejorTramo: 17.8, desde: '2026-10-06', hasta: '2026-10-30', objetivo: 18.9 },
  ],
  dias: [{ fecha: '2026-12-28', resultado: 'SUMA', pct: 118 }],
}

/** Sin racha en curso y con un solo mes de mejor tramo. */
export const TECNICO_B: FilaDias100 = {
  idTec: 2, nombre: 'Técnico B', conObjetivo: true, jornadas: 34,
  racha: null, ultimoCorte: '2026-12-28',
  mejorRacha: { desde: '2026-11-17', hasta: '2026-11-20', dias: 4, corte: '2026-11-23', pctCorte: 64 },
  esteMes: { al100: 3, medidos: 18 }, mesAnterior: { al100: 7, medidos: 11 }, mediaMes: 88, mejorDia: { fecha: '2026-11-19', pct: 118 },
  rachas: [
    { desde: '2026-12-10', hasta: '2026-12-10', dias: 1, corte: '2026-12-11', pctCorte: 92 },
    { desde: '2026-11-17', hasta: '2026-11-20', dias: 4, corte: '2026-11-23', pctCorte: 64 },
  ],
  meses: [{ mes: '2026-12', mejorTramo: 14.9, desde: '2026-11-02', hasta: '2026-11-27', objetivo: 15.6 }],
  dias: [{ fecha: '2026-12-28', resultado: 'CORTA', pct: 82 }],
}

/** Sin objetivo todavía: nada medido. */
export const TECNICO_C: FilaDias100 = {
  idTec: 3, nombre: 'Técnico C', conObjetivo: false, jornadas: 11.6,
  racha: null, ultimoCorte: null, mejorRacha: null,
  esteMes: { al100: 0, medidos: 0 }, mesAnterior: { al100: 0, medidos: 0 }, mediaMes: null, mejorDia: null,
  rachas: [], meses: [], dias: [{ fecha: '2026-12-28', resultado: 'SIN_OBJETIVO', pct: null }],
}

/** Desordenados a propósito: la pantalla los pone de la A a la Z. */
export const DATOS_100: Dias100 = {
  hoy: '2026-12-29', desde: '2026-11-16', mes: '2026-12', mesActual: '2026-12', jornadasTramo: 20,
  festivos: ['2026-12-08', '2026-12-25'], tecnicos: [TECNICO_B, TECNICO_C, TECNICO_A],
}

const sinFotos = (t: FilaDias100): FilaDias100 => ({
  ...t, racha: null, ultimoCorte: null, mejorRacha: null, esteMes: { al100: 0, medidos: 0 }, mesAnterior: { al100: 0, medidos: 0 },
  mediaMes: null, mejorDia: null, rachas: [], dias: [],
})

/** El día de la instalación: sin fotos, pero con el mejor tramo ya calculado. */
export const PRIMER_DIA: Dias100 = { ...DATOS_100, desde: null, tecnicos: DATOS_100.tecnicos.map(sinFotos) }
