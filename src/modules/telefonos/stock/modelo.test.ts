import { describe, expect, it } from 'vitest'
import type { MovilStock } from '@/shared/api/client'
import { movil, movilBuscado, trabajo, visto } from '../test/fabrica'
import {
  BATERIA_NUEVA, capacidadCorta, casilla, casillaElegida, colorElegido, compararCapacidades, compararModelos, contarFiltros, cuentaComoStock, modeloDe, FILTROS_VACIOS, gradoElegido, matriz, modelosLista, muestraColor, opciones, ordenarTabla, pasa,
  normalizar, partesSku, pasaSku, pestanasCapacidad, pulsarCasilla, pulsarColor, pulsarGrado, reparto, textoBuscado, textoCapacidad,
  tituloCasilla, valores, seVe, esReservado, textoReserva, tituloReserva, tonoReserva, pasaSim, pestanasSim, simDe,
} from './modelo'
import { CON_DESCUADRE, SIN_ASIGNAR } from './quien'

const A = visto({ imeiSn: '350000000000001', color: 'Azul', grado: 'A', ubicacion: 'Caja · Listos' })
const B = visto({ imeiSn: '350000000000002', color: 'Azul', grado: 'A-', bateriaNueva: true, ubicacion: 'Caja · Glass', estado: 'DE_PEDIDO', dias: 30 })
const C = visto({ imeiSn: '350000000000003', color: 'Rosa', grado: 'n/a', ubicacion: 'En revisión' })
const D = visto({ imeiSn: '350000000000004', color: 'Azul', grado: 'B', ubicacion: 'Esperando pieza', estado: 'NO_CUENTA' })
const E = visto({ imeiSn: '350000000000005', modelo: '14', modeloMaestro: '14', ubicacion: 'Caja · Listos' })
const F = visto({ imeiSn: '350000000000006', modelo: null, modeloMaestro: null, capacidad: null })
const DOS = visto({ imeiSn: '350000000000008', ubicacion: 'Caja · Reparación', trabajos: [trabajo({ tecnico: 'Técnico 1' }), trabajo({ categoria: 'GLASS', tecnico: 'Técnico 3' })] })

describe('stock de teléfonos: una fila por modelo (spec 0.9.18 §4.1) y pestañas de capacidad (§4.3)', () => {
  it('una fila por modelo: del catálogo del más nuevo al más antiguo, los del maestro después y los sin modelo al final', () => {
    expect(modelosLista([A, F, E], false).map((g) => g.clave)).toEqual(['iPhone 14', 'iPhone 13', 'Sin modelo en el maestro'])
    const p = (modelo: string | null, capacidad: string | null, maestro: string | null = modelo) => visto({ modelo, modeloMaestro: maestro, capacidad })
    const lista = [
      p(null, null, null), p('xsmax', '64GB'), p(null, '128GB', '17e'), p('13promax', '1TB'), p('se2020', '64GB'),
      p('16', '128GB'), p('13promax', '256GB'), p('16e', '128GB'),
    ]
    expect(modelosLista(lista, false).map((g) => g.clave)).toEqual([
      'iPhone 16e', 'iPhone 16', 'iPhone 13 Pro Max', 'iPhone XS Max', 'iPhone SE 2020', 'iPhone 17e', 'Sin modelo en el maestro',
    ])
  })

  it('el total y las capacidades cuentan solo el stock, también con el interruptor; capacidades de menor a mayor', () => {
    const fila = modelosLista([A, B, C, D, visto({ imeiSn: '350000000000009', capacidad: '1TB' }),
      visto({ imeiSn: '350000000000010', capacidad: '256GB', estado: 'DE_PEDIDO' })], true)[0]
    expect(fila.clave).toBe('iPhone 13')
    expect(fila.total).toBe(3)
    expect(fila.capacidades).toEqual([{ capacidad: '128GB', stock: 2 }, { capacidad: '256GB', stock: 0 }, { capacidad: '1TB', stock: 1 }])
    expect(fila.reparto).toEqual({ listos: 2, taller: 0, revision: 1 })
    expect(fila.moviles).toHaveLength(6)
    expect(modelosLista([A, B, C, D], false)[0].moviles).toHaveLength(2)
  })

  it('con el interruptor apagado solo salen los modelos con stock', () => {
    expect(modelosLista([B, D], false)).toEqual([])
    expect(modelosLista([B, D], true).map((g) => g.clave)).toEqual(['iPhone 13'])
  })

  it('las pestañas: «Todas» y cada capacidad del modelo; sin stock, apagadas salvo con el interruptor si tienen algo', () => {
    const todos = [A, C, visto({ imeiSn: '350000000000010', capacidad: '512GB', estado: 'DE_PEDIDO' })]
    expect(pestanasCapacidad(todos, false)).toEqual([
      { capacidad: null, stock: 2, activa: true }, { capacidad: '128GB', stock: 2, activa: true }, { capacidad: '512GB', stock: 0, activa: false },
    ])
    expect(pestanasCapacidad(todos, true)[2]).toEqual({ capacidad: '512GB', stock: 0, activa: true })
  })

  it('textos de la capacidad: «128 GB» en las pestañas y «128» en las pastillas', () => {
    expect(textoCapacidad('128GB')).toBe('128 GB')
    expect(textoCapacidad('1TB')).toBe('1 TB')
    expect(textoCapacidad('—')).toBe('—')
    expect(capacidadCorta('128GB')).toBe('128')
    expect(capacidadCorta('1TB')).toBe('1TB')
  })

  it('lo que está de pedido no cuenta como stock vendible, como el Excel', () => {
    expect(cuentaComoStock(B)).toBe(false)
    expect(cuentaComoStock(D)).toBe(false)
    expect(cuentaComoStock(A)).toBe(true)
    expect(reparto([B, D])).toEqual({ listos: 0, taller: 0, revision: 0 })
  })
})

