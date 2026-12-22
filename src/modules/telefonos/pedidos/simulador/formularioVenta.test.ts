import { describe, expect, it } from 'vitest'
import { linea, pedidoVenta } from '../../test/datosSimulador'
import {
  MSG_SIN_CLIENTE, MSG_SIN_LINEAS, cuerpoPedido, esComplemento, lineasDePedido, lineasMarcadas, textoFilasHoja, validarPedidoVenta,
  type LineaFormulario,
} from './formularioVenta'

const nueva = (id: number, sku: string, cantidad = '1'): LineaFormulario => ({ id, idVFila: null, sku, cantidad, esMovilFijo: false, bloqueo: null })

/** 6606, del ERP: un móvil con OK, otro con IMEI, otro sin nada, otro por borrar y uno que el ERP no creó; una GLS24 × 2 del ERP y
 *  un complemento leído de la hoja (sin idVFila). Datos inventados. */
const P6606 = pedidoVenta({
  orderId: '6606', cliente: 'Cliente Dos SL', origen: 'ERP',
  lineas: [
    linea({ idFila: 501, pedido: '6606', sku: 'i14256MoradoA' }, { idVFila: 11, ok: true }),
    linea({ idFila: 502, pedido: '6606', sku: 'i14256MoradoA', imei: '350000000006502' }, { idVFila: 12 }),
    linea({ idFila: 503, pedido: '6606', sku: 'i13128AzulB' }, { idVFila: 13 }),
    linea({ idFila: 504, pedido: '6606', sku: 'i13128AzulB' }, { idVFila: 14, porBorrar: true }),
    linea({ idFila: 505, pedido: '6606', sku: 'i12mini64RojoC' }, { idVFila: null }),
  ],
  complementos: [
    { sku: 'GLS24', cantidad: 2, precio: null, idVFila: 21, porCrear: false, porBorrar: false, avisoHoja: null },
    { sku: 'GLS72', cantidad: 1, precio: 5, idVFila: null, porCrear: false, porBorrar: false, avisoHoja: null },
  ],
})

describe('validarPedidoVenta', () => {
  it('un pedido con cliente y líneas bien es válido', () => {
    expect(validarPedidoVenta('Cliente Uno SL', [nueva(1, 'i13128NegroA', '2'), nueva(2, 'GLS24')])).toBeNull()
  })
  it('sin cliente (o solo espacios): «Falta el cliente.»', () => {
    expect(validarPedidoVenta('  ', [nueva(1, 'i13128NegroA')])).toBe(MSG_SIN_CLIENTE)
    expect(MSG_SIN_CLIENTE).toBe('Falta el cliente.')
  })
  it('sin líneas: «Añade al menos una línea.»', () => {
    expect(validarPedidoVenta('Cliente Uno SL', [])).toBe(MSG_SIN_LINEAS)
    expect(MSG_SIN_LINEAS).toBe('Añade al menos una línea.')
  })
  it('una línea sin SKU dice cuál', () => {
    expect(validarPedidoVenta('Cliente Uno SL', [nueva(1, 'GLS24'), nueva(2, '  ')])).toBe('Línea 2: falta el SKU.')
  })
  it('la cantidad va de 1 a 50 y es un número entero', () => {
    for (const c of ['0', '51', '', 'dos', '1.5', '-1'])
      expect(validarPedidoVenta('Cliente Uno SL', [nueva(1, 'i13128NegroA', c)])).toBe('Línea 1: la cantidad va de 1 a 50.')
    expect(validarPedidoVenta('Cliente Uno SL', [nueva(1, 'i13128NegroA', '50')])).toBeNull()
    expect(validarPedidoVenta('Cliente Uno SL', [nueva(1, 'i13128NegroA', ' 3 ')])).toBeNull()
  })
  it('como en el prototipo: el fallo de una línea se dice antes que la falta de cliente', () => {
    expect(validarPedidoVenta('', [nueva(1, 'i13128NegroA', '60')])).toBe('Línea 1: la cantidad va de 1 a 50.')
  })
})

describe('cuerpoPedido', () => {
  it('un móvil × 2 y una GLS24 × 1: dos líneas nuevas con la cantidad como número (sin espacios)', () => {
    expect(cuerpoPedido(' Cliente Uno SL ', [nueva(1, ' i13128NegroA ', '2'), nueva(2, 'GLS24', '1')])).toEqual({
      cliente: 'Cliente Uno SL',
      lineas: [{ idVFila: null, sku: 'i13128NegroA', cantidad: 2 }, { idVFila: null, sku: 'GLS24', cantidad: 1 }],
    })
  })
  it('al editar conserva el idVFila de cada línea que ya estaba', () => {
    const lineas = lineasDePedido(P6606)
    expect(cuerpoPedido('Cliente Dos SL', [...lineas, nueva(99, 'iSE64BlancoB')]).lineas).toEqual([
      { idVFila: 11, sku: 'i14256MoradoA', cantidad: 1 },
      { idVFila: 12, sku: 'i14256MoradoA', cantidad: 1 },
      { idVFila: 13, sku: 'i13128AzulB', cantidad: 1 },
      { idVFila: 21, sku: 'GLS24', cantidad: 2 },
      { idVFila: null, sku: 'iSE64BlancoB', cantidad: 1 },
    ])
  })
})

