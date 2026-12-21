import type { MovilBuscado, MovilStock } from '@/shared/api/client'
import { MODELOS_ORDENADOS } from '@/shared/lib/modelos'
import { CAJA_LISTOS, diaNsys, esCajaDeTaller, nombreModeloNsys } from '@/shared/lib/telefonoNsys'
import { esNa } from './grado'
import { lineasAviso, partesAviso, type AvisoFila } from '../pedidos/filas'
import { CON_DESCUADRE, quienLoTiene, SIN_ASIGNAR, type Quien } from './quien'

/** Reglas puras de «Stock de teléfonos» (0.9.17, spec «Pieza 1 del módulo de teléfonos» §9.2; 0.9.18, spec «Columna
 *  compacta, SKU, Quién lo tiene y Revisado» §4): una fila por modelo con sus capacidades, pestañas de capacidad, filtros
 *  por color, grado, batería, ubicación y técnico, y el orden de la tabla. */

/** Un móvil del stock con «Quién lo tiene» ya calculado a la hora de la carga. */
export type Movil = MovilStock & { quien: Quien }
export type Dimension = 'color' | 'grado' | 'bateria' | 'ubicacion' | 'tecnico'
export type Filtros = Record<Dimension, ReadonlySet<string>>
export type Opcion = { valor: string; cuenta: number }
export type Reparto = { listos: number; taller: number; revision: number }
export type Capacidad = { capacidad: string; stock: number }
/** Una fila de la columna lateral (spec §4.1): un modelo con su total en stock, sus capacidades y el reparto listos /
 *  taller / revisión. `moviles`: los que se ven del modelo (con el interruptor apagado, solo el stock). */
export type ModeloLista = { clave: string; total: number; reservados: number; capacidades: Capacidad[]; reparto: Reparto; moviles: Movil[] }
export type Reserva = NonNullable<MovilStock['reserva']>

/** Reservado para un pedido de Pedidos y ya en «Pedidos realizados» (de pedido por el descuento del bot): ayuda visual, no cambia
 *  si cuenta como stock. 1.2.0: un reservado que sigue en stock, o en otra caja, se ve como cualquier otro (sin etiqueta), para no
 *  confundir. */
export const esReservado = (m: MovilStock): boolean => m.reserva != null && m.estado === 'DE_PEDIDO'

/** Se enseña: lo que cuenta, siempre; un reservado que no cuenta, con «Ver reservados»; el resto de lo que no cuenta, con «Ver
 *  también lo que no cuenta como stock». */
export const seVe = (m: MovilStock, verNoCuenta: boolean, verReservados: boolean): boolean =>
  cuentaComoStock(m) || (esReservado(m) ? verReservados : verNoCuenta)

const NOMBRE_CANAL: Record<string, string> = { AMAZON: 'Amazon', AMAZON_STOCKROOM: 'Amazon Stockroom', DISTRIBUIDORES: 'Distribuidores', PARTICULARES: 'Particulares', BACKIPHONE: 'BackiPhone', SIMULADOR: 'Simulador' }
const esAmazon = (r: Reserva) => r.canal === 'AMAZON' || r.canal === 'AMAZON_STOCKROOM'

/** «RESERVADO · Cliente · 10482»; Amazon: «RESERVADO · Amazon · …2222222» (sin asociar, sin pedido); web sin cliente: «Web». */
export function textoReserva(r: Reserva): string {
  const quien = esAmazon(r) ? 'Amazon' : r.cliente ?? 'Web'
  const pedido = r.pedido ? (esAmazon(r) ? `…${r.pedido.slice(-7)}` : r.pedido) : null
  return ['RESERVADO', quien, pedido].filter(Boolean).join(' · ')
}

/** El aviso de la reserva (lo que Pedidos pintaría en la celda del IMEI) con los trabajos abiertos del móvil; null si no hay nada
 *  que avisar (1.2.0). */
