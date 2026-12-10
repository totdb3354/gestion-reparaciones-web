import { parsearUtc } from '@/shared/lib/fechas'
import type { EstadoEspejo, IncidenciaFicha, IncidenciaMini, IncidenciaResumen, IncidenciasLista, ImeiAbierto, ImportacionesIncidencias } from '@/shared/api/client'

/** Datos inventados de Incidencias (los del prototipo): IMEI 3500000000…, clientes ficticios. «Hoy» de las pruebas: 10/12/2026 09:30 en Madrid (08:30 UTC). Las fechas del servidor son LocalDateTime sin zona = UTC. */
export const HOY = new Date('2026-12-10T08:30:00Z')

const UMBRAL: Record<string, [number, string]> = {
  abierta: [7, 'esperando el móvil'],
  llegada: [2, 'sin revisar'],
  reparacion: [3, 'en reparación'],
  pieza: [10, 'esperando una pieza'],
  cliente: [5, 'esperando al cliente'],
  devolver: [2, 'sin enviarse'],
}

function dias(desde: string, hasta: Date = HOY): number {
  return Math.max(0, Math.floor((hasta.getTime() - (parsearUtc(desde) ?? hasta).getTime()) / 86_400_000))
}

function avisoTarde(r: Pick<IncidenciaResumen, 'estado' | 'estadoDesde' | 'atascada' | 'comoLlega'>): string | null {
  if (r.atascada || r.estado === 'enviada' || r.estado === 'cerrada' || !r.estadoDesde) return null
  const n = dias(r.estadoDesde)
  if (r.estado === 'abierta' && r.comoLlega === 'recogida_pendiente') return n > 1 ? `Lleva ${n} días sin pedir la recogida` : null
  const u = UMBRAL[r.estado]
  return u && n > u[0] ? `Lleva ${n} días ${u[1]}` : null
}

const FINALES = ['enviada', 'cerrada']

/** Igual que `ReglasIncidencia.quienToca` del servidor. */
function quienToca(estado: string, comoLlega: string | null, atascada: boolean): IncidenciaResumen['quienToca'] {
  if (FINALES.includes(estado)) return null
  if (atascada) return 'TOCA'
  if (estado === 'abierta') return comoLlega === 'recogida_pendiente' ? 'TOCA' : 'ESPERA'
  if (estado === 'cliente') return 'CLIENTE'
  if (estado === 'pieza') return 'PIEZA'
  return 'TOCA'
}

type Base = Pick<IncidenciaResumen, 'id' | 'numero' | 'caja' | 'creada' | 'aviso' | 'cliente' | 'pedidosCliente' | 'pedido' | 'estado' | 'estadoDesde'> &
  Partial<IncidenciaResumen>

/** Igual que `ReglasIncidencia.fueraDeGarantia` del servidor: fuera si el día de `creada` es posterior a `compra` + 1 año (con `plusYears`: 29/02 pasa a 28/02). */
function fueraDeGarantia(compra: string | null, creada: string | null): boolean | null {
  if (!compra || !creada) return null
  const [y, m, d] = compra.slice(0, 10).split('-').map(Number)
  const ultimoDia = new Date(Date.UTC(y + 1, m, 0)).getUTCDate()
  const limite = `${y + 1}-${String(m).padStart(2, '0')}-${String(Math.min(d, ultimoDia)).padStart(2, '0')}`
  return creada.slice(0, 10) > limite
}

function resumen(b: Base): IncidenciaResumen {
  const r: IncidenciaResumen = {
    compra: null, sku: null, modelo: null, imei: null, imeiNuevo: null, motivos: [], motivoTexto: null, comoLlega: null, atascada: false,
    llegada: false, solucion: null, avisoTarde: null, quienToca: null, fueraDeGarantia: null, dias: 0, diasEnPaso: 0, ...b,
  }
  // Las finales cuentan hasta que se cerraron; el resto, hasta hoy.
  r.dias = Math.max(0, dias(r.creada ?? r.estadoDesde ?? HOY.toISOString(), FINALES.includes(r.estado) ? (parsearUtc(r.estadoDesde) ?? HOY) : HOY))
  r.diasEnPaso = r.estadoDesde ? dias(r.estadoDesde) : 0
  r.avisoTarde = avisoTarde(r)
  r.quienToca = quienToca(r.estado, r.comoLlega, r.atascada)
  r.fueraDeGarantia = fueraDeGarantia(r.compra, r.creada)
  return r
}

