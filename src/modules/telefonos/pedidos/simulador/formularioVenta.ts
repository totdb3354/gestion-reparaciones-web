import type { LineaVentaVista, PedidoVentaVista, PeticionPedidoVenta } from '@/shared/api/client'

/** Una línea del formulario «Nuevo / Editar pedido de venta». `idVFila` nulo = nueva; si no, la fila del ERP (Venta_fila) que ya
 *  tiene el pedido. `esMovilFijo`: un móvil ya creado (SKU y cantidad no cambian: se quita y se añade otro). `bloqueo`: por qué no
 *  se puede quitar (OK dado o IMEI picado). */
export type LineaFormulario = {
  id: number; idVFila: number | null; sku: string; cantidad: string; esMovilFijo: boolean; bloqueo: 'ok' | 'imei' | null
}

export const MSG_SIN_CLIENTE = 'Falta el cliente.'
export const MSG_SIN_LINEAS = 'Añade al menos una línea.'
const MAX_CANTIDAD = 50

/** La regla del servidor (`SincroVentas.esComplemento`): GLS24, GLS72, 12M10, BoxIphoneSmall o lo que empiece por GLS. */
const COMPLEMENTOS = new Set(['GLS24', 'GLS72', '12M10', 'BOXIPHONESMALL'])
export function esComplemento(sku: string): boolean {
  const s = sku.trim().toUpperCase()
  return s !== '' && (COMPLEMENTOS.has(s) || s.startsWith('GLS'))
}

/** La cantidad escrita como número, o null si no es un entero de 1 a 50. */
function cantidadValida(texto: string): number | null {
  const t = texto.trim()
  if (!/^\d+$/.test(t)) return null
  const n = Number(t)
  return n >= 1 && n <= MAX_CANTIDAD ? n : null
}

/** El primer fallo del formulario, o null. Como en el prototipo, las líneas (de arriba abajo) antes que el cliente. El servidor
 *  vuelve a validar al guardar (SKU del maestro, cliente excluido…). */
export function validarPedidoVenta(cliente: string, lineas: LineaFormulario[]): string | null {
  if (lineas.length === 0) return MSG_SIN_LINEAS
  for (const [i, l] of lineas.entries()) {
    if (l.sku.trim() === '') return `Línea ${i + 1}: falta el SKU.`
    if (cantidadValida(l.cantidad) === null) return `Línea ${i + 1}: la cantidad va de 1 a ${MAX_CANTIDAD}.`
  }
  if (cliente.trim() === '') return MSG_SIN_CLIENTE
  return null
}

/** Por qué no se puede quitar una línea del pedido: tiene el OK, o un IMEI picado (el servidor lo rechaza con 409). Lo usan el
 *  formulario y el ✕ de la vista de bloques. */
export const bloqueoLinea = (l: LineaVentaVista): 'ok' | 'imei' | null => (l.ok ? 'ok' : l.fila.imei ? 'imei' : null)

/** Editar: las líneas del ERP que siguen en el pedido. Cada móvil es una línea fija de cantidad 1 (una fila de la hoja); cada
 *  complemento, una línea con su cantidad. Las por borrar (líneas y complementos) y las que no creó el ERP (sin idVFila) no forman parte de la edición. */
export function lineasDePedido(p: PedidoVentaVista): LineaFormulario[] {
  const moviles = p.lineas.filter((l) => l.idVFila !== null && !l.porBorrar).map((l) => ({
    idVFila: l.idVFila, sku: l.fila.sku ?? '', cantidad: '1', esMovilFijo: true,
    bloqueo: bloqueoLinea(l),
  }))
  const complementos = p.complementos.filter((c) => c.idVFila !== null && !c.porBorrar).map((c) => ({
    idVFila: c.idVFila, sku: c.sku, cantidad: String(c.cantidad ?? 1), esMovilFijo: false, bloqueo: null,
  }))
  return [...moviles, ...complementos].map((l, i) => ({ id: i + 1, ...l }))
}

/** El cuerpo de POST /pedidos (crear) o PUT /pedidos/{orderId}/lineas (editar; ahí el servidor ignora el cliente). */
export function cuerpoPedido(cliente: string, lineas: LineaFormulario[]): PeticionPedidoVenta {
  return {
    cliente: cliente.trim(),
    lineas: lineas.map((l) => ({
      idVFila: l.idVFila, // nulo = línea nueva
      sku: l.sku.trim(),
      cantidad: Number(l.cantidad.trim()),
    })),
  }
}

const filas = (n: number) => (n === 1 ? '1 fila' : `${n} filas`)

/** La línea de información: al crear, cuántas filas tendrá el pedido en la hoja (un móvil × n son n filas; un complemento × n,
 *  una fila con esa cantidad); al editar, cuántas se añaden. Solo cuentan las líneas completas (SKU y cantidad bien). */
export function textoFilasHoja(lineas: LineaFormulario[], editar: boolean): string | null {
  const completas = lineas.filter((l) => (!editar || l.idVFila === null) && l.sku.trim() !== '' && cantidadValida(l.cantidad) !== null)
  const moviles = completas.filter((l) => !esComplemento(l.sku))
  const complementos = completas.filter((l) => esComplemento(l.sku))
  const nMoviles = moviles.reduce((s, l) => s + (cantidadValida(l.cantidad) ?? 0), 0)
  const total = nMoviles + complementos.length
  if (total === 0) return null
  if (editar) {
    return completas.length === 1
      ? `Al guardar: se añade${total === 1 ? '' : 'n'} ${filas(total)} a la hoja (${total === 1 ? 'la' : 'las'} del ${completas[0].sku.trim()}).`
      : `Al guardar: se añaden ${filas(total)} a la hoja.`
  }
  const partes: string[] = []
  if (nMoviles > 0) partes.push(`${nMoviles} ${moviles.length === 1 ? 'del móvil' : 'de los móviles'}`)
  if (complementos.length > 0) partes.push(complementos.length === 1 ? `1 de la ${complementos[0].sku.trim()}` : `${complementos.length} de los complementos`)
  return `${filas(total)} en la hoja: ${partes.join(' y ')}.`
}

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Las líneas (por `id`) a marcar en rojo: la que nombra un fallo de validación («Línea n: …») o las que llevan el SKU que nombra
 *  un error del servidor («El maestro no conoce el SKU X»). */
export function lineasMarcadas(error: string | null, lineas: LineaFormulario[]): Set<number> {
  const r = new Set<number>()
  if (error === null) return r
  const n = /^Línea (\d+):/.exec(error)
  if (n) {
    const l = lineas[Number(n[1]) - 1]
    if (l) r.add(l.id)
    return r
  }
  for (const l of lineas) {
    const sku = l.sku.trim()
    if (sku !== '' && new RegExp(`(^|[^\\w-])${escapar(sku)}($|[^\\w-])`, 'i').test(error)) r.add(l.id)
  }
  return r
}
