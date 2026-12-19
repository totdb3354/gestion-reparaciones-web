import { describe, expect, it } from 'vitest'
import { fila, filaAmazon } from '../test/fabrica'
import type { FilaVista } from '@/shared/api/client'
import { textoEstado, recuentoMarcas, saltaElLector, siguienteSinImei, textoMarca, estadoPantalla, recuentoEstados, tiendasPresentes, COLUMNAS, contadorAplicado, filtrosDeContador, hayFiltros, SIN_FILTROS, estadoDe, TEXTO_NIVEL, claseCelda, noCuadra, detalleEnvio, filtrarColumnas, nombreTransportista, tonoFila, haceUnMes, rangoDe, recuento, esPendiente, numerosDePedido, partesAviso, lineasAviso, valores, pedidoVisible, sinAsociar, recuentoSinAsociar, textoRevisar, recuentoSalida, separarPorPeriodo, avisoFuera, textoAvisoFuera, ordenarPorSku, siguienteOrdenSku, partesSkuPedido, puedeValidar, textoMotivoValidado, acumularVista, vistaVacia, yaNoEsta } from './filas'
import { MODELOS_ORDENADOS } from '@/shared/lib/modelos'

const d = (p: Partial<NonNullable<FilaVista['detalle']>>) => ({ sim: null, na: false, ms: false, dato: null, trabajos: [], color: null, ...p })
const IMEI = '350000000000001'
const textos = (f: FilaVista) => partesAviso(f).map((p) => `${p.texto}|${p.tono}`)

describe('partesAviso', () => {
  it.each([
    ['NO_EN_NSYS', null, 'no está en NSYS', 'rojo'],
    ['EN_OTRA_FILA', null, 'en otro pedido', 'rojo'],
    ['SKU_DESCONOCIDO', null, 'SKU desconocido', 'rojo'],
    ['MODELO', '14', 'modelo: 14', 'rojo'],
    ['CAPACIDAD', '256GB', 'capacidad: 256GB', 'rojo'],
    ['COLOR', 'Rosa', 'color: Rosa', 'naranja'],
    ['GRADO', 'B', 'grado: B', 'naranja'],
    ['COLOR_O_GRADO', null, 'otro color o grado', 'naranja'],
    ['GRADO_NO_VENDIBLE', 'F', 'no se vende: F', 'rojo'],
    ['GRADO_ID', 'A100', 'pedido de ID: es A100', 'rojo'],
    ['GRADO_ID', 'ID', 'es ID: el pedido no es de ID', 'rojo'],
  ])('%s: rojo si es otro móvil o no se vende, naranja si lo arregla el taller', (motivo, dato, texto, tono) =>
    expect(textos(fila({ imei: IMEI, nivel: 'MAL', motivo, detalle: dato ? d({ dato }) : null }))).toEqual([`${texto}|${tono}`]))

  it('GRADO_ID: la frase dice hacia dónde no cuadra (04/12)', () => {
    expect(lineasAviso(fila({ imei: IMEI, nivel: 'MAL', motivo: 'GRADO_ID', skuMovil: 'i13128AzulA', detalle: d({ dato: 'A' }) })))
      .toEqual(['el pedido es de grado ID y el móvil no (A): es i13128AzulA'])
    expect(lineasAviso(fila({ imei: IMEI, nivel: 'MAL', motivo: 'GRADO_ID', skuMovil: 'i13128AzulID', detalle: d({ dato: 'ID' }) })))
      .toEqual(['el móvil es ID y el pedido no es de grado ID: es i13128AzulID'])
    expect(claseCelda(fila({ imei: IMEI, nivel: 'MAL', motivo: 'GRADO_ID', detalle: d({ dato: 'n/a' }) }))).toBe('rojo')
  })

  it('GRADO_ID: esMovilId como GradoId.es, y sin dato un texto neutro', () => {
    for (const dato of ['MsID', 'id', 'ID100'])
      expect(textos(fila({ imei: IMEI, nivel: 'MAL', motivo: 'GRADO_ID', detalle: d({ dato }) }))).toEqual(['es ID: el pedido no es de ID|rojo'])
    for (const detalle of [null, d({ dato: null }), d({ dato: '' })]) {
      const f = fila({ imei: IMEI, nivel: 'MAL', motivo: 'GRADO_ID', skuMovil: 'i13128AzulA', detalle })
      expect(textos(f)).toEqual(['grado ID: no va con el pedido|rojo'])
      expect(lineasAviso(f)).toEqual(['el grado ID no va con el pedido (ID solo con ID): es i13128AzulA'])
    }
    expect(textoMotivoValidado(fila({ motivoValidado: 'GRADO_ID', detalle: null }))).toBe('el grado ID no va con el pedido (ID solo con ID)')
  })

  it('ámbar sin fondo: B por A, MS, reparándose', () => {
    expect(textos(fila({ imei: IMEI, nivel: 'AVISO', motivo: 'B_POR_A' }))).toEqual(['B por A|ambar'])
    expect(textos(fila({ imei: IMEI, nivel: 'AVISO', motivo: null, detalle: d({ ms: true }) }))).toEqual(['MS|ambar'])
    const trabajos = [{ categoria: 'REPARACION', tecnico: 'Juan', desde: '2026-11-24T09:00:00', entregado: null },
      { categoria: 'GLASS', tecnico: 'Ana', desde: '2026-11-24T09:00:00', entregado: null }]
    expect(textos(fila({ imei: IMEI, nivel: 'AVISO', motivo: 'EN_TALLER', detalle: d({ trabajos }) }))).toEqual(['reparándose · Juan · glass Ana|ambar'])
  })

  it('quién lo tiene sale siempre, también con lo que no cuadra (24/11)', () => {
    const trabajos = [{ categoria: 'REPARACION', tecnico: 'Juan', desde: '2026-11-24T09:00:00', entregado: null }]
    const color = fila({ imei: IMEI, nivel: 'MAL', motivo: 'COLOR', detalle: d({ dato: 'Rojo', trabajos }) })
    expect(textos(color)).toEqual(['color: Rojo|naranja', 'reparándose · Juan|ambar'])
    expect(lineasAviso(color)).toEqual(['otro color (Rojo)', 'se está reparando (Juan)'])
    expect(textos(fila({ imei: IMEI, nivel: 'MAL', motivo: 'MODELO', detalle: d({ dato: '14', trabajos }) })))
      .toEqual(['modelo: 14|rojo', 'reparándose · Juan|ambar'])
    expect(textos(fila({ imei: IMEI, nivel: 'AVISO', motivo: 'EN_TALLER', detalle: d({ na: true, trabajos }) })))
      .toEqual(['N/A|ambar', 'reparándose · Juan|ambar'])
  })

  it('SIM en naranja y N/A en ámbar', () => {
    expect(textos(fila({ imei: IMEI, nivel: 'AVISO', detalle: d({ sim: 'ESIM' }) }))).toEqual(['eSIM|naranja'])
    expect(textos(fila({ imei: IMEI, nivel: 'AVISO', detalle: d({ sim: 'SIM_FISICA' }) }))).toEqual(['SIM física|naranja'])
    expect(textos(fila({ imei: IMEI, nivel: 'AVISO', detalle: d({ na: true }) }))).toEqual(['N/A|ambar'])
  })

  it('varias a la vez, en su orden', () => {
    expect(textos(fila({ imei: IMEI, nivel: 'MAL', motivo: 'COLOR', detalle: d({ sim: 'ESIM', dato: 'Rosa' }) }))).toEqual(['eSIM|naranja', 'color: Rosa|naranja'])
    expect(textos(fila({ imei: IMEI, nivel: 'AVISO', detalle: d({ sim: 'ESIM', na: true }) }))).toEqual(['eSIM|naranja', 'N/A|ambar'])
    expect(textos(fila({ imei: IMEI, nivel: 'MAL', motivo: 'COLOR', detalle: d({ na: true, dato: 'Rosa' }) }))).toEqual(['N/A|ambar', 'color: Rosa|naranja'])
    expect(textos(fila({ imei: IMEI, nivel: 'MAL', motivo: 'COLOR', detalle: d({ ms: true, dato: 'Rojo' }) }))).toEqual(['MS|ambar', 'color: Rojo|naranja'])
    expect(textos(fila({ imei: IMEI, nivel: 'MAL', motivo: 'CAPACIDAD', detalle: d({ sim: 'SIM_FISICA', dato: '128GB' }) }))).toEqual(['SIM física|naranja', 'capacidad: 128GB|rojo'])
  })

  it('sin dato, la palabra sola; motivo desconocido, «revisar»; sin nada, vacío', () => {
    expect(textos(fila({ imei: IMEI, nivel: 'MAL', motivo: 'COLOR' }))).toEqual(['otro color|naranja'])
    expect(textos(fila({ imei: IMEI, nivel: 'MAL', motivo: 'MOTIVO_NUEVO' }))).toEqual(['revisar|naranja'])
    expect(partesAviso(fila({ imei: IMEI, nivel: 'OK' }))).toEqual([])
  })

  it('1.5.5: un C sin reparar de otro color dice los dos, el color detrás del grado, en el mismo tono; y en el title', () => {
    const c = fila({ imei: IMEI, nivel: 'MAL', motivo: 'GRADO', skuMovil: 'i16eSIM512NegroC', detalle: d({ dato: 'C', color: 'Negro' }) })
    expect(textos(c)).toEqual(['grado: C|naranja', 'color: Negro|naranja'])
    expect(lineasAviso(c)).toEqual(['otro grado (C): es i16eSIM512NegroC', 'otro color (Negro)'])
    const conTodo = fila({ imei: IMEI, nivel: 'MAL', motivo: 'GRADO', detalle: d({ sim: 'ESIM', ms: true, dato: 'C', color: 'Negro',
      trabajos: [{ categoria: 'GLASS', tecnico: 'Ana', desde: '2026-11-24T09:00:00', entregado: null }] }) })
    expect(textos(conTodo)).toEqual(['eSIM|naranja', 'MS|ambar', 'grado: C|naranja', 'color: Negro|naranja', 'reparándose · Ana (glass)|ambar'])
    expect(textos(fila({ imei: IMEI, nivel: 'MAL', motivo: 'GRADO', detalle: d({ dato: 'C', color: null }) }))).toEqual(['grado: C|naranja'])
  })

  it('validada: solo las señales', () =>
    expect(textos(fila({ imei: IMEI, nivel: 'OK', motivo: null, motivoValidado: 'COLOR', detalle: d({ sim: 'ESIM' }) }))).toEqual(['eSIM|naranja']))
})