export function avisoDeReserva(m: MovilStock): AvisoFila | null {
  const a = m.reserva?.aviso
  if (a == null && !m.trabajos.length) return null
  return {
    nivel: a?.nivel ?? 'OK', // solo trabajos abiertos: partesAviso solo mira 'MAL', así que 'OK' no añade nada
    motivo: a?.motivo ?? null,
    skuMovil: m.sku ?? null,
    detalle: { sim: a?.sim ?? null, na: a?.na ?? false, ms: a?.ms ?? false, dato: a?.dato ?? null, trabajos: m.trabajos, color: null },
  }
}

/** El color de la etiqueta RESERVADO: el del aviso más fuerte de su reserva (rojo > naranja > ámbar); null = azul de siempre. */
export function tonoReserva(m: MovilStock): 'rojo' | 'naranja' | 'ambar' | null {
  const a = avisoDeReserva(m)
  if (!a) return null
  const tonos = partesAviso(a).map((p) => p.tono)
  return (['rojo', 'naranja', 'ambar'] as const).find((t) => tonos.includes(t)) ?? null
}

/** Las frases del aviso de la reserva, para el title. */
export const frasesReserva = (m: MovilStock): string[] => {
  const a = avisoDeReserva(m)
  return a ? lineasAviso(a) : []
}

/** El title de la etiqueta. `deNsys`: el móvil ya sale «de pedido» en NSYS (lo descontó el bot). `avisos`: las frases del aviso. */
export function tituloReserva(r: Reserva, deNsys: boolean, avisos: string[] = []): string {
  const canal = r.canal ? NOMBRE_CANAL[r.canal] ?? r.canal : null
  const quien = esAmazon(r) ? canal ?? 'Amazon' : `${r.cliente ?? 'Web'}${canal ? ` (${canal})` : ''}`
  return [
    `Reservado para el pedido ${r.pedido ?? 'aún sin asociar'} de ${quien}`,
    r.desde ? `Desde el ${r.desde.slice(8, 10)}/${r.desde.slice(5, 7)} ${r.desde.slice(11, 16)}` : null,
    deNsys ? 'En NSYS ya sale vendido (el bot), pero aún no se ha picado.' : null,
    'Si logística pica otro móvil, este vuelve a stock solo.',
    ...avisos,
  ].filter(Boolean).join('\n')
}

/** Una pestaña de capacidad de la cabecera del modelo (spec §4.3): `capacidad` null es «Todas»; `activa`, que tiene algo
 *  que enseñar. */
export type Pestana = { capacidad: string | null; stock: number; activa: boolean }

/** 1.5.0 (spec «selector SIM física / eSIM»): el tipo de SIM de un móvil, de `esEsim` de NSYS. */
export type Sim = 'fisica' | 'esim'
/** Una pestaña del selector de SIM de la cabecera del modelo: `sim` null es «Todas»; `activa`, que tiene algo que enseñar. */
export type PestanaSim = { sim: Sim | null; stock: number; activa: boolean }

export const simDe = (m: MovilStock): Sim => (m.esEsim ? 'esim' : 'fisica')
/** ¿Es del tipo de SIM elegido? null («Todas») deja pasar todo. */
export const pasaSim = (m: MovilStock, sim: Sim | null): boolean => sim === null || simDe(m) === sim

export const FILTROS_VACIOS: Filtros = { color: new Set(), grado: new Set(), bateria: new Set(), ubicacion: new Set(), tecnico: new Set() }
export const BATERIA_NUEVA = 'Nueva (100 %)'
export const BATERIA_ORIGINAL = 'Original'
export const SIN_DATO = '—'
export const ORDEN_GRADOS: readonly string[] = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C', 'MsA+', 'MsA', 'MsA-', 'MsB', 'MsC', 'Ms', 'ID', 'n/a']
/** Las opciones del filtro «Técnico» que no son un técnico: van al final, tras una línea. */
const ESPECIALES_TECNICO: readonly string[] = [SIN_ASIGNAR, CON_DESCUADRE]