describe('stock de teléfonos: filtros', () => {
  it('valores de cada dimensión; en el técnico, varios o ninguno', () => {
    expect(valores('bateria', B)).toEqual([BATERIA_NUEVA])
    expect(valores('ubicacion', visto({ ubicacion: null }))).toEqual(['—'])
    expect(valores('tecnico', DOS)).toEqual(['Técnico 1', 'Técnico 3'])
    expect(valores('tecnico', visto({ ubicacion: 'Caja · Glass' }))).toEqual([SIN_ASIGNAR])
    expect(valores('tecnico', A)).toEqual([])
  })

  it('las opciones cuentan con los demás filtros puestos y los grados van en su orden', () => {
    const f = { ...FILTROS_VACIOS, color: new Set(['Azul']) }
    expect(opciones([A, B, C], 'grado', f)).toEqual([{ valor: 'A', cuenta: 1 }, { valor: 'A-', cuenta: 1 }, { valor: 'n/a', cuenta: 0 }])
    expect(opciones([A, B, C], 'color', f)).toEqual([{ valor: 'Azul', cuenta: 2 }, { valor: 'Rosa', cuenta: 1 }])
  })

  it('las opciones del técnico: los técnicos por nombre y al final sin asignar y con descuadre', () => {
    const lista = [
      visto({ imeiSn: '350000000000011', ubicacion: 'Caja · Reparación', trabajos: [trabajo({ tecnico: 'Técnico 2' })] }),
      visto({ imeiSn: '350000000000012', ubicacion: 'Caja · Glass' }),
      visto({ imeiSn: '350000000000013', ubicacion: 'Caja · Listos', trabajos: [trabajo({ tecnico: 'Técnico 1' })] }),
    ]
    expect(opciones(lista, 'tecnico', FILTROS_VACIOS)).toEqual([
      { valor: 'Técnico 1', cuenta: 1 }, { valor: 'Técnico 2', cuenta: 1 }, { valor: SIN_ASIGNAR, cuenta: 1 }, { valor: CON_DESCUADRE, cuenta: 1 },
    ])
  })

  it('dentro de un filtro basta con que coincida uno de los valores del móvil', () => {
    expect(pasa(DOS, { ...FILTROS_VACIOS, tecnico: new Set(['Técnico 3']) })).toBe(true)
    expect(pasa(DOS, { ...FILTROS_VACIOS, tecnico: new Set([SIN_ASIGNAR]) })).toBe(false)
  })

  it('pasa los filtros salvo las dimensiones que se están contando', () => {
    const f = { ...FILTROS_VACIOS, color: new Set(['Rosa']), ubicacion: new Set(['Caja · Listos']) }
    expect(pasa(A, f)).toBe(false)
    expect(pasa(A, f, ['color'])).toBe(true)
    expect(pasa(C, f, ['color', 'ubicacion'])).toBe(true)
    expect(contarFiltros(f)).toBe(2)
  })

  it('la tabla: primero lo que cuenta; dentro, los descuadres y los sin asignar; luego por días, de menos a más', () => {
    const descuadre = visto({ imeiSn: '350000000000021', ubicacion: 'Caja · Listos', dias: 40, trabajos: [trabajo()] })
    const enCaja = visto({ imeiSn: '350000000000022', ubicacion: 'Caja · Pulir', dias: 30 })
    const nuevo = visto({ imeiSn: '350000000000023', ubicacion: 'Caja · Listos', dias: 1 })
    const viejo = visto({ imeiSn: '350000000000024', ubicacion: 'Caja · Listos', dias: 9 })
    const sinDias = visto({ imeiSn: '350000000000025', ubicacion: 'Caja · Listos', dias: null })
    expect(ordenarTabla([B, viejo, sinDias, nuevo, enCaja, descuadre]).map((m) => m.imeiSn)).toEqual([
      '350000000000021', '350000000000022', '350000000000023', '350000000000024', '350000000000025', '350000000000002',
    ])
  })

  it('texto de un móvil encontrado por el buscador', () => {
    expect(textoBuscado(movilBuscado())).toBe('Caja · Listos')
    expect(textoBuscado(movilBuscado({ estado: 'DE_PEDIDO', ubicacion: 'Caja · Glass' }))).toBe('De pedido · Caja · Glass')
    expect(textoBuscado(movilBuscado({ estado: 'VENDIDO', ubicacion: null, fechaVenta: '2023-05-02' }))).toBe('Vendido el 02/05/2023')
    expect(textoBuscado(movilBuscado({ estado: 'BAJA', ubicacion: null }))).toBe('Baja en NSYS')
  })

  it('muestra del color: en español o en inglés, sin mayúsculas; gris si no se conoce', () => {
    expect(muestraColor('Azul')).toBe('#3b6fd1')
    expect(muestraColor('midnight')).toBe('#1d2533')
    expect(muestraColor('Titanio desierto')).toBe('#cccccc')
    expect(muestraColor(null)).toBe('#cccccc')
  })
})