describe('lineasAviso', () => {
  it('una frase por pieza, con el SKU del móvil', () =>
    expect(lineasAviso(fila({ imei: IMEI, nivel: 'MAL', motivo: 'COLOR', skuMovil: 'i13128RosaA', detalle: d({ sim: 'ESIM', dato: 'Rosa' }) })))
      .toEqual(['el pedido es de SIM física y el móvil es eSIM', 'otro color (Rosa): es i13128RosaA']))
})

describe('claseCelda', () => {
  it('el aviso sale siempre que el servidor mande nivel, también en una no pendiente', () => {
    expect(claseCelda(fila({ estado: 'NO_PENDIENTE', imei: IMEI, nivel: 'MAL' }))).toBe('mal')
  })
  it('una enviada con IMEI y sin nivel es normal, sin aviso ni caja', () => {
    expect(claseCelda(fila({ estado: 'ENVIADA', imei: IMEI }))).toBe('ok')
    expect(claseCelda(fila({ estado: 'ENVIADA' }))).toBe('vacia')
  })
  it('sin IMEI, vacía', () => expect(claseCelda(fila())).toBe('vacia'))
  it('roja si es otro móvil o no se vende; naranja si lo arregla el taller (0.9.46.2)', () => {
    expect(claseCelda(fila({ imei: IMEI, nivel: 'MAL', motivo: 'EN_OTRA_FILA' }))).toBe('rojo')
    expect(claseCelda(fila({ imei: IMEI, nivel: 'MAL', motivo: 'MODELO' }))).toBe('rojo')
    expect(claseCelda(fila({ imei: IMEI, nivel: 'MAL', motivo: 'GRADO' }))).toBe('mal')
  })
  it('naranja con MAL, aunque sea N/A', () =>
    expect(claseCelda(fila({ imei: IMEI, nivel: 'MAL', detalle: d({ na: true }) }))).toBe('mal'))
  it('amarillo solo con N/A', () => expect(claseCelda(fila({ imei: IMEI, nivel: 'AVISO', detalle: d({ na: true }) }))).toBe('na'))
  it('el resto de avisos, sin fondo', () => {
    expect(claseCelda(fila({ imei: IMEI, nivel: 'AVISO', motivo: 'EN_TALLER' }))).toBe('ok')
    expect(claseCelda(fila({ imei: IMEI, nivel: 'AVISO', detalle: d({ sim: 'ESIM' }) }))).toBe('ok')
    expect(claseCelda(fila({ imei: IMEI, nivel: 'OK' }))).toBe('ok')
    expect(claseCelda(fila({ imei: IMEI, nivel: null }))).toBe('ok')
  })
})

describe('aviso de una enviada impresa (0.9.46.2): solo informa', () => {
  const impresa = fila({ estado: 'ENVIADA', imei: IMEI, nivel: 'MAL', motivo: 'GRADO', impresaEn: '2026-11-23T10:38:00', envioFecha: '2026-11-23T09:00:00' })
  it('se pinta, pero no cuenta en «no cuadran» ni se puede validar', () => {
    expect(claseCelda(impresa)).toBe('mal')
    expect(recuento([impresa]).noCuadran).toBe(0)
    expect(puedeValidar(impresa)).toBe(false)
    expect(recuento([{ ...impresa, impresaEn: null }]).noCuadran).toBe(1)
  })
})

describe('recuento', () => {
  it('cuenta total, pendientes y sin IMEI (entre las editables, enviadas incluidas; el histórico no)', () => {
    const filas = [
      fila({ idFila: 1, estado: 'ENVIADA' }), fila({ idFila: 2, imei: '350000000000001' }), fila({ idFila: 3 }),
      fila({ idFila: 4, estado: 'NO_PENDIENTE' }), fila({ idFila: 5, estado: 'HISTORICO', editable: false }),
      fila({ idFila: 6, imei: '350000000000002', nivel: 'MAL', motivo: 'MODELO' }), fila({ idFila: 7, imei: '350000000000003', nivel: 'AVISO' }),
    ]
    expect(recuento(filas)).toEqual({ total: 7, pendientes: 4, sinImei: 3, noCuadran: 1, reservadas: 0, sinStock: 1 })
  })
  it('vacío', () => expect(recuento([])).toEqual({ total: 0, pendientes: 0, sinImei: 0, noCuadran: 0, reservadas: 0, sinStock: 0 }))
  it('un móvil «Cancelado» sin IMEI no cuenta como sin IMEI ni sale con «Solo sin IMEI»; las demás marcas sí', () => {
    const filas = [
      fila({ idFila: 1, marca: 'CANCELADO' }), fila({ idFila: 2, marca: 'ESPERA_STOCK' }),
      fila({ idFila: 3, marca: 'EN_REVISION' }), fila({ idFila: 4 }),
    ]
    expect(recuento(filas).sinImei).toBe(3)
    expect(filtrarColumnas(filas, { ...SIN_FILTROS, soloSinImei: true }).map((f) => f.idFila)).toEqual([2, 3, 4])
  })
})

