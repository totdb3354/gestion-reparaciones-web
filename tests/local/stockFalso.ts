import type { FilaAltaNsys, FilaCajaNsys, FilaColorNsys, FilaGradoNsys, FilaRevisarNsys, MovilStock, PorQueTaller } from '../../src/shared/api/client'
import { fichaMovil, resumen } from '../../src/modules/taller/test/fabrica'

// Stock de teléfonos inventado para las pruebas locales (IMEIs sintéticos «3500…», nombres genéricos). iPhone 13 de 128 GB y de
// 256 GB en varios colores y grados, un reservado (de pedido) y uno que no cuenta; un iPhone 14. Rosa 128 y Morado 256 solo tienen
// «n/a» (salen en «Revisar sin grado») y Verde 128 solo un B (sale en «Subir B a A").
const movil = (p: Partial<MovilStock>): MovilStock => ({
  imeiSn: '350000000000101', lote: 'BT-9001', modelo: '13', modeloMaestro: '13', capacidad: '128GB', color: 'Azul', grado: 'A',
  bateriaNueva: false, esEsim: false, sku: 'i13128AzulA', ubicacion: 'Caja · Listos', estado: 'STOCK', dias: 6, trabajos: [],
  colorNsys: null, gradoNsys: null, skuNsys: null, reserva: null, ...p,
})

export const IMEI_DETALLE = '350000000000101'

const MOVILES: MovilStock[] = [
  movil({ imeiSn: IMEI_DETALLE, dias: 2 }),
  movil({ imeiSn: '350000000000102', bateriaNueva: true, sku: 'i13128AzulA100', dias: 5 }),
  movil({ imeiSn: '350000000000103', color: 'Verde', grado: 'B', sku: 'i13128VerdeB', dias: 9 }),
  movil({ imeiSn: '350000000000104', color: 'Blanco', sku: 'i13128BlancoA', dias: 1 }),
  movil({ imeiSn: '350000000000105', color: 'Rosa', grado: 'n/a', sku: null, ubicacion: 'En revisión', dias: 4 }),
  movil({ imeiSn: '350000000000106', capacidad: '256GB', color: 'Negro', grado: 'A-', sku: 'i13256NegroA-', dias: 12 }),
  movil({ imeiSn: '350000000000107', capacidad: '256GB', color: 'Morado', grado: 'n/a', sku: null, dias: 3 }),
  movil({ imeiSn: '350000000000108', grado: 'n/a', sku: 'i13128AzulNA', ubicacion: 'Caja 7', estado: 'DE_PEDIDO', dias: 11,
    reserva: { pedido: '10482', cliente: 'CLIENTE DEMO', canal: 'PARTICULARES', desde: '2026-12-10T09:14:00', aviso: null } }),
  movil({ imeiSn: '350000000000109', grado: 'B', sku: 'i13128AzulB', ubicacion: 'Esperando pieza', estado: 'NO_CUENTA', dias: 9 }),
  movil({ imeiSn: '350000000000110', modelo: '14', modeloMaestro: '14', color: 'Medianoche', sku: 'i14128MedianocheA', dias: 7 }),
]

const porQue = (p: Partial<PorQueTaller>): PorQueTaller => ({ dato: 'GRADO', origen: 'MANO', usuario: 'Técnico 1', motivo: 'batería nueva', idRep: null, ...p })
const SIN_MARCAS = { hechoPor: null, hechoEn: null, hechoVolvio: null } as const
const SIN_VUELTA = { vendidoEn: null, bajaEn: null, vueltoDesde: null, ignoradoAntesPor: null, ignoradoAntesEn: null } as const