describe('stock de teléfonos: filtro de SKU (spec 0.9.18 §4.2)', () => {
  const G = visto({ sku: 'i13PRO128GrafitoA' })
  it('sin mayúsculas ni espacios', () => {
    expect(normalizar(' i13 PRO ')).toBe('i13pro')
  })

  it('SKU exacto o que empieza por lo escrito; sin SKU, no pasa', () => {
    expect(pasaSku(G, null)).toBe(true)
    expect(pasaSku(G, { texto: 'i13pro128grafitoa', exacto: true })).toBe(true)
    expect(pasaSku(G, { texto: 'i13PRO128', exacto: true })).toBe(false)
    expect(pasaSku(G, { texto: 'i13 pro', exacto: false })).toBe(true)
    expect(pasaSku(visto({ sku: null }), { texto: 'i13', exacto: false })).toBe(false)
  })

  it('la parte buscada del SKU, para resaltarla', () => {
    expect(partesSku('i13PRO128GrafitoA', { texto: 'i13pro', exacto: false })).toEqual(['i13PRO', '128GrafitoA'])
    expect(partesSku('i13PRO128GrafitoA', { texto: 'i13PRO128GrafitoA', exacto: true })).toEqual(['i13PRO128GrafitoA', ''])
    expect(partesSku('i14128AzulA', { texto: 'i13', exacto: false })).toBeNull()
    expect(partesSku('i13PRO128GrafitoA', null)).toBeNull()
  })
})