describe('constantes', () => {
  it('columnas y textos de nivel', () => {
    expect([...COLUMNAS]).toEqual(['Fecha', 'Plataforma', 'SKU', 'IMEI', 'Pedido', 'Enviado', 'Fecha compra'])
    expect(TEXTO_NIVEL[2]).toBe('reparándose, acabará igual')
    expect(TEXTO_NIVEL[3]).toBe('hay que transformarlo')
  })
})

describe('haceUnMes', () => {
  it('el mismo día del mes anterior, o el último si no existe', () => {
    expect(haceUnMes('2026-11-10')).toBe('2026-10-10')
    expect(haceUnMes('2026-01-15')).toBe('2025-12-15')
    expect(haceUnMes('2026-03-31')).toBe('2026-02-28')
    expect(haceUnMes('2028-03-31')).toBe('2028-02-29')
  })
})

describe('rangoDe', () => {
  // 15 de marzo de 2026, a mediodia (Madrid)
  const hoy = new Date('2026-03-15T11:00:00Z')
  it('cada periodo', () => {
    expect(rangoDe('mes', hoy)).toEqual({ desde: '2026-02-15', hasta: '2026-03-15' })
    expect(rangoDe('tres-meses', hoy)).toEqual({ desde: '2025-12-15', hasta: '2026-03-15' })
    expect(rangoDe('anio', hoy)).toEqual({ desde: '2026-01-01', hasta: '2026-03-15' })
    expect(rangoDe('todo', hoy)).toEqual({ desde: '2000-01-01', hasta: '2026-03-15' })
    expect(rangoDe('rango', hoy, { desde: '2026-01-10', hasta: '2026-02-20' })).toEqual({ desde: '2026-01-10', hasta: '2026-02-20' })
  })
  it('tres meses atras recorta al ultimo dia del mes', () => {
    expect(rangoDe('tres-meses', new Date('2026-05-31T10:00:00Z')).desde).toBe('2026-02-28')
  })
  it('usa el dia de Madrid, no el UTC', () => {
    expect(rangoDe('mes', new Date('2026-03-14T23:30:00Z')).hasta).toBe('2026-03-15')
  })
})

describe('rangoDe: bordes', () => {
  it('1 de enero y 29 de febrero', () => {
    const ene = new Date('2026-01-01T12:00:00Z')
    expect(rangoDe('mes', ene)).toEqual({ desde: '2025-12-01', hasta: '2026-01-01' })
    expect(rangoDe('tres-meses', ene).desde).toBe('2025-10-01')
    expect(rangoDe('anio', ene).desde).toBe('2026-01-01')
    const bis = new Date('2028-02-29T12:00:00Z')
    expect(rangoDe('mes', bis).desde).toBe('2028-01-29')
    expect(rangoDe('tres-meses', bis).desde).toBe('2027-11-29')
  })
  it('un rango con una fecha vacia o al reves vuelve al ultimo mes', () => {
    const hoy = new Date('2026-03-15T11:00:00Z')
    const mes = { desde: '2026-02-15', hasta: '2026-03-15' }
    expect(rangoDe('rango', hoy, { desde: '', hasta: '' })).toEqual(mes)
    expect(rangoDe('rango', hoy, { desde: '2026-01-01', hasta: '' })).toEqual(mes)
    expect(rangoDe('rango', hoy, { desde: '2026-03-01', hasta: '2026-01-01' })).toEqual(mes)
    expect(rangoDe('rango', hoy)).toEqual(mes)
  })
})

describe('valores y filtrarColumnas', () => {
  const filas = [
    fila({ idFila: 1, plataforma: 'Web', sku: 'b2' }),
    fila({ idFila: 2, plataforma: 'Amazon', canal: 'AMAZON', sku: 'a1', imei: '350000000000001' }),
    fila({ idFila: 3, plataforma: 'Web', sku: 'a1', estado: 'ENVIADA' }),
    fila({ idFila: 4, plataforma: 'Web', sku: 'c3', imei: '350000000000002' }),
  ]
  const vacio = { plataformas: new Set<string>(), skus: new Set<string>(), soloSinImei: false, noCuadran: false, soloReservadas: false, soloSinStock: false, enviado: new Set<string>(), marcas: new Set<string>(), sinAsociar: false }
  it('valores: distintos y ordenados', () => {
    expect(valores(filas, 'sku')).toEqual(['a1', 'b2', 'c3'])
  })
  it('sin filtros devuelve las mismas filas', () => {
    expect(filtrarColumnas(filas, vacio)).toEqual(filas)
  })
  it('por plataforma y sku, combinados, reutilizando los objetos', () => {
    const r = filtrarColumnas(filas, { ...vacio, plataformas: new Set(['PARTICULARES']) })
    expect(r.map((f) => f.idFila)).toEqual([1, 3, 4])
    expect(r[0]).toBe(filas[0])
    expect(filtrarColumnas(filas, { ...vacio, plataformas: new Set(['PARTICULARES']), skus: new Set(['a1', 'c3']) }).map((f) => f.idFila)).toEqual([3, 4])
  })
  it('solo sin IMEI: editables sin IMEI, enviadas incluidas; el histórico no', () => {
    const con = [...filas, fila({ idFila: 5, estado: 'HISTORICO', editable: false })]
    expect(filtrarColumnas(con, { ...vacio, soloSinImei: true }).map((f) => f.idFila)).toEqual([1, 3])
  })
  it('por «Enviado»: pendientes, etiqueta generada, enviados, ya no pendientes e histórico', () => {
    const con = [
      fila({ idFila: 1 }), fila({ idFila: 2, estado: 'ENVIADA', impresaEn: '2026-11-10T09:00:00' }), fila({ idFila: 3, estado: 'NO_PENDIENTE' }),
      fila({ idFila: 4, estado: 'HISTORICO', editable: false }), fila({ idFila: 5, estado: 'ENVIADA' }),
    ]
    const ids = (e: string[]) => filtrarColumnas(con, { ...vacio, enviado: new Set(e) }).map((f) => f.idFila)
    expect(ids([])).toEqual([1, 2, 3, 4, 5])
    expect(ids(['PENDIENTE'])).toEqual([1])
    expect(ids(['ENVIADO'])).toEqual([2])
    expect(ids(['GENERADA'])).toEqual([5])
    expect(ids(['GENERADA', 'ENVIADO'])).toEqual([2, 5])
    expect(ids(['HISTORICO'])).toEqual([4])
    expect(ids(['NO_PENDIENTE'])).toEqual([3])
    expect(ids(['PENDIENTE', 'NO_PENDIENTE'])).toEqual([1, 3])
  })
  it('un valor elegido que ya no esta entre las filas sigue filtrando (nada oculto)', () => {
    expect(filtrarColumnas(filas, { ...vacio, plataformas: new Set(['Ya no esta']) })).toEqual([])
    expect(filtrarColumnas(filas, { ...vacio, plataformas: new Set(['Ya no esta', 'AMAZON']) }).map((f) => f.idFila)).toEqual([2])
  })
})

