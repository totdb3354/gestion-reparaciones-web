import type { EstadoVolcadoVista, LineaVentaVista, ListaPedidosVenta, PedidoVentaVista } from '@/shared/api/client'
import { minutosDesde } from '../../stock/nsys'
import { sinStock } from '../filas'
import { bloqueoLinea } from './formularioVenta'

/** Reglas puras de la vista de bloques del Simulador (fase 2): un bloque = un pedido de venta (un Order id de un cliente). */

/** Botón de los diálogos y avisos de la vista (el de «Cancelar móvil»). */
export const BOTON_DIALOGO = 'h-8 cursor-pointer rounded-md border px-3 text-[12.5px] font-semibold disabled:cursor-default disabled:opacity-60'

export type FiltrosVentas = { cliente: string; soloPendientes: boolean; conAvisos: boolean; verCerrados: boolean; buscar: string }
export const SIN_FILTROS_VENTAS: FiltrosVentas = { cliente: '', soloPendientes: false, conAvisos: false, verCerrados: false, buscar: '' }

/** ¿Le falta el IMEI? Una línea cancelada, o que se está quitando de la hoja, no lo necesita. */
const faltaImei = (l: LineaVentaVista): boolean => !l.fila.imei && l.fila.marca !== 'CANCELADO' && !l.porBorrar

/** Móviles del pedido sin IMEI (los complementos no son líneas: no cuentan; las por quitar de la hoja, tampoco). */
export const pendientes = (p: PedidoVentaVista): number => p.lineas.filter(faltaImei).length

/** Móviles del pedido (sin los que se están quitando de la hoja). */
export const moviles = (p: PedidoVentaVista): number => p.lineas.filter((l) => !l.porBorrar).length

/** El aviso de precio va en contra (por debajo de la tarifa): lleva un signo menos. */
export const enContra = (aviso: string | null): boolean => !!aviso && /[−-]/.test(aviso)

/** Sin stock: sin IMEI, sin reserva y sin marca, en un pedido que no está en espera ni facturado (y la línea no se está quitando). */
const lineaSinStock = (p: PedidoVentaVista, l: LineaVentaVista): boolean => !p.facturado && !p.enEspera && !l.porBorrar && sinStock(l.fila)

/** Líneas con algo que mirar: cambiadas en el Simulador, sin volcar tras agotar los intentos, con el precio en contra o sin stock. */
export const avisos = (p: PedidoVentaVista): number =>
  p.lineas.filter((l) => !!l.conflictoColumna || l.errorVolcado || enContra(l.avisoPrecio) || lineaSinStock(p, l)).length

export type EstadoLinea = { tipo: 'reservado' | 'sinStock' | 'espera'; texto: string }

/** La etiqueta de stock de una línea sin IMEI: en espera (pedido en espera o marca ESPERA_STOCK), reservado (con los 4 últimos del
 *  IMEI) o sin stock. Con IMEI o facturado, ninguna. */
export function estadoLinea(p: PedidoVentaVista, l: LineaVentaVista): EstadoLinea | null {
  const f = l.fila
  if (f.imei || p.facturado || f.marca === 'CANCELADO' || l.porBorrar) return null
  if (p.enEspera || f.marca === 'ESPERA_STOCK') return { tipo: 'espera', texto: 'en espera' }
  if (f.imeiReservado) return { tipo: 'reservado', texto: `reservado ${f.imeiReservado.slice(-4)}` }
  if (lineaSinStock(p, l)) return { tipo: 'sinStock', texto: 'sin stock' }
  return null
}

/** ¿Es un pedido creado en el ERP que aún se puede editar, cancelar y quitarle líneas? Lo decide el servidor (origen ERP, sin
 *  facturar ni cancelar): esto solo lo lee. */
export const editable = (p: PedidoVentaVista): boolean => p.editable

/** ¿Lleva ✕ la línea? Solo las del ERP (con `idVFila`) de un pedido editable, sin OK ni IMEI picado (lo mismo que el formulario) y
 *  que no se estén quitando ya. */
export const quitableLinea = (p: PedidoVentaVista, l: LineaVentaVista): boolean =>
  editable(p) && l.idVFila !== null && !l.porBorrar && bloqueoLinea(l) === null