describe('stock de teléfonos: tabla color × grado (spec 0.9.18 §4.4)', () => {
  const X = [
    visto({ imeiSn: '350000000000041', color: 'Grafito', grado: 'A', ubicacion: 'Caja · Listos' }),
    visto({ imeiSn: '350000000000042', color: 'Grafito', grado: 'A', ubicacion: 'Caja · Pulir', bateriaNueva: true }),
    visto({ imeiSn: '350000000000043', color: 'Grafito', grado: 'n/a', ubicacion: 'En revisión' }),
    visto({ imeiSn: '350000000000044', color: 'Oro', grado: 'B', ubicacion: 'Caja · Listos' }),
    visto({ imeiSn: '350000000000045', color: 'Oro', grado: 'A', ubicacion: 'Caja · Listos', estado: 'DE_PEDIDO' }),
  ]

  it('cuenta solo el stock, con sus totales y el reparto de cada casilla', () => {
    const m = matriz(X, FILTROS_VACIOS)
    expect(m.colores).toEqual(['Grafito', 'Oro'])
    expect(m.grados).toEqual(['A', 'B', 'n/a'])
    expect(casilla(m, 'Grafito', 'A')).toEqual({ total: 2, reparto: { listos: 1, taller: 1, revision: 0 } })
    expect(casilla(m, 'Oro', 'A').total).toBe(0)
    expect(m.porColor.get('Grafito')).toBe(3)
    expect(m.porGrado.get('A')).toBe(2)
    expect(m.total).toBe(4)
    expect(tituloCasilla('Grafito', 'A', casilla(m, 'Grafito', 'A'))).toBe('Grafito A: 1 listos · 1 en taller · 0 en revisión')
  })

  it('respeta los demás filtros pero no su propia selección; lo elegido sale aunque se quede a cero', () => {
    const m = matriz(X, { ...FILTROS_VACIOS, bateria: new Set([BATERIA_NUEVA]), color: new Set(['Oro']) })
    expect(m.total).toBe(1)
    expect(casilla(m, 'Grafito', 'A').total).toBe(1)
    expect(m.colores).toEqual(['Grafito', 'Oro'])
  })

  it('una casilla filtra por ese color y ese grado, y volver a pulsarla lo quita; con Ctrl suma su color y su grado', () => {
    const f1 = pulsarCasilla(FILTROS_VACIOS, 'Grafito', 'A', false)
    expect([...f1.color, ...f1.grado]).toEqual(['Grafito', 'A'])
    expect(contarFiltros(pulsarCasilla(f1, 'Grafito', 'A', false))).toBe(0)
    const f2 = pulsarCasilla(f1, 'Oro', 'B', true)
    expect([...f2.color]).toEqual(['Grafito', 'Oro'])
    expect([...f2.grado]).toEqual(['A', 'B'])
    expect(casillaElegida(f2, 'Oro', 'A')).toBe(true)
    expect(casillaElegida(f1, 'Oro', 'A')).toBe(false)
    expect(casillaElegida(FILTROS_VACIOS, 'Oro', 'A')).toBe(false)
  })

  it('el color o el grado de la cabecera filtra solo por eso, y volver a pulsarlo lo quita', () => {
    const porColor = pulsarColor(pulsarCasilla(FILTROS_VACIOS, 'Grafito', 'A', false), 'Oro')
    expect([...porColor.color]).toEqual(['Oro'])
    expect(porColor.grado.size).toBe(0)
    expect(colorElegido(porColor, 'Oro')).toBe(true)
    expect(pulsarColor(porColor, 'Oro').color.size).toBe(0)
    const porGrado = pulsarGrado(porColor, 'B')
    expect([...porGrado.grado]).toEqual(['B'])
    expect(porGrado.color.size).toBe(0)
    expect(gradoElegido(porGrado, 'B')).toBe(true)
    expect(casillaElegida(porGrado, 'Grafito', 'B')).toBe(true)
    expect(pulsarGrado(porGrado, 'B').grado.size).toBe(0)
  })
})