describe('envío', () => {
  it('el transportista sin el sufijo técnico', () => {
    expect(nombreTransportista('UPSv2')).toBe('UPS')
    expect(nombreTransportista('GLSSpain')).toBe('GLS')
    expect(nombreTransportista('Correos')).toBe('Correos')
  })
  it('detalle: transportista y seguimiento, lo que haya, o nada', () => {
    expect(detalleEnvio(fila({ transportista: 'UPSv2', seguimiento: '1Z0000000000000001' }))).toBe('UPS · 1Z0000000000000001')
    expect(detalleEnvio(fila({ transportista: 'GLSSpain' }))).toBe('GLS')
    expect(detalleEnvio(fila({ seguimiento: 'ABC' }))).toBe('ABC')
    expect(detalleEnvio(fila())).toBeUndefined()
  })
})

describe('tonoFila', () => {
  it('gris solo el histórico; enviada, no pendiente y pendiente, ninguno', () => {
    expect(tonoFila(fila({ estado: 'HISTORICO', editable: false }))).toBe('gris')
    expect(tonoFila(fila({ estado: 'ENVIADA' }))).toBeNull()
    expect(tonoFila(fila({ estado: 'NO_PENDIENTE' }))).toBeNull()
    expect(tonoFila(fila())).toBeNull()
  })
})

describe('estadoDe', () => {
  it('un estado que la web no conoce se trata como pendiente', () => {
    expect(estadoDe(fila({ estado: 'ALGO_NUEVO' }))).toBe('PENDIENTE')
    expect(estadoDe(fila({ estado: 'HISTORICO' }))).toBe('HISTORICO')
  })
})

describe('filtros combinados', () => {
  const vacio = { plataformas: new Set<string>(), skus: new Set<string>(), soloSinImei: false, noCuadran: false, soloReservadas: false, soloSinStock: false, enviado: new Set<string>(), marcas: new Set<string>(), sinAsociar: false }
  const filas = [
    fila({ idFila: 1, plataforma: 'Web', estado: 'ENVIADA' }),
    fila({ idFila: 2, plataforma: 'Web', estado: 'ENVIADA', imei: '350000000000001' }),
    fila({ idFila: 3, plataforma: 'Amazon', canal: 'AMAZON', estado: 'ENVIADA' }),
    fila({ idFila: 4, plataforma: 'Web' }),
    fila({ idFila: 5, plataforma: 'Web', estado: 'HISTORICO', editable: false }),
  ]
  it('Plataforma + Enviado + Solo sin IMEI a la vez', () => {
    const r = filtrarColumnas(filas, { ...vacio, plataformas: new Set(['PARTICULARES']), enviado: new Set(['GENERADA']), soloSinImei: true })
    expect(r.map((f) => f.idFila)).toEqual([1])
  })
  it('el histórico ya no cae en «Enviados»: tiene su propia casilla', () => {
    expect(filtrarColumnas(filas, { ...vacio, enviado: new Set(['GENERADA']) }).map((f) => f.idFila)).toEqual([1, 2, 3])
    expect(filtrarColumnas(filas, { ...vacio, enviado: new Set(['HISTORICO']) }).map((f) => f.idFila)).toEqual([5])
  })
  it('«no cuadran» deja las del IMEI en naranja (nivel MAL)', () => {
    const f = [fila({ idFila: 1, imei: '350000000000001', nivel: 'MAL' }), fila({ idFila: 2, imei: '350000000000002', nivel: 'AVISO' }), fila({ idFila: 3 })]
    expect(filtrarColumnas(f, { ...vacio, noCuadran: true }).map((x) => x.idFila)).toEqual([1])
  })
})

describe('tiendas', () => {
  const filas = [
    fila({ idFila: 1, canal: 'AMAZON', plataforma: 'AMZ' }), fila({ idFila: 2, canal: 'DISTRIBUIDORES', plataforma: 'Cliente Web A' }),
    fila({ idFila: 3, canal: 'DISTRIBUIDORES', plataforma: 'Cliente Web B' }), fila({ idFila: 4, canal: null, estado: 'HISTORICO', editable: false }),
    fila({ idFila: 5, canal: 'CANAL_NUEVO' }),
  ]
  it('solo las tiendas con filas, en orden y con su recuento; lo sin canal o desconocido, en «Histórico (otros)»', () => {
    expect(tiendasPresentes(filas)).toEqual([
      { valor: 'AMAZON', texto: 'AMZ', n: 1 }, { valor: 'DISTRIBUIDORES', texto: 'Fonestockroom', n: 2 }, { valor: 'OTROS', texto: 'Histórico (otros)', n: 2 },
    ])
  })
  it('filtra por tienda y deja el nombre del cliente en la columna', () => {
    const r = filtrarColumnas(filas, { ...SIN_FILTROS, plataformas: new Set(['DISTRIBUIDORES']) })
    expect(r.map((f) => f.plataforma)).toEqual(['Cliente Web A', 'Cliente Web B'])
    expect(filtrarColumnas(filas, { ...SIN_FILTROS, plataformas: new Set(['OTROS']) }).map((f) => f.idFila)).toEqual([4, 5])
  })
})

describe('contadores', () => {
  it('cada contador aplica solo su filtro y se reconoce como aplicado', () => {
    for (const c of ['filas', 'pendientes', 'sinImei', 'noCuadran'] as const) expect(contadorAplicado(filtrosDeContador(c))).toBe(c)
    expect(filtrosDeContador('pendientes').enviado).toEqual(new Set(['PENDIENTE']))
    expect(filtrosDeContador('filas')).toEqual(SIN_FILTROS)
  })
  it('una combinación que no es la de ningún contador no marca ninguno; con algún filtro hay filtros', () => {
    expect(contadorAplicado({ ...SIN_FILTROS, soloSinImei: true, noCuadran: true })).toBeNull()
    expect(contadorAplicado({ ...SIN_FILTROS, plataformas: new Set(['PARTICULARES']) })).toBeNull()
    expect(hayFiltros(SIN_FILTROS)).toBe(false)
    expect(hayFiltros({ ...SIN_FILTROS, noCuadran: true })).toBe(true)
  })
})

describe('estadoPantalla y recuentoEstados', () => {
  const con = [
    fila({ idFila: 1 }),
    fila({ idFila: 2, estado: 'ENVIADA', envioFecha: '2026-11-09T10:00:00' }),
    fila({ idFila: 3, estado: 'ENVIADA', envioFecha: '2026-11-09T10:00:00', impresaEn: '2026-11-10T09:00:00' }),
    fila({ idFila: 4, estado: 'NO_PENDIENTE' }),
    fila({ idFila: 5, estado: 'HISTORICO', editable: false }),
    fila({ idFila: 6, estado: 'ENVIADA', impresaEn: '2026-11-10T09:00:00' }),
  ]
  it('ENVIADA sin impresión es «etiqueta generada»; con impresión, «enviado»; el resto, el del servidor', () => {
    expect(con.map(estadoPantalla)).toEqual(['PENDIENTE', 'GENERADA', 'ENVIADO', 'NO_PENDIENTE', 'HISTORICO', 'ENVIADO'])
  })
  it('cuenta cada estado de pantalla en una pasada', () => {
    expect(recuentoEstados(con)).toEqual({ PENDIENTE: 1, FALTA_ENVIAR: 0, GENERADA: 1, ENVIADO: 2, NO_PENDIENTE: 1, CANCELADO: 0, HISTORICO: 1 })
  })
})