export const RESUMENES: IncidenciaResumen[] = [
  resumen({ id: 2051, numero: 'R2051', caja: 'C0045', creada: '2026-11-20T10:12:00', aviso: 'web', cliente: 'Cliente Prueba Móviles Ejemplo', pedidosCliente: 14,
    pedido: 'Web 88123', compra: '2026-06-02', sku: 'i13128MedianocheA', modelo: 'iPhone 13 128 GB Medianoche', imei: '350000000012345', imeiNuevo: '350000000098765',
    motivos: ['bat', 'reinicia'], motivoTexto: 'Se apaga solo con 30 % de batería.', estado: 'devolver', estadoDesde: '2026-12-09T12:40:00',
    comoLlega: 'recogida_pedida', llegada: true, solucion: 'reemplazado' }),
  resumen({ id: 2047, numero: 'R2047', caja: 'C0042', creada: '2026-12-02T16:20:00', aviso: 'telefono', cliente: 'Cliente Prueba Tienda Norte', pedidosCliente: 6,
    pedido: 'Sim 40011', compra: '2026-10-15', sku: 'i14128AzulA', modelo: 'iPhone 14 128 GB Azul', imei: '350000000023456', motivos: ['lcd'],
    motivoTexto: 'Rayas verdes en la pantalla.', estado: 'llegada', estadoDesde: '2026-12-05T10:00:00', comoLlega: 'cliente', llegada: true }),
  resumen({ id: 2048, numero: 'R2048', caja: 'C0042', creada: '2026-12-02T16:20:00', aviso: 'telefono', cliente: 'Cliente Prueba Tienda Norte', pedidosCliente: 6,
    pedido: 'Sim 40011', compra: '2026-10-15', sku: 'i13128BlancoA', modelo: 'iPhone 13 128 GB Blanco', imei: '350000000034567', motivos: ['cam'],
    motivoTexto: 'La cámara trasera no enfoca.', estado: 'reparacion', estadoDesde: '2026-12-08T09:00:00', comoLlega: 'cliente', llegada: true }),
  resumen({ id: 2049, numero: 'R2049', caja: 'C0042', creada: '2026-12-02T16:20:00', aviso: 'telefono', cliente: 'Cliente Prueba Tienda Norte', pedidosCliente: 6,
    pedido: 'Sim 40012', compra: '2026-11-01', sku: 'i12P256GrafitoB', modelo: 'iPhone 12 Pro 256 GB Grafito', imei: '350000000045678', motivos: ['carga'],
    motivoTexto: 'No carga con cable.', estado: 'cliente', estadoDesde: '2026-12-03T12:00:00', comoLlega: 'cliente', llegada: true }),
  resumen({ id: 2044, numero: 'R2044', caja: 'C0040', creada: '2026-11-25T11:00:00', aviso: 'whatsapp', cliente: 'Cliente Prueba Electrónica CB', pedidosCliente: 3,
    pedido: 'Web 87990', compra: '2026-08-20', sku: 'i15128NegroA', modelo: 'iPhone 15 128 GB Negro', imei: '350000000056789', motivos: ['FACE'],
    motivoTexto: 'Face ID no funciona.', estado: 'pieza', estadoDesde: '2026-11-27T09:00:00', comoLlega: 'cliente', llegada: true }),
  resumen({ id: 2039, numero: 'R2039', caja: 'C0038', creada: '2026-11-28T09:40:00', aviso: 'simulador', cliente: 'Cliente Prueba Comercial Ficticia', pedidosCliente: 22,
    pedido: 'Sim 39870', compra: '2025-10-01', sku: 'i11128RojoB', modelo: 'iPhone 11 128 GB Rojo', imei: '350000000067890', motivos: ['sonido'],
    motivoTexto: 'No se oye en llamadas.', estado: 'reparacion', estadoDesde: '2026-12-04T10:00:00', comoLlega: 'cliente', llegada: true }),
  resumen({ id: 2052, numero: 'R2052', caja: 'C0046', creada: '2026-12-08T17:00:00', aviso: 'web', cliente: 'Cliente Prueba Móviles Ejemplo', pedidosCliente: 14,
    pedido: 'Web 88400', compra: '2026-09-10', sku: 'i14P256MoradoA', modelo: 'iPhone 14 Pro 256 GB Morado', imei: '350000000078901', motivos: ['ESIM'],
    motivoTexto: 'No deja añadir la eSIM.', estado: 'abierta', estadoDesde: '2026-12-08T17:00:00', comoLlega: 'recogida_pendiente' }),
  resumen({ id: 2053, numero: 'R2053', caja: 'C0047', creada: '2026-12-09T10:00:00', aviso: 'telefono', cliente: 'Cliente Prueba Tienda Sur', pedidosCliente: 2,
    pedido: 'PROF', modelo: 'iPhone 12 64 GB', imei: '350000000089012', motivos: ['no_enciende'], motivoTexto: 'No enciende.', estado: 'abierta',
    estadoDesde: '2026-12-09T10:00:00', comoLlega: 'cliente' }),
  resumen({ id: 2030, numero: 'R2030', caja: 'C0031', creada: '2026-11-18T09:00:00', aviso: 'telefono', cliente: 'Cliente Prueba Electrónica CB', pedidosCliente: 3,
    pedido: 'Sim 39001', compra: '2026-04-11', sku: 'i13128VerdeA', modelo: 'iPhone 13 128 GB Verde', imei: '350000000090123', motivos: ['lcd'],
    motivoTexto: 'Pantalla con manchas.', estado: 'abierta', estadoDesde: '2026-11-18T09:00:00', comoLlega: 'recogida_pedida' }),
  resumen({ id: 2041, numero: 'R2041', caja: 'C0039', creada: '2026-11-26T12:00:00', aviso: 'web', cliente: 'Cliente Prueba Comercial Ficticia', pedidosCliente: 22,
    pedido: 'Web 87950', compra: '2026-07-07', sku: 'i14128MedianocheA', modelo: 'iPhone 14 128 GB Medianoche', imei: '350000000001234', motivos: ['bat'],
    motivoTexto: 'La batería dura muy poco.', estado: 'devolver', estadoDesde: '2026-12-06T10:00:00', comoLlega: 'cliente', llegada: true, solucion: 'reparado' }),
  resumen({ id: 2042, numero: 'R2042', caja: 'C0039', creada: '2026-11-26T12:00:00', aviso: 'web', cliente: 'Cliente Prueba Comercial Ficticia', pedidosCliente: 22,
    pedido: 'Web 87950', compra: '2026-07-07', sku: 'i13128AzulA', modelo: 'iPhone 13 128 GB Azul', imei: '350000000002345', motivos: ['botones'],
    motivoTexto: 'El botón de volumen no va.', estado: 'devolver', estadoDesde: '2026-12-09T15:00:00', comoLlega: 'cliente', llegada: true, solucion: 'sin_fallo' }),
  resumen({ id: 1990, numero: 'R1990', caja: 'C0020', creada: '2026-10-30T09:00:00', aviso: 'importada', cliente: 'Cliente Prueba Tienda Norte', pedidosCliente: 6,
    pedido: 'Sim 38001', compra: '2026-05-01', sku: 'i12128NegroB', modelo: 'iPhone 12 128 GB Negro', imei: '35000000001234S' /* a propósito no son todos dígitos: modela un IMEI sucio que llega de la app externa */, motivos: ['red'],
    motivoTexto: 'Sin cobertura.', estado: 'reparacion', estadoDesde: '2026-10-30T09:00:00', atascada: true }),
  resumen({ id: 2010, numero: 'R2010', caja: 'C0025', creada: '2026-11-05T10:00:00', aviso: 'telefono', cliente: 'Cliente Prueba Comercial Ficticia', pedidosCliente: 22,
    pedido: 'Sim 38500', compra: '2026-02-01', sku: 'i11128RojoB', modelo: 'iPhone 11 128 GB Rojo', imei: '350000000067890', motivos: ['sonido'],
    motivoTexto: 'Altavoz bajo.', estado: 'enviada', estadoDesde: '2026-11-15T10:00:00', comoLlega: 'cliente', llegada: true, solucion: 'reparado' }),
  resumen({ id: 2000, numero: 'R2000', caja: 'C0022', creada: '2026-11-01T10:00:00', aviso: 'web', cliente: 'Cliente Prueba Móviles Ejemplo', pedidosCliente: 14,
    pedido: 'Web 87001', compra: '2026-03-01', sku: 'i13128MedianocheA', modelo: 'iPhone 13 128 GB Medianoche', imei: '350000000099999', imeiNuevo: '350000000012345',
    motivos: ['placa'], motivoTexto: 'Se queda en la manzana.', estado: 'enviada', estadoDesde: '2026-11-10T10:00:00', comoLlega: 'cliente', llegada: true,
    solucion: 'reemplazado' }),
  resumen({ id: 2020, numero: 'R2020', caja: 'C0028', creada: '2026-11-10T10:00:00', aviso: 'whatsapp', cliente: 'Cliente Prueba Tienda Sur', pedidosCliente: 2,
    pedido: 'Sim 38900', compra: '2024-09-01', sku: 'i11128BlancoC', modelo: 'iPhone 11 128 GB Blanco', imei: '350000000023457', motivos: ['estetico'],
    motivoTexto: 'Rayado.', estado: 'cerrada', estadoDesde: '2026-11-12T10:00:00', comoLlega: 'cliente', solucion: 'rechazada' }),
  resumen({ id: 2025, numero: 'R2025', caja: 'C0029', creada: '2026-11-12T10:00:00', aviso: 'telefono', cliente: 'Cliente Prueba Electrónica CB', pedidosCliente: 3,
    pedido: 'Sim 38950', compra: '2026-06-01', sku: 'i13128NegroA', modelo: 'iPhone 13 128 GB Negro', imei: '350000000033344', motivos: ['otro'],
    motivoTexto: 'El cliente se equivocó de móvil.', estado: 'cerrada', estadoDesde: '2026-11-13T10:00:00', comoLlega: 'cliente' }),
]

