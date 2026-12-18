import type { Page } from '@playwright/test'
import { fila, kpi, periodo } from '../../src/modules/estadisticas/test/datos'

// Datos inventados de Estadísticas › Rendimiento para las pruebas locales (nombres «Técnico A»…, cifras sin relación con la empresa).

const NOMBRES = ['Técnico A', 'Técnico B', 'Técnico C', 'Técnico D', 'Técnico E']
const ocho = (base: number) => Array.from({ length: 8 }, (_, i) => base + ((i * 7) % 5) - 2)
const tec = (i: number, p: Partial<ReturnType<typeof fila>> = {}) => fila({
  idTec: i + 1, nombre: NOMBRES[i],
  kpi: kpi({ telefonos: 40 + i * 3, telefonosTotal: 45 + i * 3, telefonosExtra: 5, jornadas: 4 + i * 0.25, puntos: 70 + i * 4, puntosExtra: 9, horasExtra: 3.5,
    telPorJornada: 9.5 - i * 0.3, puntosPorTelefono: 1.6 + i * 0.05, puntosPorJornada: 17 - i, puntosPorHoraExtra: 2.1 }),
  referencia: kpi({ jornadas: 24, puntosPorJornada: 16.5, telPorJornada: 9.2 }),
  objetivo: { nivel: 16, resto: 17, objetivo: 16.5, mantener: false },
  color: i % 2 ? 'malo' : 'bueno', cumple: i % 2 === 0, tendencia: ocho(16), ...p,
})
const GRUPO = (id: string, nombre: string, desde: number, hasta: number) => ({
  id, nombre, total: kpi({ telefonos: 160, jornadas: 17, puntosPorJornada: 16.2, telPorJornada: 9.4 }), referencia: kpi(), tendencia: ocho(16),
  tecnicos: NOMBRES.slice(desde, hasta).map((_, k) => tec(desde + k)),
})
const GRUPOS = [GRUPO('grupo:reparacion', 'Reparación (batería, chasis y posventa)', 0, 3), GRUPO('grupo:cristal', 'Línea de cristal', 3, 5)]
const TALLER = kpi({ telefonosTotal: 356, telefonos: 330, telefonosExtra: 26, telefonosSoloExtra: 20, telefonosApoyo: 5, jornadas: 32, diasTrabajados: 5, diasConTrabajo: 5,
  puntos: 480, puntosExtra: 70, horasExtra: 30, puntosPorJornada: 15.1, telPorJornada: 9.7, puntosPorTelefono: 1.55, puntosPorHoraExtra: 2.3, puntosPorHora: 1.9, pctPuntosExtra: 13 })
const APOYO = [fila({ idTec: 9, nombre: 'Apoyo Y', papel: 'APOYO', kpi: kpi({ telefonosTotal: 5, puntos: 6 }) })]
const ETIQUETAS = ['2-nov', '9-nov', '16-nov', '23-nov', '30-nov', '7-dic', '14-dic', '21-dic']
const cat = (c: Record<string, number>) => ({ Chasis: 0, Batería: 0, Cristal: 0, Pantalla: 0, 'Otras piezas': 0, 'Tareas con comentario': 0, Pulido: 0, 'Abrir y cerrar': 0, Láser: 0, ...c })

export const PERIODOS = {
  calculadoA: '12:40',
  dias: [periodo({ id: 'dia:2026-12-14', tipo: 'dia', etiqueta: 'Hoy, lunes 14 de diciembre', desde: '2026-12-14', hasta: '2026-12-14', enCurso: true, minJornadas: 0.5 }),
         periodo({ id: 'dia:2026-12-11', tipo: 'dia', etiqueta: 'Viernes 11 de diciembre', desde: '2026-12-11', hasta: '2026-12-11', minJornadas: 0.5 })],
  otros: [periodo({ id: 'ult7', tipo: 'ult7', etiqueta: 'Últimos 7 días (8-dic a 14-dic)' }),
          periodo({ id: 'semana:2026-12-07', tipo: 'semana', festivos: [{ fecha: '2026-12-08', nombre: 'Festivo de prueba' }], laborables: 4 }),
          periodo({ id: 'ult6m', tipo: 'ult6m', etiqueta: 'Últimos 6 meses (26 semanas)' })],
}