/** Añade «Quién lo tiene» a cada móvil. `ahora`: milisegundos de la carga (`dataUpdatedAt`), para el límite del descuadre.
 *  El «N/A» de NSYS (con cualquier mayúscula o espacio) queda como «n/a», para que filtro, tabla y orden lo vean como uno (1.11.2). */
export function preparar(moviles: MovilStock[], ahora: number): Movil[] {
  return moviles.map((m) => ({ ...m, grado: esNa(m.grado) ? 'n/a' : m.grado, quien: quienLoTiene(m, ahora) }))
}

/** El modelo de la columna lateral («iPhone 13 Pro»): el código del ERP traducido o, si no, el del maestro. */
export const modeloDe = (m: MovilStock): string => nombreModeloNsys(m.modelo, m.modeloMaestro)
/** La capacidad de un móvil («128GB»), o una raya si NSYS no la sabe. */
export const capacidadDe = (m: MovilStock): string => m.capacidad || SIN_DATO

/** «128GB» → «128 GB» y «1TB» → «1 TB»: pestañas y columna «Cap.». Lo que no entiende, tal cual. */
export function textoCapacidad(c: string): string {
  return c.replace(/^(\d+(?:[.,]\d+)?)\s*(GB|TB)$/i, '$1 $2')
}

/** «128GB» → «128»; «1TB» se queda: las pastillas de la columna lateral. */
export function capacidadCorta(c: string): string {
  return c.replace(/\s*GB$/i, '')
}

/** Los valores de un móvil en una dimensión: uno, salvo en «Técnico», donde puede tener varios (reparación de uno y glass
 *  de otro) o ninguno. */
export function valores(dim: Dimension, m: Movil): string[] {
  switch (dim) {
    case 'color': return [m.color || SIN_DATO]
    case 'grado': return [m.grado || SIN_DATO]
    case 'bateria': return [m.bateriaNueva ? BATERIA_NUEVA : BATERIA_ORIGINAL]
    case 'ubicacion': return [m.ubicacion ?? SIN_DATO]
    case 'tecnico': return m.quien.etiquetas
  }
}

/** Solo el stock vendible cuenta: lo que está de pedido (vendido y sin liberar en NSYS) y las cajas que no cuentan, no. */
export const cuentaComoStock = (m: MovilStock): boolean => m.estado === 'STOCK'

/** ¿Pasa los filtros? Entre filtros, Y; dentro de uno, O: basta con que coincida uno de los valores del móvil. `salvo`: las
 *  dimensiones que no se aplican (para contar las opciones de esa misma dimensión). */
export function pasa(m: Movil, f: Filtros, salvo: readonly Dimension[] = []): boolean {
  return (Object.keys(f) as Dimension[]).every((d) => salvo.includes(d) || f[d].size === 0 || valores(d, m).some((v) => f[d].has(v)))
}

export const esEspecialTecnico = (v: string): boolean => ESPECIALES_TECNICO.includes(v)

const indiceGrado = (g: string) => (ORDEN_GRADOS.includes(g) ? ORDEN_GRADOS.indexOf(g) : ORDEN_GRADOS.length)
export const compararGrados = (a: string, b: string): number => indiceGrado(a) - indiceGrado(b) || a.localeCompare(b, 'es')

function orden(dim: Dimension): (a: string, b: string) => number {
  if (dim === 'grado') return compararGrados
  // Los técnicos por nombre; «Sin asignar» y «Con descuadre», al final y en ese orden.
  if (dim === 'tecnico') return (a, b) => ESPECIALES_TECNICO.indexOf(a) - ESPECIALES_TECNICO.indexOf(b) || a.localeCompare(b, 'es')
  return (a, b) => a.localeCompare(b, 'es')
}

/** Las opciones de una dimensión y cuántos móviles quedarían con cada una, con los demás filtros puestos. */
export function opciones(moviles: Movil[], dim: Dimension, f: Filtros): Opcion[] {
  const cuentas = new Map<string, number>()
  for (const m of moviles) {
    const pasaLosDemas = pasa(m, f, [dim])
    for (const v of valores(dim, m)) cuentas.set(v, (cuentas.get(v) ?? 0) + (pasaLosDemas ? 1 : 0))
  }
  return [...cuentas.keys()].sort(orden(dim)).map((v) => ({ valor: v, cuenta: cuentas.get(v) ?? 0 }))
}