export const MOTIVOS: Record<string, string> = {
  bat: 'Batería', lcd: 'Pantalla', cam: 'Cámara', sonido: 'Sonido / micrófono', reinicia: 'Se reinicia', botones: 'Botones', FACE: 'Face ID / Touch ID',
  estetico: 'Estético', placa: 'Placa', ESIM: 'eSIM', otro: 'Otro', no_enciende: 'No enciende', carga: 'No carga', red: 'Red / cobertura',
}

export const ESPEJO_AL_DIA: EstadoEspejo = {
  activo: true, fechaDatos: '2026-12-10T01:00:00', ultimoFichero: 'copia-2026-12-10.sqlite', ultimoResultado: 'APLICADA', ultimoMotivo: null,
  ultimoFin: '2026-12-10T01:07:00', faltaCopiaDeHoy: false, modoPrueba: false,
}

export const LISTA: IncidenciasLista = { espejo: ESPEJO_AL_DIA, motivos: MOTIVOS, incidencias: RESUMENES }

const mini = (r: IncidenciaResumen, archivo = false): IncidenciaMini => ({
  id: r.id, numero: r.numero, modelo: r.modelo, estado: r.estado, creada: r.creada, motivoTexto: r.motivoTexto, solucion: r.solucion, archivo,
})
const porId = (id: number) => RESUMENES.find((r) => r.id === id) as IncidenciaResumen
const persona = (texto: string) => ({ texto, idUsu: null })
const cambio = (fecha: string, quien: string, campo: string, antes: string, despues: string) => ({ fecha, quien: persona(quien), campo, antes, despues })