export const DIA = {
  dia: PERIODOS.dias[0], hoy: true, hasta: '12:40', calculadoA: '12:40', diasReferencia: 7, taller: TALLER,
  referencia: kpi({ telefonosTotal: 266, telefonosExtra: 20, diasConTrabajo: 7, diasConExtra: 3, jornadas: 23.8, puntosPorJornada: 14.9, telPorJornada: 9.4 }),
  grupos: GRUPOS, apoyo: APOYO, sinTrabajo: ['Técnico F'], festivosDespues: [], revisar: [],
}

export const EQUIPO = {
  periodo: PERIODOS.otros[0], anterior: periodo({ id: 'ult7a' }), calculadoA: '12:40', taller: TALLER,
  tallerAnterior: kpi({ telefonosTotal: 340, diasTrabajados: 5, puntosPorJornada: 15 }), taller6m: kpi({ puntosPorJornada: 15 }),
  destacable: [{ tono: 'mal', nombre: 'Técnico B', texto: '12,0 puntos por jornada, un 25 % por debajo de sus 6 meses (16,0).' },
               { tono: 'bien', nombre: 'Técnico A', texto: '19,0 puntos por jornada, un 10 % por encima de sus 6 meses (17,3).' }],
  grupos: GRUPOS, apoyo: APOYO,
  evolucion: { agrupacion: 'semana', etiquetas: ETIQUETAS, series: NOMBRES.map((nombre, i) => ({ nombre, valores: ocho(15 + i) })) }, revisar: [],
}

export const PRODUCTIVIDAD = {
  periodo: PERIODOS.otros[0], anterior: null, calculadoA: '12:40', taller: TALLER, tallerAnterior: null, taller6m: kpi({ puntosPorJornada: 15 }),
  grupos: GRUPOS,
  composicion: [...NOMBRES.map((nombre, i) => ({ ambitoId: `tec:${i + 1}`, nombre, media: false, total: 17,
    porCategoria: cat({ Chasis: 5 + i, Batería: 8, Pantalla: 2, Pulido: 0.5, 'Abrir y cerrar': 1.5 - i * 0.2 }) })),
    { ambitoId: 'grupo:reparacion', nombre: 'Reparación (batería, chasis y posventa)', media: true, total: 16.9, porCategoria: cat({ Chasis: 5, Batería: 9, Pantalla: 2.9 }) }],
  horasExtra: NOMBRES.slice(0, 3).map((nombre, i) => ({ idTec: i + 1, nombre, apoyo: false,
    kpi: kpi({ horasExtra: 6.9, telefonosExtra: 9, puntosExtra: 14.5, puntosPorHoraExtra: 2.1, puntosPorHora: 2.3 }) })),
  ritmo: {
    curva: Array.from({ length: 20 }, (_, i) => ({ hora: `${String(8 + Math.floor((i + 1) / 2)).padStart(2, '0')}:${i % 2 ? '00' : '30'}`, puntosPorHora: 2 - i * 0.03, horasPresencia: 30 })),
    taller: { idTec: null, nombre: 'Todo el taller', fiable: true, motivo: '', manana: 2.04, mediodia: 1.95, tarde: 1.49, tardeFrenteManana: -27, dias: 60 },
    tecnicos: NOMBRES.map((nombre, i) => ({ idTec: i + 1, nombre, fiable: i !== 1, motivo: i === 1 ? 'cierra por tandas' : '',
      manana: i === 1 ? null : 2.2, mediodia: i === 1 ? null : 2.1, tarde: i === 1 ? null : 2.1, tardeFrenteManana: i === 1 ? null : -5, dias: 28 })),
    meses: [{ mes: 'oct-26', manana: 2.1, tarde: 1.6, tardeFrenteManana: -24, dias: 20 }],
    ultimaTaller: { idTec: null, nombre: 'Todo el taller', ultimaMediana: '17:14', pctSinCierreDesde1700: 33, pctSinCierreDesde1730: 68, puntosHora1718: 1.02, puntosHora173018: 0.41, frenteManana: -50, dias: 20 },
    ultimaTecnicos: NOMBRES.slice(0, 3).map((nombre, i) => ({ idTec: i + 1, nombre, ultimaMediana: '17:30', pctSinCierreDesde1700: 40, pctSinCierreDesde1730: 60, puntosHora1718: 1, puntosHora173018: 0.4, frenteManana: -45, dias: 18 })),
  },
  evolucionRitmo: { agrupacion: 'semana', etiquetas: ETIQUETAS, series: [{ nombre: 'Puntos por jornada', valores: ocho(15) }, { nombre: 'Teléfonos por jornada', valores: ocho(10) }] },
  revisar: [],
}