describe('«falta por enviar» (envío parcial de web)', () => {
  const enviada = { estado: 'ENVIADA', envioFecha: '2026-11-09T10:30:00' }
  const marcada = (p = {}) => fila({ ...enviada, faltaEnviarEn: '2026-11-10T09:00:00', ...p })

  it('una ENVIADA con marca es FALTA_ENVIAR, tenga o no la etiqueta impresa, y cuenta como pendiente', () => {
    expect(estadoPantalla(marcada())).toBe('FALTA_ENVIAR')
    expect(estadoPantalla(marcada({ impresaEn: '2026-11-10T08:00:00' }))).toBe('FALTA_ENVIAR')
    expect(esPendiente(marcada())).toBe(true)
    expect(esPendiente(fila(enviada))).toBe(false)
  })

  it('con otro estado del servidor la marca se ignora', () => {
    expect(estadoPantalla(fila({ estado: 'PENDIENTE', faltaEnviarEn: '2026-11-10T09:00:00' }))).toBe('PENDIENTE')
    expect(estadoPantalla(fila({ estado: 'NO_PENDIENTE', faltaEnviarEn: '2026-11-10T09:00:00' }))).toBe('NO_PENDIENTE')
    expect(estadoPantalla(fila({ estado: 'HISTORICO', editable: false, faltaEnviarEn: '2026-11-10T09:00:00' }))).toBe('HISTORICO')
  })

  it('el contador de pendientes la incluye', () => {
    expect(recuento([fila(), marcada({ idFila: 2 }), fila({ ...enviada, idFila: 3 })]).pendientes).toBe(2)
  })

  it('el filtro «Pendientes» la deja ver y «Falta por enviar» deja solo esas; el recuento de Pendientes la incluye', () => {
    const filas = [fila({ idFila: 1 }), marcada({ idFila: 2 }), fila({ ...enviada, idFila: 3 })]
    const con = (...v: string[]) => filtrarColumnas(filas, { ...SIN_FILTROS, enviado: new Set(v) }).map((x) => x.idFila)
    expect(con('PENDIENTE')).toEqual([1, 2])
    expect(con('FALTA_ENVIAR')).toEqual([2])
    expect(con('GENERADA')).toEqual([3])
    expect(recuentoEstados(filas)).toMatchObject({ PENDIENTE: 2, FALTA_ENVIAR: 1, GENERADA: 1 })
  })
})

describe('numerosDePedido', () => {
  const p = (idFila: number, pedido: string, extra = {}) => fila({ idFila, pedido, canal: 'PARTICULARES', ...extra })

  it('numera «1/3», «2/3», «3/3» las filas de un mismo pedido en el orden de la lista; un pedido de una fila no lleva marca', () => {
    const n = numerosDePedido([p(1, 'A'), p(2, 'B'), p(3, 'A'), p(4, 'A')])
    expect([...n]).toEqual([[1, '1/3'], [3, '2/3'], [4, '3/3']])
  })

  it('el mismo pedido en otro canal es otro pedido, y el histórico no cuenta', () => {
    const n = numerosDePedido([p(1, 'A'), p(2, 'A', { canal: 'AMAZON' }), p(3, 'A', { estado: 'HISTORICO', editable: false })])
    expect(n.size).toBe(0)
  })
})

describe('marcas de la fila', () => {
  const marca = (m: string | null, p: Parameters<typeof fila>[0] = {}) => fila({ marca: m, ...p })
  it('«Cancelado» gana a todo en el estado de pantalla (también a «falta por enviar»), pero no al histórico', () => {
    expect(estadoPantalla(marca('CANCELADO'))).toBe('CANCELADO')
    expect(estadoPantalla(marca('CANCELADO', { estado: 'ENVIADA', faltaEnviarEn: '2026-11-10T09:05:00', impresaEn: '2026-11-10T10:00:00' }))).toBe('CANCELADO')
    expect(estadoPantalla(marca('CANCELADO', { estado: 'NO_PENDIENTE' }))).toBe('CANCELADO')
    expect(estadoPantalla(marca('CANCELADO', { estado: 'HISTORICO', editable: false }))).toBe('HISTORICO')
    expect(estadoPantalla(marca('EN_REVISION'))).toBe('PENDIENTE')
    expect(estadoPantalla(marca('ESPERA_STOCK', { estado: 'ENVIADA' }))).toBe('GENERADA')
  })
  it('cuentan como pendientes las sin marca, ESPERA_STOCK, EN_REVISION y PENDIENTE_COLOR; CANCELADO no', () => {
    const filas = [marca(null, { idFila: 1 }), marca('ESPERA_STOCK', { idFila: 2 }), marca('EN_REVISION', { idFila: 3 }), marca('PENDIENTE_COLOR', { idFila: 4 }), marca('CANCELADO', { idFila: 5 })]
    expect(filas.map(esPendiente)).toEqual([true, true, true, true, false])
    expect(recuento(filas).pendientes).toBe(4)
    expect(recuentoEstados(filas)).toMatchObject({ PENDIENTE: 4, CANCELADO: 1 })
  })
  it('el lector salta a las editables sin IMEI salvo con ESPERA_STOCK, EN_REVISION o CANCELADO', () => {
    expect(saltaElLector(marca(null))).toBe(true)
    expect(saltaElLector(marca('PENDIENTE_COLOR'))).toBe(true)
    for (const m of ['ESPERA_STOCK', 'EN_REVISION', 'CANCELADO']) expect(saltaElLector(marca(m))).toBe(false)
    expect(saltaElLector(marca(null, { imei: '350000000000001' }))).toBe(false)
    expect(saltaElLector(marca(null, { editable: false }))).toBe(false)
  })
  it('recuentoMarcas cuenta solo las marcas que hay, y el filtro «Con marca» deja las filas con esas marcas', () => {
    const filas = [marca(null, { idFila: 1 }), marca('ESPERA_STOCK', { idFila: 2 }), marca('CANCELADO', { idFila: 3 }), marca('CANCELADO', { idFila: 4 })]
    expect(recuentoMarcas(filas)).toEqual({ ESPERA_STOCK: 1, CANCELADO: 2 })
    expect(filtrarColumnas(filas, { ...SIN_FILTROS, marcas: new Set(['CANCELADO']) }).map((f) => f.idFila)).toEqual([3, 4])
    expect(filtrarColumnas(filas, { ...SIN_FILTROS, marcas: new Set(['CANCELADO', 'ESPERA_STOCK']) }).map((f) => f.idFila)).toEqual([2, 3, 4])
    expect(filtrarColumnas(filas, SIN_FILTROS)).toBe(filas)
    expect(hayFiltros({ ...SIN_FILTROS, marcas: new Set(['CANCELADO']) })).toBe(true)
    expect(contadorAplicado({ ...SIN_FILTROS, marcas: new Set(['CANCELADO']) })).toBeNull()
  })
  it('textoMarca: los cuatro textos y, de una desconocida, el valor tal cual', () => {
    expect(['ESPERA_STOCK', 'EN_REVISION', 'PENDIENTE_COLOR', 'CANCELADO'].map(textoMarca)).toEqual(['En espera de stock', 'En revisión', 'Pendiente de color', 'Cancelado'])
    expect(textoMarca('OTRA')).toBe('OTRA')
  })
})