/** Reparto listos / taller / revisión del stock; lo que no cuenta, fuera. */
export function reparto(moviles: MovilStock[]): Reparto {
  const r: Reparto = { listos: 0, taller: 0, revision: 0 }
  for (const m of moviles) {
    if (!cuentaComoStock(m)) continue
    const u = m.ubicacion ?? ''
    if (u === CAJA_LISTOS) r.listos++
    else if (esCajaDeTaller(u)) r.taller++
    else if (u === 'En revisión' || u === 'Devolución') r.revision++
  }
  return r
}

/** Capacidad en GB («64GB» → 64, «1TB» → 1024); null si no se entiende. */
export function capacidadGb(capacidad: string | null | undefined): number | null {
  const r = /^\s*(\d+(?:[.,]\d+)?)\s*(GB|TB)\s*$/i.exec(capacidad ?? '')
  if (!r) return null
  return Number(r[1].replace(',', '.')) * (r[2].toUpperCase() === 'TB' ? 1024 : 1)
}

/** Capacidades de menor a mayor como número («256GB» antes que «1TB»); lo que no se entiende, al final. También lo usa «Qué
 *  revisar» (0.9.25). */
export function compararCapacidades(a: string, b: string): number {
  const ga = capacidadGb(a)
  const gb = capacidadGb(b)
  if (ga !== gb) return ga === null ? 1 : gb === null ? -1 : ga - gb
  return a.localeCompare(b, 'es', { numeric: true })
}

/** Las capacidades de unos móviles, de menor a mayor (las que no se entienden, al final), con cuántas hay en stock. */
export function capacidades(moviles: MovilStock[]): Capacidad[] {
  const mapa = new Map<string, number>()
  for (const m of moviles) mapa.set(capacidadDe(m), (mapa.get(capacidadDe(m)) ?? 0) + (cuentaComoStock(m) ? 1 : 0))
  return [...mapa.keys()].sort(compararCapacidades).map((c) => ({ capacidad: c, stock: mapa.get(c) ?? 0 }))
}

/** Rango del modelo: 0 con modelo del catálogo, 1 solo con modelo del maestro, 2 sin modelo. */
function rango(m: MovilStock): number {
  if (m.modelo) return 0
  return m.modeloMaestro ? 1 : 2
}

/** El orden de los modelos de la columna lateral: los del catálogo del más nuevo al más antiguo (orden de la tienda), después
 *  los que solo tienen modelo del maestro y al final los sin modelo; 0 si es el mismo modelo. También lo usa «Qué revisar»
 *  (0.9.25). */
export function compararModelos(a: MovilStock, b: MovilStock): number {
  const porRango = rango(a) - rango(b)
  if (porRango) return porRango
  if (rango(a) === 0) return MODELOS_ORDENADOS.indexOf(b.modelo ?? '') - MODELOS_ORDENADOS.indexOf(a.modelo ?? '')
  return modeloDe(b).localeCompare(modeloDe(a), 'es', { numeric: true })
}

/** La columna lateral: una fila por modelo con algo que enseñar (con el interruptor apagado, con stock), en el orden de la
 *  tienda: catálogo del más nuevo al más antiguo, después los que solo tienen modelo del maestro y al final los sin
 *  modelo. El total y las capacidades cuentan solo el stock, también con el interruptor encendido (1.1.0: los reservados con
 *  «Ver reservados»; tampoco cuentan). */