const FICHA_VACIA: Omit<IncidenciaFicha, 'resumen'> = {
  fechaAprox: false, recogidaNum: null, seguimientoLlegada: null, llegada: null, llegadaQuien: null, llegaCaja: false, llegaComplementos: false,
  reparador: null, tecnicos: [], solucionMotivo: null, presupuesto: null, acepta: null,
  diagnosticoTexto: null, encontrado: [], vueltaTransportista: null, vueltaSeguimiento: null, vueltaFecha: null, vueltaJunto: null, cierreMotivo: null,
  docTipo: null, docNum: null, telefono: null, email: null, direccion: null, webCasoId: null, webEnvio: null, excelEstado: null, excelTecnicos: null,
  excelCheckImei: null, excelRecepcion: null, fotos: 0, notas: [], historial: [], mismaCaja: [], otrasAbiertas: [], yaVino: [], origen: [],
  erp: { nsys: [], nsysNuevo: [], ventas: [], taller: [] },
}

const ficha = (id: number, extra: Partial<IncidenciaFicha>): IncidenciaFicha => ({ ...FICHA_VACIA, resumen: porId(id), ...extra })

/** Fichas de las incidencias con algo que enseñar; el resto (`fichaDe`) sale con lo mínimo. */
export const FICHAS: Record<number, IncidenciaFicha> = {
  // Reemplazo, con «De dónde viene este móvil», el técnico del ERP y el cliente con web.
  2051: ficha(2051, {
    recogidaNum: 'GLS 5544001', llegada: '2026-11-24T09:05:00', llegadaQuien: persona('Logística 1'), llegaCaja: true,
    reparador: { texto: 'Técnico A', tipo: 'ERP', idTec: 3, idExt: null }, tecnicos: [{ texto: 'Técnico A', tipo: 'ERP', idTec: 3, idExt: null }],
    encontrado: ['placa', 'bat'], webCasoId: 7781, webEnvio: 'E9921', docTipo: 'NIF', docNum: 'B00000000', telefono: '600 000 001',
    email: 'compras@ejemplo.test', direccion: 'Calle Falsa 1, 28000 Madrid',
    notas: [
      { fecha: '2026-11-25T11:02:00', quien: persona('Técnico A'), texto: 'La placa tiene humedad. Propongo reemplazo.' },
      { fecha: '2026-12-09T12:41:00', quien: persona('Logística 1'), texto: 'Reemplazo preparado, sale mañana.' },
    ],
    historial: [
      cambio('2026-11-20T10:12:00', 'Web', 'Creada', '', ''),
      cambio('2026-11-24T09:05:00', 'Logística 1', 'Estado', 'Abierta', 'Ha llegado'),
      cambio('2026-12-09T12:40:00', 'Técnico A', 'Solución', '', 'Reemplazado (IMEI nuevo …8765)'),
    ],
    origen: [mini(porId(2000))],
    erp: {
      nsys: [{ estado: 'En taller', ubicacion: 'Taller', grado: 'B', batch: 'L-0001' }], nsysNuevo: [{ estado: 'En stock', ubicacion: 'Almacén', grado: 'A', batch: 'L-0002' }],
      ventas: [{ canal: 'Web', pedido: 'Web 88123', fecha: '2026-06-02', plataforma: 'Tienda web' }],
      taller: [{ idRep: 'R0901', fechaAsig: '2026-11-24T10:10:00', fechaFin: null, tecnico: 'Técnico A' }],
    },
  }),
  // En la caja C0042 con otras dos; el cliente tiene otras abiertas.
  2047: ficha(2047, {
    llegada: '2026-12-05T10:00:00', llegadaQuien: persona('Logística 2'), llegaCaja: true, llegaComplementos: true,
    mismaCaja: [mini(porId(2048)), mini(porId(2049))], otrasAbiertas: [mini(porId(2048)), mini(porId(2049))],
    historial: [
      cambio('2026-12-05T10:00:00', 'Logística 2', 'Estado', 'Abierta', 'Ha llegado'),
      cambio('2026-12-05T10:00:00', 'Logística 2', 'Caja', '', 'C0042'),
      cambio('2026-12-02T16:20:00', 'Web', 'Creada', '', ''),
    ],
  }),
  2048: ficha(2048, {
    llegada: '2026-12-05T10:00:00', llegadaQuien: persona('Logística 2'), reparador: { texto: 'Técnico B', tipo: 'ERP', idTec: 4, idExt: null },
    tecnicos: [{ texto: 'Técnico B', tipo: 'ERP', idTec: 4, idExt: null }], encontrado: ['cam'],
  }),
  2049: ficha(2049, {
    llegada: '2026-12-02T18:00:00', llegadaQuien: persona('Logística 2'), presupuesto: 45, acepta: null, encontrado: ['rotura'],
    reparador: { texto: 'Técnico B', tipo: 'ERP', idTec: 4, idExt: null }, tecnicos: [{ texto: 'Técnico B', tipo: 'ERP', idTec: 4, idExt: null }],
    notas: [{ fecha: '2026-12-03T12:01:00', quien: persona('Logística 2'), texto: 'Conector roto por golpe: presupuesto enviado.' }],
  }),
  // La repara un taller externo.
  2044: ficha(2044, {
    llegada: '2026-11-26T09:00:00', llegadaQuien: persona('Logística 1'), reparador: { texto: 'Taller externo 1', tipo: 'EXTERNO', idTec: null, idExt: 1 },
    tecnicos: [{ texto: 'Técnico A', tipo: 'ERP', idTec: 3, idExt: null }, { texto: 'Taller externo 1', tipo: 'EXTERNO', idTec: null, idExt: 1 }], encontrado: ['FACE'],
  }),
  // El IMEI ya vino dos veces (una del Excel antiguo) y el técnico no se pudo emparejar.
  2039: ficha(2039, {
    llegada: '2026-12-01T10:00:00', llegadaQuien: persona('Becario'), reparador: { texto: 'Técnico Z', tipo: 'TEXTO', idTec: null, idExt: null },
    tecnicos: [{ texto: 'Técnico Z', tipo: 'TEXTO', idTec: null, idExt: null }], yaVino: [mini(porId(2010)), { ...mini(porId(2010), true), id: 1620, numero: 'R1620', estado: 'cerrada' }],
  }),
  2052: ficha(2052, { webCasoId: 7802, webEnvio: 'E9930' }),
  // Atascada: solo lo que trae el Excel.
  1990: ficha(1990, {
    fechaAprox: true, excelEstado: 'reparando T. C', excelTecnicos: 'Técnico C', excelCheckImei: 'OK', excelRecepcion: '31/10/2026',
    historial: [cambio('2026-11-19T08:00:00', 'Excel', 'importada', '', 'datos del 19/11')],
  }),
  2010: ficha(2010, {
    llegada: '2026-11-07T10:00:00', llegadaQuien: persona('Logística 1'), reparador: { texto: 'Técnico A', tipo: 'ERP', idTec: 3, idExt: null },
    tecnicos: [{ texto: 'Técnico A', tipo: 'ERP', idTec: 3, idExt: null }], vueltaTransportista: 'GLS', vueltaSeguimiento: '61342300001', vueltaFecha: '2026-11-15',
  }),
  2020: ficha(2020, { solucionMotivo: 'Fuera de plazo' }),
  2025: ficha(2025, { cierreMotivo: 'El cliente lo encontró en su almacén' }),
}