describe('asociacion en Amazon', () => {
  const asociada = { asociadaEn: '2026-11-13T09:30:00', asociadaOrigen: 'LIBRO' }
  it('sinAsociar: solo Amazon y Amazon Stockroom sin asociadaEn; las webs y el historico nunca', () => {
    expect(sinAsociar(filaAmazon())).toBe(true)
    expect(sinAsociar(filaAmazon({ canal: 'AMAZON_STOCKROOM' }))).toBe(true)
    expect(sinAsociar(filaAmazon(asociada))).toBe(false)
    expect(sinAsociar(fila({ canal: 'PARTICULARES' }))).toBe(false)
    expect(sinAsociar(fila({ canal: null, estado: 'HISTORICO' }))).toBe(false)
  })
  it('pedidoVisible: el numero, salvo en Amazon sin asociar', () => {
    expect(pedidoVisible(filaAmazon({ pedido: 'X' }))).toBeNull()
    expect(pedidoVisible(filaAmazon({ pedido: 'X', ...asociada }))).toBe('X')
    expect(pedidoVisible(fila({ pedido: 'W' }))).toBe('W')
  })
  it('numerosDePedido: en Amazon solo entre las asociadas', () => {
    const n = numerosDePedido([
      filaAmazon({ idFila: 1, pedido: 'A', ...asociada }), filaAmazon({ idFila: 2, pedido: 'A' }), filaAmazon({ idFila: 3, pedido: 'A', ...asociada }),
      filaAmazon({ idFila: 4, pedido: 'B' }), filaAmazon({ idFila: 5, pedido: 'B' }),
    ])
    expect([...n]).toEqual([[1, '1/2'], [3, '2/2']])
  })
  it('el filtro Sin asociar deja las de Amazon sin asociar, cuenta y cuenta como filtro', () => {
    const filas = [filaAmazon({ idFila: 1 }), filaAmazon({ idFila: 2, ...asociada }), fila({ idFila: 3 })]
    expect(filtrarColumnas(filas, { ...SIN_FILTROS, sinAsociar: true }).map((f) => f.idFila)).toEqual([1])
    expect(recuentoSinAsociar(filas)).toBe(1)
    expect(hayFiltros({ ...SIN_FILTROS, sinAsociar: true })).toBe(true)
    expect(contadorAplicado({ ...SIN_FILTROS, sinAsociar: true })).toBeNull()
  })
  it.each([
    ['REPETIDO_EN_LIBRO', 'el libro pone este IMEI en dos pedidos'],
    ['NO_EN_NSYS', 'el IMEI del libro no está en NSYS'],
    ['OTRO_MODELO', 'el móvil del libro no cuadra con el pedido'],
  ])('textoRevisar, motivo del libro que manda: %s', (motivo, texto) => {
    expect(textoRevisar(motivo)).toBe(texto)
  })
  it('textoRevisar: los cuatro motivos en palabras y uno desconocido tal cual', () => {
    expect(['SIN_HUECO', 'YA_SALIO', 'PEDIDO_AJENO', 'CANCELADO', 'OTRO'].map(textoRevisar)).toEqual([
      'el pedido no tiene hueco', 'el móvil ya salió en otro pedido', 'el pedido no está en el ERP', 'solo quedan filas canceladas', 'OTRO',
    ])
  })
})

describe('fecha de salida: filtros y contadores', () => {
  const HOY = '2026-11-18'
  const FILAS = [
    fila({ idFila: 1, fechaSalida: '2026-11-18' }),
    fila({ idFila: 2, fechaSalida: '2026-11-17' }),
    fila({ idFila: 3, fechaSalida: '2026-11-19' }),
    fila({ idFila: 4, fechaSalida: null }),
    fila({ idFila: 5, estado: 'ENVIADA', faltaEnviarEn: '2026-11-16T09:00:00', fechaSalida: '2026-11-17' }),
  ]
  const ids = (e: string) => filtrarColumnas(FILAS, { ...SIN_FILTROS, enviado: new Set([e]) }, HOY).map((f) => f.idFila)

  it('«Sale hoy» y «Con retraso» filtran por el nivel de salida', () => {
    expect(ids('SALE_HOY')).toEqual([1])
    expect(ids('CON_RETRASO')).toEqual([2, 5])
    expect(ids('PENDIENTE')).toEqual([1, 2, 3, 4, 5])
  })
  it('recuentoSalida cuenta las dos en una pasada', () => {
    expect(recuentoSalida(FILAS, HOY)).toEqual({ hoy: 1, retraso: 2 })
  })
  it('una web cuenta en «salen hoy» su primer y su segundo día', () => {
    const f = fila({ estado: 'PENDIENTE', canal: 'PARTICULARES', salidaDesde: '2026-11-23', fechaSalida: '2026-11-24' })
    expect(recuentoSalida([f], '2026-11-23')).toEqual({ hoy: 1, retraso: 0 })
    expect(recuentoSalida([f], '2026-11-24')).toEqual({ hoy: 1, retraso: 0 })
    expect(recuentoSalida([f], '2026-11-25')).toEqual({ hoy: 0, retraso: 1 })
    expect(recuentoSalida([f], '2026-11-22')).toEqual({ hoy: 0, retraso: 0 })
  })
  it('los contadores «salen hoy» y «con retraso» aplican su filtro y se reconocen', () => {
    expect(contadorAplicado(filtrosDeContador('saleHoy'))).toBe('saleHoy')
    expect(contadorAplicado(filtrosDeContador('conRetraso'))).toBe('conRetraso')
    expect(hayFiltros(filtrosDeContador('saleHoy'))).toBe(true)
  })
})