export const METODO = {
  calculadoA: '12:40', datosDesde: '2026-06-11', ultimoCierre: '14/12/2026 12:31',
  controles: [{ estado: 'REVISAR', control: 'Técnicos con muchos menos días de lo normal en la última semana', valor: '1', umbral: '0', detalle: 'Técnico B: 0 días (lo normal, 5).' },
              { estado: 'OK', control: 'Líneas duplicadas quitadas', valor: '14', umbral: 'informativo', detalle: '' }],
  objetivos: NOMBRES.map((nombre, i) => ({ idTec: i + 1, nombre, grupo: i < 3 ? 'reparacion' : 'cristal', papel: i < 3 ? 'REPARACION' : 'CRISTAL',
    objetivo: { nivel: 15, resto: 17, objetivo: 16, mantener: false } })),
  calibracion: [{ tarea: 'Batería', puntos: 1, estandarMin: 15, medidoMin: 20, desviacionPct: 33.3, base: '4 técnicos', porUnidades: false },
                { tarea: 'otro', puntos: 0.75, estandarMin: 11, medidoMin: 12, desviacionPct: 8, base: '4 técnicos', porUnidades: false }],
  anotacion: NOMBRES.slice(0, 3).map((nombre, i) => ({ ambitoId: `tec:${i + 1}`, nombre, media: false, telefonos: 120, lineasPorTelefono: 1.5, pctTareaComentada: 30, pctLavado: 6,
    lavadoFrenteEsperado: 1, abrirCerrarPor100: 7, pctOtroSinComentario: 2 })),
  proximosFestivos: [{ fecha: '2026-12-25', nombre: 'Natividad del Senor' }],
}

const VALORES = Object.entries({ bateria: 1, chasis: 3, pantalla: 1.5, glass: 0.625, marco: 0.625, puerto_carga: 1.5, camara: 0.7, face_id: 1,
  digitalizador: 1, tapa: 1, otro: 0.75, pulido: 0.75, laser: 0.25, abrir: 0.375, cerrar: 0.375, revision: 0.2, comb_segunda: 0.5,
  comb_bateria_chasis: 0.25, comb_tope_otro: 1.5, comb_tope_telefono: 4, union_dias: 3 }).map(([clave, puntos]) => ({ clave, puntos }))

/** Va DESPUÉS de prepararApiFalsa (la última ruta registrada gana). */
export async function prepararEstadisticasFalsas(page: Page) {
  await page.route((u) => u.pathname.startsWith('/api/estadisticas/') || u.pathname === '/api/valores-dificultad', (route) => {
    const ruta = new URL(route.request().url()).pathname
    const cuerpo: Record<string, unknown> = {
      '/api/estadisticas/periodos': PERIODOS, '/api/estadisticas/dia': DIA, '/api/estadisticas/equipo': EQUIPO,
      '/api/estadisticas/productividad': PRODUCTIVIDAD, '/api/estadisticas/metodo': METODO, '/api/valores-dificultad': VALORES,
    }
    return ruta in cuerpo ? route.fulfill({ json: cuerpo[ruta] }) : route.fulfill({ status: 404, json: {} })
  })
}