/** La ficha de cualquier incidencia de `RESUMENES`: la detallada si la hay, o lo mínimo. */
export function fichaDe(id: number): IncidenciaFicha {
  return FICHAS[id] ?? ficha(id, {})
}

export const IMPORTACIONES: ImportacionesIncidencias = {
  ultimas: [
    { id: 4, fichero: 'copia-2026-12-10.sqlite', fechaCopia: '2026-12-10', inicio: '2026-12-10T01:30:00', fin: '2026-12-10T01:31:00', resultado: 'RECHAZADO', total: 1204, motivo: 'Trae 1204 incidencias frente a 2143 de la anterior' },
    { id: 3, fichero: 'copia-2026-12-09.sqlite', fechaCopia: '2026-12-09', inicio: '2026-12-09T01:30:00', fin: '2026-12-09T01:31:00', resultado: 'OK', total: 2143, motivo: null },
    { id: 2, fichero: 'copia-2026-12-08.sqlite', fechaCopia: '2026-12-08', inicio: '2026-12-08T01:30:00', fin: null, resultado: 'ERROR', total: null, motivo: 'No se pudo leer la copia' },
  ],
  porEstado: { abierta: 61, llegada: 9, reparacion: 23, enviada: 1210, cerrada: 802 },
  noTraducido: [
    { tipo: 'tecnico', valor: 'Técnico Z', cuantas: 3, ejemplo: 'R2039' },
    { tipo: 'persona', valor: 'Becario', cuantas: 12, ejemplo: null },
    { tipo: 'imei', valor: '35000000001234S', cuantas: 1, ejemplo: 'R1990' },
    { tipo: 'motivo', valor: 'humedad', cuantas: 2, ejemplo: 'R2044' },
  ],
}

export const IMEIS_ABIERTOS: ImeiAbierto[] = RESUMENES.filter((r) => r.imei && r.estado !== 'enviada' && r.estado !== 'cerrada')
  .map((r) => ({ imei: r.imei as string, idInc: r.id, numero: r.numero, estado: r.estado }))

export const CONTADOR_CON_AVISOS = { avisos: RESUMENES.filter((r) => r.avisoTarde).length }