describe('periodo estricto (0.9.38): separarPorPeriodo y avisoFuera', () => {
  const D = '2026-11-20', H = '2026-11-23', HOY = '2026-11-23'
  const pend = (id: number, fecha: string, p = {}) => fila({ idFila: id, fecha, ...p })
  const RECIBIDAS = [
    pend(1, '2026-11-05', { fechaSalida: '2026-11-07' }),                  // fuera antes, con retraso
    pend(2, '2026-11-14', { marca: 'CANCELADO' }),                          // cancelada abierta de fuera: ni aviso ni «Ver»
    pend(3, '2026-11-16', { fechaSalida: '2026-11-24' }),                   // fuera antes
    pend(4, '2026-11-20'),                                                 // primer día: dentro
    pend(5, '2026-11-21', { estado: 'ENVIADA', envioFecha: '2026-11-21T10:00:00' }),
    pend(6, '2026-11-23'),                                                 // último día: dentro
    pend(7, '2026-11-12', { estado: 'ENVIADA', envioFecha: '2026-11-12T10:00:00', faltaEnviarEn: '2026-11-13T09:00:00' }), // falta por enviar de fuera
  ]

  it('deja en el periodo solo las de esas fechas (los dos extremos incluidos), en el mismo orden', () => {
    expect(separarPorPeriodo(RECIBIDAS, D, H).delPeriodo.map((f) => f.idFila)).toEqual([4, 5, 6])
  })
  it('fuera: los pendientes (y «Falta por enviar») de otras fechas; nunca los cancelados', () => {
    expect(separarPorPeriodo(RECIBIDAS, D, H).fuera.map((f) => f.idFila)).toEqual([1, 3, 7])
  })
  it('una fila con la fecha con hora también cuenta por su día', () => {
    expect(separarPorPeriodo([pend(1, '2026-11-23T22:30:00')], D, H).delPeriodo).toHaveLength(1)
  })
  it('el aviso cuenta los de fuera, los que van con retraso y de qué lado quedan', () => {
    const { fuera } = separarPorPeriodo(RECIBIDAS, D, H)
    expect(avisoFuera(fuera, D, H, HOY)).toEqual({ n: 3, conRetraso: 1, donde: 'antes' })
    expect(avisoFuera([pend(1, '2026-11-25')], D, H, HOY)).toEqual({ n: 1, conRetraso: 0, donde: 'despues' })
    expect(avisoFuera([pend(1, '2026-11-01'), pend(2, '2026-11-25')], D, H, HOY)?.donde).toBe('ambos')
  })
  it('sin pendientes de fuera no hay aviso', () => {
    expect(avisoFuera([], D, H, HOY)).toBeNull()
  })
  it('textoAvisoFuera: singular, plural, lado y retraso', () => {
    expect(textoAvisoFuera({ n: 3, conRetraso: 1, donde: 'antes' }, D, H)).toBe('Hay 3 pendientes de antes del 20/11 (1 con retraso).')
    expect(textoAvisoFuera({ n: 1, conRetraso: 0, donde: 'despues' }, D, H)).toBe('Hay 1 pendiente de después del 23/11.')
    expect(textoAvisoFuera({ n: 2, conRetraso: 2, donde: 'ambos' }, D, H)).toBe('Hay 2 pendientes fuera de estas fechas (2 con retraso).')
  })
})

describe('ordenarPorSku (0.9.39)', () => {
  const F = [
    fila({ idFila: 1, sku: 'i14128NegroA' }), fila({ idFila: 2, sku: 'i13128AzulA' }), fila({ idFila: 3, sku: null }),
    fila({ idFila: 4, sku: 'i14128NegroA' }), fila({ idFila: 5, sku: 'i12064BlancoB' }),
  ]
  const ids = (l: { idFila: number }[]) => l.map((f) => f.idFila)
  it('sin orden devuelve la misma lista', () => {
    expect(ordenarPorSku(F, null)).toBe(F)
  })
  it('creciente por modelo; a igual SKU, el orden de siempre; sin SKU al final', () => {
    expect(ids(ordenarPorSku(F, 'asc'))).toEqual([5, 2, 1, 4, 3])
  })
  it('decreciente por modelo; a igual SKU sigue el orden de siempre; sin SKU también al final', () => {
    expect(ids(ordenarPorSku(F, 'desc'))).toEqual([1, 4, 2, 5, 3])
  })
  it('por modelo en orden de tienda y, dentro, la capacidad como número (64 antes que 128 y 256)', () => {
    const G = ['i12Pro256OroA', 'i13128AzulA', 'i12256NegroA', 'i1264NegroA', 'i12128NegroB', 'i12128AzulA', 'i8Plus64RojoA']
      .map((sku, i) => fila({ idFila: i + 1, sku }))
    const skus = (l: { sku: string | null }[]) => l.map((f) => f.sku)
    expect(skus(ordenarPorSku(G, 'asc'))).toEqual(['i8Plus64RojoA', 'i1264NegroA', 'i12128AzulA', 'i12128NegroB', 'i12256NegroA', 'i12Pro256OroA', 'i13128AzulA'])
    // Decreciente: el modelo al revés; dentro de cada modelo, la capacidad sigue de menor a mayor.
    expect(skus(ordenarPorSku(G, 'desc'))).toEqual(['i13128AzulA', 'i12Pro256OroA', 'i1264NegroA', 'i12128AzulA', 'i12128NegroB', 'i12256NegroA', 'i8Plus64RojoA'])
  })
  it('«eSIM» va entre el modelo y la capacidad: i16eSIM es un iPhone 16 (no un 16e); el 16e va después del 16', () => {
    const G = ['i16e128NegroA', 'i16eSIM128AzulA', 'i16128AzulA', 'i16plusesim256azula100'].map((sku, i) => fila({ idFila: i + 1, sku }))
    expect(ordenarPorSku(G, 'asc').map((f) => f.sku)).toEqual(['i16128AzulA', 'i16eSIM128AzulA', 'i16e128NegroA', 'i16plusesim256azula100'])
  })
  it('un SKU que no se entiende va después de los que sí (por orden alfabético) y antes de los vacíos', () => {
    const G = [fila({ idFila: 1, sku: null }), fila({ idFila: 2, sku: 'zRaro' }), fila({ idFila: 3, sku: 'i13128AzulA' })]
    expect(ids(ordenarPorSku(G, 'asc'))).toEqual([3, 2, 1])
    expect(ids(ordenarPorSku(G, 'desc'))).toEqual([3, 2, 1])
  })
  it('lo escrito a mano en la hoja: sin «i», con espacios o «: » delante, se entiende igual; el texto libre no', () => {
    expect(partesSkuPedido('13128AzulA100')).toMatchObject({ modelo: MODELOS_ORDENADOS.indexOf('13'), capacidad: 128 })
    expect(partesSkuPedido(' i13PROMAX128GrafitoA-100')).toMatchObject({ modelo: MODELOS_ORDENADOS.indexOf('13promax'), capacidad: 128 })
    expect(partesSkuPedido(': i14128BlancoA')).toMatchObject({ modelo: MODELOS_ORDENADOS.indexOf('14'), capacidad: 128 })
    expect(partesSkuPedido('15PROESIM1024NegroA')).toMatchObject({ modelo: MODELOS_ORDENADOS.indexOf('15pro'), capacidad: 1024, esim: true })
    expect(partesSkuPedido('MANDAR UN 15 PRO MAX ESIM 512 AZUL')).toBeNull()
    expect(partesSkuPedido('i15RosaA')).toBeNull()
  })
  it('siguienteOrdenSku: A-Z, Z-A y vuelta al orden de siempre', () => {
    expect([siguienteOrdenSku(null), siguienteOrdenSku('asc'), siguienteOrdenSku('desc')]).toEqual(['asc', 'desc', null])
  })
})

describe('reservadas y sin stock', () => {
  const filas = [
    fila({ idFila: 1 }),
    fila({ idFila: 2, imeiReservado: '350000000000010', reservadaEn: '2026-11-24T10:00:00' }),
    fila({ idFila: 3, marca: 'EN_REVISION' }),
    fila({ idFila: 4, marca: 'CANCELADO', imeiReservado: '350000000000011' }),
    fila({ idFila: 5, imei: '350000000000012', imeiReservado: '350000000000013' }),
    fila({ idFila: 6, estado: 'HISTORICO', editable: false }),
    fila({ idFila: 7, estado: 'ENVIADA' }),
    fila({ idFila: 8, estado: 'ENVIADA', imeiReservado: '350000000000014' }),
  ]
  it('reservadas y sin stock: solo pendientes (las que el ERP intenta reservar); sin IMEI sigue contando las enviadas', () => {
    expect(recuento(filas)).toMatchObject({ sinImei: 5, reservadas: 1, sinStock: 1 })
  })
  it('sus filtros dejan solo esas filas y cada contador se reconoce', () => {
    expect(filtrarColumnas(filas, { ...SIN_FILTROS, soloReservadas: true }).map((f) => f.idFila)).toEqual([2])
    expect(filtrarColumnas(filas, { ...SIN_FILTROS, soloSinStock: true }).map((f) => f.idFila)).toEqual([1])
    for (const c of ['reservadas', 'sinStock'] as const) expect(contadorAplicado(filtrosDeContador(c))).toBe(c)
    expect(hayFiltros(filtrosDeContador('sinStock'))).toBe(true)
    expect(contadorAplicado({ ...SIN_FILTROS, soloReservadas: true, soloSinImei: true })).toBeNull()
  })
})