export type ComplementoVenta = PedidoVentaVista['complementos'][number]

/** ¿Lleva ✕ el complemento? Los del ERP (con `idVFila`) de un pedido editable que no se estén quitando ya de la hoja. */
export const quitableComplemento = (p: PedidoVentaVista, c: ComplementoVenta): boolean => editable(p) && c.idVFila !== null && !c.porBorrar

/** El aviso de «Cancelar pedido…» cuando el servidor devuelve el pedido (no pudo cancelarlo del todo): cuántas líneas se quedan
 *  (las que no están por quitar de la hoja: tienen el OK o un IMEI picado). */
export function textoCancelacionParcial(p: PedidoVentaVista): string {
  const n = p.lineas.filter((l) => !l.porBorrar).length
  return `No se canceló del todo: ${n === 1 ? 'queda 1 línea' : `quedan ${n} líneas`} con OK o IMEI`
}

/** ¿Se ve el bloque con estos filtros? Lo facturado solo con «Ver cerrados». El buscador mira el Order id, el id del marketplace, los
 *  SKU (también de los complementos) y los IMEI, sin mayúsculas. */
export function visible(p: PedidoVentaVista, f: FiltrosVentas): boolean {
  if (p.facturado && !f.verCerrados) return false
  if (f.cliente && p.cliente !== f.cliente) return false
  if (f.soloPendientes && pendientes(p) === 0) return false
  if (f.conAvisos && avisos(p) === 0) return false
  const q = f.buscar.trim().toLowerCase()
  if (!q) return true
  const contiene = (s: string | null | undefined) => !!s && s.toLowerCase().includes(q)
  return contiene(p.orderId) || contiene(p.idMarketplace)
    || p.lineas.some((l) => contiene(l.fila.sku) || contiene(l.fila.imei))
    || p.complementos.some((c) => contiene(c.sku))
}

const ORIGENES: Record<string, string> = { MARKETPLACE: 'Marketplace', HOJA: 'Hoja', WEB: 'Web', ERP: 'ERP' }

/** El texto del chip de origen del pedido. */
export const etiquetaOrigen = (origen: string): string => ORIGENES[origen] ?? origen

/** El título de «⏳ pendiente de volcar»: desde cuándo, los intentos y el último error. Sin nada pendiente, null. */
export function textoPendienteVolcar(l: LineaVentaVista, ahora: Date = new Date()): string | null {
  if (!l.pendiente) return null
  const partes = [l.pendienteDesde ? `Pendiente de volcar a la hoja desde hace ${minutosDesde(l.pendienteDesde, ahora)} min` : 'Pendiente de volcar a la hoja']
  if (l.intentos > 0) partes.push(`${l.intentos} ${l.intentos === 1 ? 'intento' : 'intentos'}`)
  if (l.ultimoError) partes.push(`Último error: ${l.ultimoError}`)
  return partes.join(' · ')
}

/** La línea de estado de la barra: la última lectura del Simulador y la cola de volcado (lo que dice el servidor, sin restar nada). */
export function textoLectura(e: EstadoVolcadoVista, ahora: Date = new Date()): string {
  const lectura = e.ultimaLectura ? `Última lectura del Simulador hace ${minutosDesde(e.ultimaLectura, ahora)} min` : 'Sin lectura del Simulador todavía'
  return `${lectura} · cola de volcado ${e.pendientes > 0 ? `${e.pendientes} pendiente(s)` : 'vacía'}`
}

/** El número del selector «Simulador (n)» con la fase 2: móviles sin IMEI de los pedidos sin facturar. Sin lista, undefined. */
export function pendientesSimulador(lista: ListaPedidosVenta | null | undefined): number | undefined {
  if (!lista) return undefined
  return (lista.pedidos ?? []).filter((p) => !p.facturado).reduce((n, p) => n + pendientes(p), 0)
}

/** Los clientes de los pedidos, sin repetir y por orden alfabético (el desplegable «Cliente»). */
export const clientes = (pedidos: PedidoVentaVista[]): string[] => [...new Set(pedidos.map((p) => p.cliente))].sort((a, b) => a.localeCompare(b, 'es'))