describe('lo del taller en las cuentas (spec 0.9.21 §2.4)', () => {
  it('los filtros y la tabla color × grado cuentan el color y el grado que valen, no los de NSYS', () => {
    const rojo = visto({ imeiSn: '350000000000021', color: 'Rojo', colorNsys: 'Azul', grado: 'A', gradoNsys: 'C' })
    const m = matriz([rojo], FILTROS_VACIOS)
    expect(m.colores).toEqual(['Rojo'])
    expect(m.grados).toEqual(['A'])
    expect(opciones([rojo], 'color', FILTROS_VACIOS)).toEqual([{ valor: 'Rojo', cuenta: 1 }])
  })
})

describe('orden compartido de modelos y capacidades (0.9.25, «Qué revisar»)', () => {
  it('compararModelos: catálogo del más nuevo al más antiguo, el maestro después y sin modelo al final; 0 si es el mismo', () => {
    const p = (modelo: string | null, maestro: string | null = modelo) => movil({ modelo, modeloMaestro: maestro })
    const lista = [p(null, null), p('12'), p(null, '17e'), p('16'), p('13mini')]
    expect([...lista].sort(compararModelos).map(modeloDe))
      .toEqual(['iPhone 16', 'iPhone 13 Mini', 'iPhone 12', 'iPhone 17e', 'Sin modelo en el maestro'])
    expect(compararModelos(p('13'), movil({ modelo: '13', capacidad: '256GB', color: 'Rosa' }))).toBe(0)
  })

  it('compararCapacidades: como número, y lo que no se entiende al final', () => {
    expect(['1TB', '256GB', '—', '64GB'].sort(compararCapacidades)).toEqual(['64GB', '256GB', '1TB', '—'])
  })
})

describe('1.1.0: reservados', () => {
  const RES = { pedido: '10482', cliente: 'Cliente Uno', canal: 'PARTICULARES', desde: '2026-12-02T09:14:00', aviso: null }
  const reservado = (p = {}) => visto({ imeiSn: '350000000000045', estado: 'DE_PEDIDO', reserva: RES, ...p })
  it('un reservado que no cuenta solo se ve con «Ver reservados»; uno que cuenta, siempre', () => {
    expect(seVe(reservado(), true, false)).toBe(false)
    expect(seVe(reservado(), false, true)).toBe(true)
    expect(seVe(reservado({ estado: 'STOCK' }), false, false)).toBe(true)
    expect(seVe(visto({ estado: 'DE_PEDIDO' }), true, false)).toBe(true)
  })
  it('1.2.0: solo es «reservado» el que ya está en «Pedidos realizados» (de pedido por el bot); en stock o en otra caja, no', () => {
    expect(esReservado(reservado())).toBe(true)
    expect(esReservado(reservado({ estado: 'STOCK' }))).toBe(false)
    expect(esReservado(reservado({ estado: 'NO_CUENTA' }))).toBe(false)
    expect(esReservado(visto({ estado: 'DE_PEDIDO' }))).toBe(false)
    // Un reservado en otra caja que no cuenta es «lo que no cuenta» de siempre.
    expect(seVe(reservado({ estado: 'NO_CUENTA' }), true, false)).toBe(true)
    expect(seVe(reservado({ estado: 'NO_CUENTA' }), false, true)).toBe(false)
  })
  it('la lista no cuenta los reservados en el total y dice cuántos hay solo con el interruptor', () => {
    const moviles = [visto({ imeiSn: '350000000000001' }), reservado()]
    expect(modelosLista(moviles, false, true)[0]).toMatchObject({ total: 1, reservados: 1 })
    expect(modelosLista(moviles, false, false)[0]).toMatchObject({ total: 1, reservados: 0 })
  })
  it('el texto de la etiqueta: cliente y pedido; Amazon sin nombre y con el final del pedido; web sin cliente', () => {
    expect(textoReserva(RES)).toBe('RESERVADO · Cliente Uno · 10482')
    expect(textoReserva({ ...RES, cliente: null, canal: 'AMAZON', pedido: '402-1111111-2222222' })).toBe('RESERVADO · Amazon · …2222222')
    expect(textoReserva({ ...RES, cliente: null, canal: 'AMAZON', pedido: null })).toBe('RESERVADO · Amazon')
    expect(textoReserva({ ...RES, cliente: null })).toBe('RESERVADO · Web · 10482')
  })
  it('el title explica la reserva', () => {
    expect(tituloReserva(RES, true)).toBe('Reservado para el pedido 10482 de Cliente Uno (Particulares)\nDesde el 02/12 09:14\nEn NSYS ya sale vendido (el bot), pero aún no se ha picado.\nSi logística pica otro móvil, este vuelve a stock solo.')
    expect(tituloReserva(RES, false)).not.toContain('En NSYS')
  })
  it('la pestaña de una capacidad con solo un reservado: apagada si no se ven los reservados, activa si se ven', () => {
    const todos = [visto({ imeiSn: '350000000000001' }), reservado({ capacidad: '512GB' })]
    expect(pestanasCapacidad(todos, true, false)[2]).toEqual({ capacidad: '512GB', stock: 0, activa: false })
    expect(pestanasCapacidad(todos, true, true)[2]).toEqual({ capacidad: '512GB', stock: 0, activa: true })
  })
  it('el title sin fecha de reserva no rompe ni pone «Desde el»', () => {
    const t = tituloReserva({ ...RES, desde: null } as never, false)
    expect(t).not.toContain('Desde el')
    expect(t).toContain('Reservado para el pedido 10482')
  })
  it('en la tabla van primero lo que cuenta, luego los reservados y al final lo que no cuenta', () => {
    const orden = ordenarTabla([visto({ imeiSn: 'NC', estado: 'NO_CUENTA' }), reservado({ imeiSn: 'R' }), visto({ imeiSn: 'S' })])
    expect(orden.map((m) => m.imeiSn)).toEqual(['S', 'R', 'NC'])
  })
})