export function modelosLista(moviles: Movil[], verNoCuenta: boolean, verReservados = false): ModeloLista[] {
  const mapa = new Map<string, Movil[]>()
  for (const m of moviles) {
    if (!seVe(m, verNoCuenta, verReservados)) continue
    const clave = modeloDe(m)
    const lista = mapa.get(clave)
    if (lista) lista.push(m)
    else mapa.set(clave, [m])
  }
  return [...mapa.entries()]
    .map(([clave, lista]) => ({
      clave, total: lista.filter(cuentaComoStock).length,
      reservados: verReservados ? lista.filter((m) => esReservado(m) && !cuentaComoStock(m)).length : 0,
      capacidades: capacidades(lista), reparto: reparto(lista), moviles: lista,
    }))
    .sort((a, b) => compararModelos(a.moviles[0], b.moviles[0]))
}

/** Las pestañas de la cabecera del modelo: «Todas» y una por capacidad que el espejo tiene del modelo, con su número de
 *  stock. La web no tiene un catálogo de capacidades: salen de todos los móviles del modelo que llegan al stock, cuenten o
 *  no. Sin stock, apagada; con el interruptor encendido se puede abrir si tiene algo que no cuenta (1.1.0: los reservados con «Ver reservados»).
 *  1.5.0: con una SIM elegida, los números y lo que se puede abrir son solo de ese tipo; las capacidades siguen siendo todas. */
export function pestanasCapacidad(todos: Movil[], verNoCuenta: boolean, verReservados = false, sim: Sim | null = null): Pestana[] {
  const deSim = todos.filter((m) => pasaSim(m, sim))
  const stock = deSim.filter(cuentaComoStock).length
  const conAlgo = (c: string | null) => deSim.some((m) => (c === null || capacidadDe(m) === c) && seVe(m, verNoCuenta, verReservados))
  const stockDe = new Map(capacidades(deSim).map((c) => [c.capacidad, c.stock]))
  return [
    { capacidad: null, stock, activa: stock > 0 || conAlgo(null) },
    ...capacidades(todos).map((c) => {
      const n = stockDe.get(c.capacidad) ?? 0
      return { capacidad: c.capacidad, stock: n, activa: n > 0 || conAlgo(c.capacidad) }
    }),
  ]
}

/** 1.5.0: el selector de SIM de la cabecera del modelo: «Todas», «Física» y «eSIM» con su número de stock en la capacidad elegida,
 *  apagadas con la misma regla que las pestañas de capacidad. 1.5.1: sale siempre, también con un modelo de un solo tipo (el otro
 *  a 0 y apagado); null solo sin móviles (`todos`, los mismos de las pestañas de capacidad). */
export function pestanasSim(todos: Movil[], verNoCuenta: boolean, verReservados: boolean, capacidad: string | null): PestanaSim[] | null {
  if (todos.length === 0) return null
  const deCap = todos.filter((m) => capacidad === null || capacidadDe(m) === capacidad)
  return ([null, 'fisica', 'esim'] as const).map((sim) => {
    const xs = deCap.filter((m) => pasaSim(m, sim))
    const stock = xs.filter(cuentaComoStock).length
    return { sim, stock, activa: stock > 0 || xs.some((m) => seVe(m, verNoCuenta, verReservados)) }
  })
}

export function contarFiltros(f: Filtros): number {
  return Object.values(f).reduce((n, s) => n + s.size, 0)
}

/** El filtro de SKU de la cabecera del modelo (spec 0.9.18 §4.2): un SKU exacto o los que empiezan por un texto. */
export type FiltroSku = { texto: string; exacto: boolean }

/** Para comparar SKU y nombres de modelo: sin mayúsculas ni espacios. */
export const normalizar = (texto: string): string => texto.toLowerCase().replace(/\s+/g, '')

export function pasaSku(m: MovilStock, sku: FiltroSku | null): boolean {
  if (!sku) return true
  if (!m.sku) return false
  const q = normalizar(sku.texto)
  return sku.exacto ? normalizar(m.sku) === q : normalizar(m.sku).startsWith(q)
}

/** La parte del SKU que coincide con el filtro, para resaltarla en la columna SKU: [resaltado, resto], o null. Los SKU no
 *  llevan espacios: se corta por el largo de lo buscado sin espacios. */
