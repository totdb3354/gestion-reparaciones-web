import { describe, expect, it } from 'vitest'
import { avisos, editable, enContra, estadoLinea, etiquetaOrigen, moviles, pendientes, pendientesSimulador, quitableComplemento, quitableLinea, SIN_FILTROS_VENTAS, textoCancelacionParcial, textoLectura, textoPendienteVolcar, visible } from './bloques'
import { linea, listaVenta, P6602, P6603, P6604, P6605, P6606, pedidoVenta } from '../../test/datosSimulador'

describe('bloques del Simulador: recuentos', () => {
  it('pendientes = móviles sin IMEI; móviles = todas las líneas (los complementos no cuentan)', () => {
    expect(pendientes(P6605)).toBe(3)
    expect(moviles(P6605)).toBe(5)
    expect(pendientes(P6602)).toBe(0)
  })

  it('una línea cancelada no está pendiente', () => {
    const p = pedidoVenta({ lineas: [linea({ idFila: 1, marca: 'CANCELADO' }), linea({ idFila: 2 })] })
    expect(pendientes(p)).toBe(1)
  })

  it('avisos: conflictos, aviso de precio en contra y sin stock (el aviso a favor no cuenta)', () => {
    // 102 (precio en contra), 103 y 105 (sin stock).
    expect(avisos(P6605)).toBe(3)
    expect(avisos(P6602)).toBe(1)
    // En espera: sus líneas no están «sin stock».
    expect(avisos(P6603)).toBe(0)
  })

  it('avisos: una línea en error final de volcado también cuenta', () => {
    const p = pedidoVenta({ lineas: [linea({ imei: '350000000006901' }, { pendiente: true, intentos: 10, errorVolcado: true })] })
    expect(avisos(p)).toBe(1)
  })

  it('enContra: con «−» o «-»', () => {
    expect(enContra('−11 € de tarifa')).toBe(true)
    expect(enContra('-3 €')).toBe(true)
    expect(enContra('+15 € de tarifa')).toBe(false)
    expect(enContra(null)).toBe(false)
  })

  it('el número del selector cuenta los pendientes de los pedidos sin facturar', () => {
    expect(pendientesSimulador(listaVenta([P6605, P6602, P6604]))).toBe(3)
    expect(pendientesSimulador(null)).toBeUndefined()
  })
})

describe('bloques del Simulador: pedidos del ERP (entrega 2)', () => {
  it('editable: lo manda el servidor', () => {
    expect(editable(P6606)).toBe(true)
    expect(editable(P6605)).toBe(false)
    expect(editable(pedidoVenta({ origen: 'ERP', editable: false }))).toBe(false)
  })

  it('pendientes y móviles no cuentan las líneas por quitar de la hoja', () => {
    // 603 y 604 sin IMEI; la 605 también, pero se está quitando.
    expect(pendientes(P6606)).toBe(2)
    expect(moviles(P6606)).toBe(4)
  })

  it('una línea por quitar de la hoja no está «sin stock» ni cuenta como aviso', () => {
    expect(estadoLinea(P6606, P6606.lineas[4])).toBeNull()
    // 603 y 604 sin stock; la 605 no.
    expect(avisos(P6606)).toBe(2)
  })

  it('✕ de una línea: solo del ERP (idVFila), sin OK, sin IMEI, no por quitar y en un pedido editable', () => {
    const [conOk, conImei, libre, porCrear, porBorrar] = P6606.lineas
    expect(quitableLinea(P6606, conOk)).toBe(false)
    expect(quitableLinea(P6606, conImei)).toBe(false)
    expect(quitableLinea(P6606, libre)).toBe(true)
    expect(quitableLinea(P6606, porCrear)).toBe(true)
    expect(quitableLinea(P6606, porBorrar)).toBe(false)
    expect(quitableLinea({ ...P6606, editable: false }, libre)).toBe(false)
    expect(quitableLinea(P6606, { ...libre, idVFila: null })).toBe(false)
  })

  it('el aviso de una cancelación a medias cuenta las líneas que se quedan (no las por quitar)', () => {
    const [conOk, conImei, libre] = P6606.lineas
    expect(textoCancelacionParcial({ ...P6606, lineas: [conOk, conImei, { ...libre, porBorrar: true }] })).toBe('No se canceló del todo: quedan 2 líneas con OK o IMEI')
    expect(textoCancelacionParcial({ ...P6606, lineas: [conOk] })).toBe('No se canceló del todo: queda 1 línea con OK o IMEI')
  })

  it('✕ de un complemento: con idVFila en un pedido editable', () => {
    expect(quitableComplemento(P6606, P6606.complementos[0])).toBe(true)
    expect(quitableComplemento(P6606, { ...P6606.complementos[0], idVFila: null })).toBe(false)
    expect(quitableComplemento(P6606, { ...P6606.complementos[0], porBorrar: true })).toBe(false)
    expect(quitableComplemento(P6605, P6605.complementos[0])).toBe(false)
  })
})