describe('1.2.0: tono de la etiqueta RESERVADO', () => {
  const RES = { pedido: '10482', cliente: 'Cliente Uno', canal: 'PARTICULARES', desde: '2026-12-02T09:14:00' }
  const AV: NonNullable<NonNullable<MovilStock['reserva']>['aviso']> = { nivel: 'OK', motivo: null, sim: null, na: false, ms: false, dato: null }
  const conAviso = (aviso: NonNullable<NonNullable<MovilStock['reserva']>['aviso']> | null, p = {}) => visto({ estado: 'DE_PEDIDO', reserva: { ...RES, aviso }, ...p })
  it('n/a ámbar, color naranja, modelo rojo, sin aviso azul (null)', () => {
    expect(tonoReserva(conAviso({ ...AV, na: true }))).toBe('ambar')
    expect(tonoReserva(conAviso({ ...AV, nivel: 'MAL', motivo: 'COLOR' }))).toBe('naranja')
    expect(tonoReserva(conAviso({ ...AV, nivel: 'MAL', motivo: 'MODELO' }))).toBe('rojo')
    expect(tonoReserva(conAviso(null))).toBeNull()
  })
  it('un aviso sin nada que decir es azul; un trabajo abierto sin aviso, ámbar', () => {
    expect(tonoReserva(conAviso(AV))).toBeNull()
    expect(tonoReserva(conAviso(null, { trabajos: [trabajo()] }))).toBe('ambar')
  })
  it('el title añade las frases del aviso', () => {
    expect(tituloReserva({ ...RES, aviso: null }, true, ['grado n/a: NSYS no le da grado'])).toContain('grado n/a: NSYS no le da grado')
  })
})