export function partesSku(sku: string, filtro: FiltroSku | null): [string, string] | null {
  if (!filtro || !normalizar(sku).startsWith(normalizar(filtro.texto))) return null
  const n = filtro.exacto ? sku.length : normalizar(filtro.texto).length
  return [sku.slice(0, n), sku.slice(n)]
}

/** Orden de la tabla (spec 0.9.18 §4.6): primero lo que cuenta; dentro de eso, los descuadres y los «en caja, sin
 *  asignar»; luego por días, de menos a más (sin días, al final). 1.1.0: después de lo que cuenta, los reservados y al final el
 *  resto de lo que no cuenta. */
export function ordenarTabla(moviles: Movil[]): Movil[] {
  const aviso = (m: Movil) => (m.quien.descuadre ? 0 : m.quien.enCaja ? 1 : 2)
  const dias = (m: Movil) => m.dias ?? Number.MAX_SAFE_INTEGER
  const grupo = (m: Movil) => (cuentaComoStock(m) ? 0 : esReservado(m) ? 1 : 2)
  return [...moviles].sort((a, b) => grupo(a) - grupo(b) || aviso(a) - aviso(b) || dias(a) - dias(b))
}

/** Lo que se dice de un móvil encontrado por el buscador de IMEI. */
export function textoBuscado(m: MovilBuscado): string {
  if (m.estado === 'VENDIDO') return m.fechaVenta ? `Vendido el ${diaNsys(m.fechaVenta)}` : 'Vendido'
  if (m.estado === 'BAJA') return 'Baja en NSYS'
  if (m.estado === 'DE_PEDIDO') return `De pedido · ${m.ubicacion ?? SIN_DATO}`
  if (m.estado === 'NO_CUENTA') return `${m.ubicacion ?? SIN_DATO} · no cuenta como stock`
  return m.ubicacion ?? SIN_DATO
}

export type Casilla = { total: number; reparto: Reparto }
/** La tabla color × grado (spec 0.9.18 §4.4): filas de color, columnas de grado y sus totales. */
export type Matriz = {
  colores: string[]
  grados: string[]
  casillas: ReadonlyMap<string, Casilla>
  porColor: ReadonlyMap<string, number>
  porGrado: ReadonlyMap<string, number>
  total: number
}

const CASILLA_VACIA: Casilla = { total: 0, reparto: { listos: 0, taller: 0, revision: 0 } }
const claveCasilla = (color: string, grado: string) => `${color}\u0000${grado}`

/** La tabla de los móviles que se ven del modelo: solo el stock, con los filtros de batería, ubicación y técnico pero sin su
 *  propia selección de color y grado, para verla entera con lo elegido resaltado. Los colores y grados elegidos salen
 *  aunque se queden a cero, para poder quitarlos. Colores por orden alfabético; grados, en su orden de siempre. */
export function matriz(moviles: Movil[], f: Filtros): Matriz {
  const base = moviles.filter((m) => cuentaComoStock(m) && pasa(m, f, ['color', 'grado']))
  const color = (m: Movil) => valores('color', m)[0]
  const grado = (m: Movil) => valores('grado', m)[0]
  const colores = [...new Set([...base.map(color), ...f.color])].sort((a, b) => a.localeCompare(b, 'es'))
  const grados = [...new Set([...base.map(grado), ...f.grado])].sort(compararGrados)
  const grupos = new Map<string, Movil[]>()
  const porColor = new Map<string, number>()
  const porGrado = new Map<string, number>()
  for (const m of base) {
    const k = claveCasilla(color(m), grado(m))
    grupos.set(k, [...(grupos.get(k) ?? []), m])
    porColor.set(color(m), (porColor.get(color(m)) ?? 0) + 1)
    porGrado.set(grado(m), (porGrado.get(grado(m)) ?? 0) + 1)
  }
  const casillas = new Map([...grupos].map(([k, xs]) => [k, { total: xs.length, reparto: reparto(xs) }] as const))
  return { colores, grados, casillas, porColor, porGrado, total: base.length }
}

