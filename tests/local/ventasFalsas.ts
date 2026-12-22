import type { CatalogoVentas, LineaVentaVista, ListaPedidosVenta, PedidoVentaVista } from '../../src/shared/api/client'
import { fila, imeiValido } from './pedidosFalsos'

// Pedidos de venta del Simulador (fase 2) inventados para las pruebas locales: clientes genéricos, IMEIs sintéticos y Order id
// de ejemplo. Con `escribir` encendido, Pedidos › Simulador son los bloques. Solo tipos de `src/` (Playwright no resuelve `@/`).

const linea = (idFila: number, pedido: string, sku: string, l: Partial<LineaVentaVista> = {}, imei: string | null = null): LineaVentaVista => ({
  fila: fila({ idFila, pedido, sku, imei, canal: 'SIMULADOR', plataforma: 'Simulador', fecha: '2026-12-13', fechaCompra: '2026-12-13', nivel: imei ? 'OK' : null }),
  nota: null, ok: false, okEn: null, pendiente: false, pendienteDesde: null, intentos: 0, ultimoError: null,
  conflictoColumna: null, conflictoHoja: null, conflictoErp: null, avisoPrecio: null, precio: 300, errorVolcado: false,
  idVFila: null, porCrear: false, porBorrar: false, ...l,
})

const pedido = (p: Partial<PedidoVentaVista>): PedidoVentaVista => ({
  orderId: '7000', cliente: 'Cliente Uno SL', fecha: '2026-12-13', origen: 'HOJA', idMarketplace: null, lineaFact: 'X', formaPago: 'Transferencia',
  facturado: false, enEspera: false, nota: null, lineas: [], complementos: [], editable: false, numeroCambiadoDe: null, ...p,
})

/** 9106, creado en el ERP: uno con OK, uno con IMEI, uno sin nada (✎ y ✕), uno por crear y uno por quitar; GLS24 y 12M10 × 2. */
export const PEDIDO_ERP = pedido({
  orderId: '9106', cliente: 'Cliente Dos SL', origen: 'ERP', editable: true,
  lineas: [
    linea(9601, '9106', 'i14256MoradoA', { idVFila: 61, ok: true, precio: 410 }, imeiValido(9601)),
    linea(9602, '9106', 'i13128NegroA', { idVFila: 62, precio: 280 }, imeiValido(9602)),
    linea(9603, '9106', 'i13128AzulB', { idVFila: 63, precio: 255 }),
    linea(9604, '9106', 'iSE64BlancoB', { idVFila: 64, porCrear: true, pendiente: true, pendienteDesde: '2026-12-14T09:58:00', precio: 120 }),
    linea(9605, '9106', 'i12mini64RojoA', { idVFila: 65, porBorrar: true, pendiente: true, pendienteDesde: '2026-12-14T09:58:00', precio: 150 }),
  ],
  complementos: [
    { sku: 'GLS24', cantidad: 1, precio: 5, idVFila: 66, porCrear: false },
    { sku: '12M10', cantidad: 2, precio: 10, idVFila: 67, porCrear: true },
  ],
})

/** 9108, del ERP: al crearlo el 9107 estaba cogido en la hoja. */
const PEDIDO_RENUMERADO = pedido({
  orderId: '9108', numeroCambiadoDe: '9107', cliente: 'Tienda Demo SL', origen: 'ERP', editable: true,
  lineas: [linea(9801, '9108', 'i15esim128NegroA', { idVFila: 81, porCrear: true, pendiente: true })],
})

/** 9105, de un marketplace: sin ✕ ni «Editar…». */
const PEDIDO_MARKETPLACE = pedido({
  orderId: '9105', cliente: 'Marketplace Ejemplo SL', origen: 'MARKETPLACE', idMarketplace: 'mp-ejemplo-0001',
  lineas: [
    linea(9501, '9105', 'i12mini128BlancoA100', { ok: true, precio: 194 }, imeiValido(9501)),
    linea(9502, '9105', 'i13mini128MedianocheA-100', { precio: 217, avisoPrecio: '−11 € de tarifa: precio 217 €, tarifa 228 €' }),
  ],
  complementos: [{ sku: 'GLS24', cantidad: 1, precio: 5, idVFila: null, porCrear: false }],
})

export const LISTA_VENTAS: ListaPedidosVenta = {
  estado: { escribir: true, ultimaLectura: '2026-12-14T09:58:00', ultimaPasadaBuena: '2026-12-14T09:58:00', ultimoError: null, pendientes: 3, pendientesViejas: 0 },
  pedidos: [PEDIDO_RENUMERADO, PEDIDO_ERP, PEDIDO_MARKETPLACE],
}

export const CATALOGO_VENTAS: CatalogoVentas = {
  moviles: ['i13128NegroA', 'i13128AzulB', 'iSE64BlancoB', 'i14256MoradoA'], complementos: ['GLS24', 'GLS72', '12M10'],
  clientes: ['Cliente Dos SL', 'Tienda Demo SL', 'Marketplace Ejemplo SL'],
}
