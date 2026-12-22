import type { EstadoVolcadoVista, LineaVentaVista, ListaPedidosVenta, PedidoVentaVista } from '@/shared/api/client'
import type { FilaVista } from '@/shared/api/client'
import { fila } from './fabrica'

/** Datos inventados de la vista Simulador (fase 2): ni clientes ni IMEI reales. */

/** Una línea de un pedido de venta: móvil del Simulador, sin IMEI, que el ERP sigue (editable). */
export function linea(f: Partial<FilaVista> = {}, l: Partial<Omit<LineaVentaVista, 'fila'>> = {}): LineaVentaVista {
  return {
    fila: fila({ canal: 'SIMULADOR', plataforma: 'Simulador', fecha: '2026-12-14', ...f }),
    nota: null, ok: false, okEn: null, pendiente: false, pendienteDesde: null, intentos: 0, ultimoError: null,
    conflictoColumna: null, conflictoHoja: null, conflictoErp: null, avisoPrecio: null, precio: 300, errorVolcado: false, idVFila: null, porCrear: false, porBorrar: false, avisoHoja: null, ...l,
  }
}

export function pedidoVenta(p: Partial<PedidoVentaVista> = {}): PedidoVentaVista {
  return {
    orderId: '7000', cliente: 'Cliente Uno SL', fecha: '2026-12-14', origen: 'HOJA', idMarketplace: null, lineaFact: 'X', formaPago: 'Transferencia',
    facturado: false, enEspera: false, nota: null, lineas: [], complementos: [], editable: false, numeroCambiadoDe: null, ...p,
  }
}

export function estadoVolcado(e: Partial<EstadoVolcadoVista> = {}): EstadoVolcadoVista {
  return { escribir: true, ultimaLectura: '2026-12-15T10:58:00', ultimaPasadaBuena: '2026-12-15T10:58:00', ultimoError: null, pendientes: 0, pendientesViejas: 0, ...e }
}

/** 6605 (marketplace): uno con IMEI y OK, uno con aviso de precio en contra y reservado, uno con nota, uno pendiente de volcar y uno
 *  sin stock; y el GLS24 de complemento. */
export const P6605 = pedidoVenta({
  orderId: '6605', cliente: 'Marketplace B2B SL', fecha: '2026-12-14', origen: 'MARKETPLACE', idMarketplace: 'mp-ejemplo-0001',
  lineas: [
    linea({ idFila: 101, pedido: '6605', sku: 'i12mini128BlancoA100', imei: '350000000006101' }, { ok: true, precio: 194 }),
    linea({ idFila: 102, pedido: '6605', sku: 'i13mini128MedianocheA-100', imeiReservado: '350000000006102' },
      { precio: 217, avisoPrecio: '−11 € de tarifa: precio 217 €, tarifa 228 €' }),
    linea({ idFila: 103, pedido: '6605', sku: 'i14Plus128AzulA-100' }, { nota: 'Llega 29' }),
    linea({ idFila: 104, pedido: '6605', sku: 'i15esim512VerdeA', imei: '350000000006104' },
      { pendiente: true, pendienteDesde: '2026-12-15T10:50:00', intentos: 2, ultimoError: 'Google no responde' }),
    linea({ idFila: 105, pedido: '6605', sku: 'i16esim128NegroA100' }, { precio: 575, avisoPrecio: '+15 € de tarifa' }),
  ],
  complementos: [{ sku: 'GLS24', cantidad: 1, precio: 5, idVFila: null, porCrear: false, porBorrar: false, avisoHoja: null }],
})

/** 6602 (web): una línea en conflicto (el IMEI cambió en la hoja). */
export const P6602 = pedidoVenta({
  orderId: '6602', cliente: 'Cliente Web SL', fecha: '2026-12-12', origen: 'WEB',
  lineas: [
    linea({ idFila: 201, pedido: '6602', sku: 'i13128RosaA100', imei: '350000000006201' },
      { conflictoColumna: 'L', conflictoErp: '350000000006201', conflictoHoja: '350000000006202' }),
  ],
})

/** 6603 (del ERP, en espera): una línea que el ERP no sigue sin IMEI, otra con IMEI y otra en espera de stock. */
export const P6603 = pedidoVenta({
  orderId: '6603', cliente: 'Tienda Centro SL', fecha: '2026-12-13', origen: 'ERP', enEspera: true, nota: 'Recoge el jueves',
  lineas: [
    linea({ idFila: 301, pedido: '6603', sku: 'i14esim256AzulA', editable: false }),
    linea({ idFila: 302, pedido: '6603', sku: 'i15Proesim256AzulA', imei: '350000000006302', editable: false }),
    linea({ idFila: 303, pedido: '6603', sku: 'i15Proesim256NegroA100', marca: 'ESPERA_STOCK', marcaNota: 'En espera (pedido)' }),
  ],
})

/** 6604 (facturado): solo llega con «Ver cerrados». */
export const P6604 = pedidoVenta({
  orderId: '6604', cliente: 'Distribuidor Norte SL', fecha: '2026-12-10', origen: 'HOJA', facturado: true,
  lineas: [linea({ idFila: 401, pedido: '6604', sku: 'i15Proesim256AzulA', imei: '350000000006401' }, { ok: true })],
})

/** 6606 (creado en el ERP, `editable`): uno con OK, uno con IMEI, uno sin nada, uno por crear en la hoja y uno por quitar; una
 *  GLS24 ya en la hoja y un 12M10 × 2 por crear. */
export const P6606 = pedidoVenta({
  orderId: '6606', cliente: 'Cliente Dos SL', fecha: '2026-12-20', origen: 'ERP', editable: true,
  lineas: [
    linea({ idFila: 601, pedido: '6606', sku: 'i14256MoradoA', imei: '350000000006601' }, { idVFila: 61, ok: true }),
    linea({ idFila: 602, pedido: '6606', sku: 'i13128NegroA', imei: '350000000006602' }, { idVFila: 62 }),
    linea({ idFila: 603, pedido: '6606', sku: 'i13128AzulB' }, { idVFila: 63 }),
    linea({ idFila: 604, pedido: '6606', sku: 'iSE64BlancoB' }, { idVFila: 64, porCrear: true, pendiente: true }),
    linea({ idFila: 605, pedido: '6606', sku: 'i12mini64RojoA' }, { idVFila: 65, porBorrar: true, pendiente: true }),
  ],
  complementos: [
    { sku: 'GLS24', cantidad: 1, precio: 5, idVFila: 66, porCrear: false, porBorrar: false, avisoHoja: null },
    { sku: '12M10', cantidad: 2, precio: 10, idVFila: 67, porCrear: true, porBorrar: false, avisoHoja: null },
  ],
})

export function listaVenta(pedidos: PedidoVentaVista[] = [P6605, P6603, P6602], estado: Partial<EstadoVolcadoVista> = {}): ListaPedidosVenta {
  return { estado: estadoVolcado(estado), pedidos }
}