export function casilla(m: Matriz, color: string, grado: string): Casilla {
  return m.casillas.get(claveCasilla(color, grado)) ?? CASILLA_VACIA
}

/** El detalle al pasar el ratón: «Grafito A: 4 listos · 2 en taller · 1 en revisión». */
export function tituloCasilla(color: string, grado: string, c: Casilla): string {
  return `${color} ${grado}: ${c.reparto.listos} listos · ${c.reparto.taller} en taller · ${c.reparto.revision} en revisión`
}

const solo = (s: ReadonlySet<string>, v: string) => s.size === 1 && s.has(v)

/** ¿Va resaltada la casilla? Con algo elegido, las que caen dentro del color y del grado elegidos. */
export function casillaElegida(f: Filtros, color: string, grado: string): boolean {
  if (f.color.size === 0 && f.grado.size === 0) return false
  return (f.color.size === 0 || f.color.has(color)) && (f.grado.size === 0 || f.grado.has(grado))
}

/** ¿Va resaltada la cabecera? Un color (o un grado) elegido solo, sin el otro. */
export const colorElegido = (f: Filtros, color: string): boolean => f.color.has(color) && f.grado.size === 0
export const gradoElegido = (f: Filtros, grado: string): boolean => f.grado.has(grado) && f.color.size === 0

/** Clic en una casilla: filtra por ese color y ese grado, y volver a pulsarla lo quita. Con Ctrl (o Cmd) suma su color y su
 *  grado a lo elegido, como el prototipo: Grafito A + Oro B deja Grafito y Oro en A y B. */
export function pulsarCasilla(f: Filtros, color: string, grado: string, sumar: boolean): Filtros {
  if (sumar) return { ...f, color: new Set([...f.color, color]), grado: new Set([...f.grado, grado]) }
  if (solo(f.color, color) && solo(f.grado, grado)) return { ...f, color: new Set(), grado: new Set() }
  return { ...f, color: new Set([color]), grado: new Set([grado]) }
}

/** Clic en un color de la cabecera: solo ese color, de cualquier grado; volver a pulsarlo lo quita. */
export function pulsarColor(f: Filtros, color: string): Filtros {
  if (solo(f.color, color) && f.grado.size === 0) return { ...f, color: new Set() }
  return { ...f, color: new Set([color]), grado: new Set() }
}

/** Clic en un grado de la cabecera: solo ese grado, de cualquier color; volver a pulsarlo lo quita. */
export function pulsarGrado(f: Filtros, grado: string): Filtros {
  if (solo(f.grado, grado) && f.color.size === 0) return { ...f, grado: new Set() }
  return { ...f, grado: new Set([grado]), color: new Set() }
}

/** Muestra de color de la tabla (las del prototipo, en español y en inglés). Las que no están, en gris. */
const MUESTRAS: Record<string, string> = {
  azul: '#3b6fd1', blue: '#3b6fd1', medianoche: '#1d2533', midnight: '#1d2533', blanco: '#f4f4f4', white: '#f4f4f4',
  'blanco estelar': '#f4f1ea', starlight: '#f4f1ea', rosa: '#f3b6c7', pink: '#f3b6c7', morado: '#b9a6dc', purple: '#b9a6dc',
  verde: '#9cc9a6', green: '#9cc9a6', rojo: '#c8323a', red: '#c8323a', negro: '#222222', black: '#222222',
  lavanda: '#cdbfe8', lavender: '#cdbfe8', amarillo: '#f2d46b', yellow: '#f2d46b', plata: '#d8d8d8', silver: '#d8d8d8',
  oro: '#e6cfa1', gold: '#e6cfa1', grafito: '#4a4a4c', graphite: '#4a4a4c', 'gris espacial': '#5b5d61', 'space gray': '#5b5d61',
}

export function muestraColor(color: string | null | undefined): string {
  return (color && MUESTRAS[color.trim().toLowerCase()]) || '#cccccc'
}