describe('acumularVista (vista fija como en Excel)', () => {
  const sin = { ...SIN_FILTROS, soloSinImei: true }
  const HOY = '2026-11-25'
  const ids = (r: { filas: { idFila: number }[] }) => r.filas.map((f) => f.idFila)
  it('la que deja de cumplir se queda; la nueva que cumple entra; la nueva que no cumple no; la que deja de llegar sale', () => {
    const r1 = acumularVista(vistaVacia(), [fila({ idFila: 1 }), fila({ idFila: 2, imei: '350000000000017' })], sin, HOY)
    expect(ids(r1)).toEqual([1])
    const ahora = [fila({ idFila: 1, imei: '350000000000025' }), fila({ idFila: 2 }), fila({ idFila: 3 }), fila({ idFila: 4, imei: '350000000000033' })]
    // 1 ya tiene IMEI pero se queda; 2 ya no tiene IMEI pero era conocida: no entra; 3 es nueva y cumple; 4 es nueva y no cumple.
    const r2 = acumularVista(r1.vista, ahora, sin, HOY)
    expect(ids(r2)).toEqual([1, 3])
    expect(ids(acumularVista(r2.vista, [fila({ idFila: 3 })], sin, HOY))).toEqual([3])
  })
  it('es pura: no toca la vista que recibe y, sin filas nuevas, devuelve la misma', () => {
    const v0 = vistaVacia()
    const r1 = acumularVista(v0, [fila({ idFila: 1 })], sin, HOY)
    expect(v0.conocidas.size).toBe(0)
    expect(r1.vista).not.toBe(v0)
    expect(acumularVista(r1.vista, [fila({ idFila: 1 })], sin, HOY).vista).toBe(r1.vista)
  })
  it('sin filtros de columna es todo lo recibido', () => {
    expect(acumularVista(vistaVacia(), [fila({ idFila: 1 }), fila({ idFila: 2, imei: '350000000000017' })], SIN_FILTROS, HOY).filas).toHaveLength(2)
  })
  it('respeta el orden de las filas recibidas', () => {
    const { vista } = acumularVista(vistaVacia(), [fila({ idFila: 1 }), fila({ idFila: 2 })], sin, HOY)
    expect(ids(acumularVista(vista, [fila({ idFila: 2 }), fila({ idFila: 1 })], sin, HOY))).toEqual([2, 1])
  })
})

describe('textoEstado de una línea del Simulador', () => {
  it('NO_PENDIENTE con IMEI: «IMEI en el Simulador»', () => {
    const f = fila({ canal: 'SIMULADOR', estado: 'NO_PENDIENTE', imei: '350000000000001' })
    expect(textoEstado(f, estadoPantalla(f))).toBe('IMEI en el Simulador')
  })
  it('NO_PENDIENTE sin IMEI: «Ya no está en el Simulador»', () => {
    const f = fila({ canal: 'SIMULADOR', estado: 'NO_PENDIENTE', imei: null })
    expect(textoEstado(f, estadoPantalla(f))).toBe('Ya no está en el Simulador')
  })
  it('Pendiente sigue igual, y una de ShippyPro sigue diciendo «Ya no está en ShippyPro»', () => {
    const p = fila({ canal: 'SIMULADOR', estado: 'PENDIENTE' })
    expect(textoEstado(p, estadoPantalla(p))).toBe('Pendiente')
    const s = fila({ canal: 'DISTRIBUIDORES', estado: 'NO_PENDIENTE', imei: '350000000000001' })
    expect(textoEstado(s, estadoPantalla(s))).toBe('Ya no está en ShippyPro')
  })
})

describe('1.1.0: el aviso del IMEI reservado', () => {
  const reservada = (p: Parameters<typeof fila>[0] = {}) => fila({ imei: null, imeiReservado: '350000000000777', ...p })
  it('la celda reservada se pinta con el aviso del reservado', () => {
    expect(claseCelda(reservada({ nivel: 'OK', detalle: { sim: null, na: true, ms: false, dato: null, trabajos: [], color: null } }))).toBe('na')
    expect(claseCelda(reservada({ nivel: 'MAL', motivo: 'COLOR' }))).toBe('mal')
    expect(claseCelda(reservada({ nivel: 'MAL', motivo: 'EN_OTRA_FILA' }))).toBe('rojo')
    expect(claseCelda(fila({ imei: null }))).toBe('vacia')
  })
  it('un reservado que no cuadra no cuenta en «no cuadran»', () => {
    expect(noCuadra(reservada({ nivel: 'MAL', motivo: 'COLOR' }))).toBe(false)
    expect(noCuadra(fila({ imei: '350000000000555', nivel: 'MAL', motivo: 'COLOR' }))).toBe(true)
  })
})

describe('1.2.0: yaNoEsta', () => {
  it('es verdadero para «Ya no está en ShippyPro» y «Ya no está en el Simulador» (sin IMEI)', () => {
    expect(yaNoEsta(fila({ estado: 'NO_PENDIENTE' }))).toBe(true)
    expect(yaNoEsta(fila({ estado: 'NO_PENDIENTE', canal: 'SIMULADOR', imei: null }))).toBe(true)
  })
  it('es falso para el Simulador con IMEI (terminada), pendientes, enviadas, histórico y canceladas', () => {
    expect(yaNoEsta(fila({ estado: 'NO_PENDIENTE', canal: 'SIMULADOR', imei: '350000000000001' }))).toBe(false)
    expect(yaNoEsta(fila({ estado: 'PENDIENTE' }))).toBe(false)
    expect(yaNoEsta(fila({ estado: 'ENVIADA' }))).toBe(false)
    expect(yaNoEsta(fila({ estado: 'HISTORICO', editable: false }))).toBe(false)
    expect(yaNoEsta(fila({ estado: 'NO_PENDIENTE', marca: 'CANCELADO' }))).toBe(false)
  })
})

describe('siguienteSinImei', () => {
  const filas = [
    fila({ idFila: 1 }),
    fila({ idFila: 2, imei: '350000000000022' }),
    fila({ idFila: 3, editable: false }),
    fila({ idFila: 4 }),
    fila({ idFila: 5 }),
  ]
  it('da la siguiente fila editable y sin IMEI después de la dada', () => {
    expect(siguienteSinImei(filas, 1, {})).toBe(4)
  })
  it('se salta las que tienen una lectura no válida', () => {
    expect(siguienteSinImei(filas, 1, { 4: {} })).toBe(5)
  })
  it('sin ninguna después, null; si la dada no está, busca desde el principio', () => {
    expect(siguienteSinImei(filas, 5, {})).toBeNull()
    expect(siguienteSinImei(filas, 99, {})).toBe(1)
  })
})