describe('bloques del Simulador: estado de una línea', () => {
  it('reservado, sin stock y en espera', () => {
    expect(estadoLinea(P6605, P6605.lineas[1])).toEqual({ tipo: 'reservado', texto: 'reservado 6102' })
    expect(estadoLinea(P6605, P6605.lineas[4])).toEqual({ tipo: 'sinStock', texto: 'sin stock' })
    expect(estadoLinea(P6603, P6603.lineas[2])).toEqual({ tipo: 'espera', texto: 'en espera' })
    expect(estadoLinea(P6605, P6605.lineas[0])).toBeNull()
  })
})

describe('bloques del Simulador: filtros', () => {
  it('sin filtros se ve todo menos lo facturado; con «Ver cerrados» también lo facturado', () => {
    expect(visible(P6605, SIN_FILTROS_VENTAS)).toBe(true)
    expect(visible(P6604, SIN_FILTROS_VENTAS)).toBe(false)
    expect(visible(P6604, { ...SIN_FILTROS_VENTAS, verCerrados: true })).toBe(true)
  })

  it('cliente, solo pendientes y con avisos', () => {
    expect(visible(P6605, { ...SIN_FILTROS_VENTAS, cliente: 'Cliente Web SL' })).toBe(false)
    expect(visible(P6602, { ...SIN_FILTROS_VENTAS, cliente: 'Cliente Web SL' })).toBe(true)
    expect(visible(P6602, { ...SIN_FILTROS_VENTAS, soloPendientes: true })).toBe(false)
    expect(visible(P6605, { ...SIN_FILTROS_VENTAS, soloPendientes: true })).toBe(true)
    expect(visible(P6603, { ...SIN_FILTROS_VENTAS, conAvisos: true })).toBe(false)
    expect(visible(P6602, { ...SIN_FILTROS_VENTAS, conAvisos: true })).toBe(true)
  })

  it('el buscador mira el Order id, el id del marketplace, el SKU y el IMEI', () => {
    const buscar = (b: string) => ({ ...SIN_FILTROS_VENTAS, buscar: b })
    expect(visible(P6605, buscar('6605'))).toBe(true)
    expect(visible(P6605, buscar('ejemplo'))).toBe(true)
    expect(visible(P6605, buscar('I16ESIM'))).toBe(true)
    expect(visible(P6605, buscar('000006101'))).toBe(true)
    expect(visible(P6605, buscar('gls24'))).toBe(true)
    expect(visible(P6605, buscar('6602'))).toBe(false)
  })
})

describe('bloques del Simulador: textos', () => {
  it('etiqueta del origen', () => {
    expect(etiquetaOrigen('MARKETPLACE')).toBe('Marketplace')
    expect(etiquetaOrigen('HOJA')).toBe('Hoja')
    expect(etiquetaOrigen('WEB')).toBe('Web')
    expect(etiquetaOrigen('ERP')).toBe('ERP')
  })

  it('pendiente de volcar: desde cuándo, intentos y el último error; sin pendiente, nada', () => {
    const ahora = new Date('2026-12-15T10:00:00Z') // 11:00 en Madrid
    expect(textoPendienteVolcar(P6605.lineas[3], ahora)).toBe('Pendiente de volcar a la hoja desde hace 10 min · 2 intentos · Último error: Google no responde')
    expect(textoPendienteVolcar(P6605.lineas[0], ahora)).toBeNull()
  })

  it('la línea de estado: última lectura y cola', () => {
    const ahora = new Date('2026-12-15T10:00:00Z')
    expect(textoLectura(listaVenta().estado, ahora)).toBe('Última lectura del Simulador hace 2 min · cola de volcado vacía')
    expect(textoLectura(listaVenta([], { pendientes: 3 }).estado, ahora)).toBe('Última lectura del Simulador hace 2 min · cola de volcado 3 pendiente(s)')
    expect(textoLectura(listaVenta([], { ultimaLectura: null }).estado, ahora)).toBe('Sin lectura del Simulador todavía · cola de volcado vacía')
  })
})