describe('1.5.0: SIM física / eSIM', () => {
  const F1 = visto({ imeiSn: '350000000000201', capacidad: '128GB' })
  const E1 = visto({ imeiSn: '350000000000202', capacidad: '128GB', esEsim: true })
  const E2 = visto({ imeiSn: '350000000000203', capacidad: '256GB', esEsim: true })
  const E3 = visto({ imeiSn: '350000000000204', capacidad: '256GB', esEsim: true, estado: 'DE_PEDIDO' })
  const todos = [F1, E1, E2, E3]

  it('el tipo de SIM de un móvil; «Todas» (null) deja pasar todo', () => {
    expect(simDe(F1)).toBe('fisica')
    expect(simDe(E1)).toBe('esim')
    expect(pasaSim(F1, null)).toBe(true)
    expect(pasaSim(F1, 'esim')).toBe(false)
    expect(pasaSim(E1, 'esim')).toBe(true)
  })

  it('1.5.1: con un solo tipo en el modelo el selector sale igual, con el otro a 0 y apagado; sin móviles, no hay', () => {
    expect(pestanasSim([F1], false, false, null)).toEqual([
      { sim: null, stock: 1, activa: true }, { sim: 'fisica', stock: 1, activa: true }, { sim: 'esim', stock: 0, activa: false },
    ])
    expect(pestanasSim([E1, E2], false, false, null)).toEqual([
      { sim: null, stock: 2, activa: true }, { sim: 'fisica', stock: 0, activa: false }, { sim: 'esim', stock: 2, activa: true },
    ])
    expect(pestanasSim([E1, E2], true, false, null)?.[1]).toEqual({ sim: 'fisica', stock: 0, activa: false })
    expect(pestanasSim([], false, false, null)).toBeNull()
  })

  it('el selector cuenta el stock de la capacidad elegida; sin nada, apagado salvo con el interruptor si tiene algo', () => {
    expect(pestanasSim(todos, false, false, null)).toEqual([
      { sim: null, stock: 3, activa: true }, { sim: 'fisica', stock: 1, activa: true }, { sim: 'esim', stock: 2, activa: true },
    ])
    expect(pestanasSim(todos, false, false, '256GB')).toEqual([
      { sim: null, stock: 1, activa: true }, { sim: 'fisica', stock: 0, activa: false }, { sim: 'esim', stock: 1, activa: true },
    ])
    expect(pestanasSim([F1, E3], false, false, null)?.[2]).toEqual({ sim: 'esim', stock: 0, activa: false })
    expect(pestanasSim([F1, E3], true, false, null)?.[2]).toEqual({ sim: 'esim', stock: 0, activa: true })
  })

  it('las pestañas de capacidad con una SIM cuentan solo ese tipo y no desaparecen: las que se quedan sin nada, apagadas', () => {
    expect(pestanasCapacidad(todos, false, false, 'fisica')).toEqual([
      { capacidad: null, stock: 1, activa: true }, { capacidad: '128GB', stock: 1, activa: true }, { capacidad: '256GB', stock: 0, activa: false },
    ])
    expect(pestanasCapacidad(todos, false, false, 'esim')).toEqual([
      { capacidad: null, stock: 2, activa: true }, { capacidad: '128GB', stock: 1, activa: true }, { capacidad: '256GB', stock: 1, activa: true },
    ])
    expect(pestanasCapacidad(todos, false, false)).toEqual(pestanasCapacidad(todos, false, false, null))
  })
})

describe('1.11.2: el grado «N/A» de NSYS (creado a mano el 17/12) es el mismo n/a de siempre', () => {
  const viejo = visto({ imeiSn: '350000000000091', color: 'Azul', grado: 'n/a', ubicacion: 'En revisión' })
  const nuevo = visto({ imeiSn: '350000000000092', color: 'Azul', grado: 'N/A', ubicacion: 'En revisión' })
  const conEspacios = visto({ imeiSn: '350000000000093', color: 'Azul', grado: ' N/a ', ubicacion: 'En revisión' })

  it('al preparar, cualquier n/a (mayúsculas o espacios) queda como «n/a»; lo demás no se toca', () => {
    expect([viejo, nuevo, conEspacios].map((m) => m.grado)).toEqual(['n/a', 'n/a', 'n/a'])
    expect(visto({ grado: 'A-' }).grado).toBe('A-')
    expect(visto({ grado: '' }).grado).toBe('')
  })

  it('una sola opción «n/a» en el filtro y una sola columna en la tabla color × grado', () => {
    expect(opciones([viejo, nuevo, conEspacios], 'grado', FILTROS_VACIOS).map((o) => o.valor)).toEqual(['n/a'])
    const m = matriz([viejo, nuevo, conEspacios], FILTROS_VACIOS)
    expect(m.grados).toEqual(['n/a'])
    expect(m.porGrado.get('n/a')).toBe(3)
  })
})