const COLOR: FilaColorNsys = {
  imeiSn: '350000000000201', modelo: '13', modeloMaestro: '13', capacidad: '128GB', colorDe: 'Blue', colorA: '(PRODUCT)RED',
  productoNsys: 'Apple iPhone 13 128GB Blue', gradoNsys: 'B', ponerProducto: 'Apple iPhone 13 128GB (PRODUCT)RED', compruebalo: false,
  tambienGrado: false, porQue: [porQue({ dato: 'COLOR', origen: 'REPARACION', idRep: 'R20261210_12', usuario: 'Técnico B', motivo: 'chasis nuevo' })],
  desde: '2026-12-10T10:12:00', ...SIN_MARCAS, ...SIN_VUELTA, esEsim: false, caja: 'CAJA LISTOS',
}
const GRADO: FilaGradoNsys = {
  imeiSn: '350000000000202', modelo: '14', modeloMaestro: '14', capacidad: '256GB', gradoDe: 'A', gradoA: 'A100',
  productoNsys: 'Apple iPhone 14 256GB Midnight', conColor: false,
  porQue: [porQue({ origen: 'REPARACION', idRep: 'R20261211_31', usuario: 'Técnico B', motivo: 'batería nueva' })],
  desde: '2026-12-11T12:40:00', ...SIN_MARCAS, ...SIN_VUELTA, esEsim: false,
}
const ALTA: FilaAltaNsys = {
  imeiSn: '350000000000203', modelo: '14', ultimoTrabajo: 'R20261206_57', categoria: 'REPARACION', abierto: false, tecnico: 'Técnico B',
  cliente: 'CLIENTE DEMO', trabajos: 2, desde: '2026-12-06T09:00:00', ...SIN_MARCAS, descartadoAntesPor: null, descartadoAntesEn: null,
  descartadoAntesMotivo: null,
}
const REVISAR: FilaRevisarNsys = {
  idAviso: 1, imeiSn: '350000000000204', modelo: '14', modeloMaestro: '14', capacidad: '512GB', tipo: 'SIN_COLOR', causa: null, dato: 'COLOR',
  de: 'chasis-amarillo', a: null, motivo: 'chasis nuevo', idRep: 'R20261212_2', usuario: 'Técnico C', fecha: '2026-12-12T11:14:00',
  vendidoEn: null, bajaEn: null, vueltoDesde: null, esEsim: false, ignoradoAntesPor: null, ignoradoAntesEn: null,
}
const CAJA: FilaCajaNsys = {
  imeiSn: '350000000000205', modelo: '12', modeloMaestro: '12', capacidad: '64GB', esEsim: false, color: 'Negro', grado: 'F', gradoNsys: null,
  caja: 'CAJA REP. OFICINA', ubicacion: 'Caja · Reparación', cajaQueToca: 'CF021',
}

const TRABAJO = { imei: IMEI_DETALLE, modelo: '13', cliente: 'CLIENTE DEMO', nombreTecnicoAsigna: 'Logística 1' }

export type StockFalso = { moviles: unknown[]; tarjetas: unknown; ficha: unknown; trabajos: { reparaciones: unknown[]; glass: unknown[]; pulidos: unknown[] } }

export const STOCK_FALSO: StockFalso = {
  moviles: MOVILES,
  tarjetas: { color: [COLOR], grado: [GRADO], altas: [ALTA], revisar: [REVISAR], descartadas: [], sinGrado: [], ignorados: [], cajas: [CAJA] },
  ficha: fichaMovil({ imeiSn: IMEI_DETALLE, modelo: '13', modeloMaestro: '13', color: 'Azul', grado: 'A', bateriaNueva: false, gradoAnterior: null,
    sku: 'i13128AzulA', estado: 'STOCK', dias: 2 }),
  trabajos: {
    reparaciones: [
      resumen({ ...TRABAJO, idRep: 'R20261210_4', nombreTecnico: 'Técnico A', fechaAsig: '2026-12-10T09:00:00', fechaFin: '2026-12-10T12:30:00',
        tipoComponente: 'bateria-13', observaciones: 'Batería al 79 %' }),
      resumen({ ...TRABAJO, idRep: 'R20261212_9', nombreTecnico: 'Técnico B', fechaAsig: '2026-12-12T10:00:00', fechaFin: '2026-12-12T11:00:00',
        tipoComponente: 'pantalla-13', esIncidencia: true, incidencia: 'No carga', idRepAnterior: 'R20261210_4' }),
    ],
    glass: [resumen({ ...TRABAJO, idRep: 'G20261211_2', nombreTecnico: 'Técnico C', fechaAsig: '2026-12-11T08:00:00', fechaFin: '2026-12-11T09:15:00',
      tipoComponente: 'glass-13', esReutilizado: true })],
    pulidos: [],
  },
}