describe('lineasDePedido', () => {
  it('editar: los móviles del ERP (fijos, cantidad 1, con su OK o IMEI) y sus complementos; sin los por borrar ni los que no son del ERP', () => {
    expect(lineasDePedido(P6606)).toEqual([
      { id: 1, idVFila: 11, sku: 'i14256MoradoA', cantidad: '1', esMovilFijo: true, bloqueo: 'ok' },
      { id: 2, idVFila: 12, sku: 'i14256MoradoA', cantidad: '1', esMovilFijo: true, bloqueo: 'imei' },
      { id: 3, idVFila: 13, sku: 'i13128AzulB', cantidad: '1', esMovilFijo: true, bloqueo: null },
      { id: 4, idVFila: 21, sku: 'GLS24', cantidad: '2', esMovilFijo: false, bloqueo: null },
    ])
  })
})

describe('lineasDePedido: complementos por quitar de la hoja', () => {
  it('un complemento con porBorrar no entra en el formulario de edición', () => {
    const p = { ...P6606, complementos: P6606.complementos.map((c) => (c.idVFila === 21 ? { ...c, porBorrar: true } : c)) }
    expect(lineasDePedido(p).map((l) => l.sku)).toEqual(['i14256MoradoA', 'i14256MoradoA', 'i13128AzulB'])
  })
})

describe('esComplemento (la regla del servidor: SincroVentas.esComplemento)', () => {
  it('GLS24, GLS72, 12M10, BoxIphoneSmall o lo que empiece por GLS, sin distinguir mayúsculas', () => {
    for (const s of ['GLS24', 'gls72', '12m10', 'BOXIPHONESMALL', 'BoxIphoneSmall', 'GLSExpress', ' GLS24 ']) expect(esComplemento(s)).toBe(true)
    for (const s of ['i13128NegroA', '', '12M1', 'XGLS24']) expect(esComplemento(s)).toBe(false)
  })
})

describe('textoFilasHoja', () => {
  it('nuevo: cuántas filas creará en la hoja (un móvil × n son n filas; un complemento, una)', () => {
    expect(textoFilasHoja([nueva(1, 'i13128NegroA', '2'), nueva(2, 'GLS24', '1'), nueva(3, '')], false))
      .toBe('3 filas en la hoja: 2 del móvil y 1 de la GLS24.')
    expect(textoFilasHoja([nueva(1, 'GLS72', '3')], false)).toBe('1 fila en la hoja: 1 de la GLS72.')
    expect(textoFilasHoja([nueva(1, 'i13128NegroA', '1'), nueva(2, 'iSE64BlancoB', '2'), nueva(3, 'GLS24'), nueva(4, '12M10')], false))
      .toBe('5 filas en la hoja: 3 de los móviles y 2 de los complementos.')
  })
  it('nuevo: sin líneas completas, nada; las de cantidad mal no cuentan', () => {
    expect(textoFilasHoja([nueva(1, '')], false)).toBeNull()
    expect(textoFilasHoja([nueva(1, 'i13128NegroA', '60')], false)).toBeNull()
  })
  it('editar: las filas que se añaden', () => {
    const fijas = lineasDePedido(P6606)
    expect(textoFilasHoja(fijas, true)).toBeNull()
    expect(textoFilasHoja([...fijas, nueva(9, 'iSE64BlancoB')], true)).toBe('Al guardar: se añade 1 fila a la hoja (la del iSE64BlancoB).')
    expect(textoFilasHoja([...fijas, nueva(9, 'iSE64BlancoB', '2'), nueva(10, 'GLS72')], true)).toBe('Al guardar: se añaden 3 filas a la hoja.')
  })
})

describe('lineasMarcadas', () => {
  const lineas = [nueva(7, 'i13128NegroA'), nueva(8, 'i99128VerdeA'), nueva(9, 'GLS24')]
  it('un fallo de validación marca su línea', () => {
    expect(lineasMarcadas('Línea 2: falta el SKU.', lineas)).toEqual(new Set([8]))
  })
  it('un error del servidor que nombra un SKU marca las líneas con ese SKU', () => {
    expect(lineasMarcadas('El maestro no conoce el SKU i99128VerdeA', lineas)).toEqual(new Set([8]))
    expect(lineasMarcadas('El SKU gls24 no es un móvil ni un complemento', lineas)).toEqual(new Set([9]))
  })
  it('sin error, o un error que no nombra ninguna, no marca nada', () => {
    expect(lineasMarcadas(null, lineas).size).toBe(0)
    expect(lineasMarcadas('Falta el cliente.', lineas).size).toBe(0)
  })
})
