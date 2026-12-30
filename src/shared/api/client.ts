import createClient, { type Middleware } from 'openapi-fetch'
import type { components, paths } from './schema'
import { esSesionDeEstaPestana, tokenDeEstaPestana } from '@/shared/session/storage'
import { dispararSesionExpirada } from '@/shared/session/expiracion'
import { dispararPasswordTemporalExigida } from '@/shared/session/passwordTemporal'
import { ConexionError, MSG_401_ROLES_CAMBIADOS, LimiteLoginError, PasswordTemporalError, MSG_LIMITE_LOGIN, MSG_SIN_CONEXION, MSG_TIMEOUT, SesionDeOtraPestanaError, SesionExpiradaError, clasificar, extraerMensaje } from './errors'
import { reportarExito, reportarFallo } from './conexion'

/** Tipos del contrato tal cual los genera openapi-typescript: el servidor marca todas las propiedades como
 *  required y anota `nullable` en las que pueden venir a null (OpenApiConfig.todasLasPropiedadesRequeridas), así
 *  que aquí ya no hace falta `Required<>` ni corregir `idTec` a mano. */
export type Cliente = components['schemas']['Cliente']
export type LoginResponse = components['schemas']['LoginResponse']
export type ReparacionResumen = components['schemas']['ReparacionResumen']
/** Respuesta de entregar/deshacer la entrega y de marcar/deshacer la llegada a glass (spec 2026-10-13 §4.1). */
export type ResultadoEntregaGlass = components['schemas']['ResultadoEntregaGlass']
export type TrabajoCerrado = components['schemas']['TrabajoCerrado']
export type Tecnico = components['schemas']['Tecnico']
export type ContadoresPendientes = components['schemas']['ContadoresPendientes']

/** Pedidos como la hoja: una fila por pedido, con el IMEI puesto y su recomendación. `Candidato` es `RecomendadorCandidato` del servidor. */
export type FilaVista = components['schemas']['FilaVista']
export type ListaFilas = components['schemas']['ListaFilas']
export type FuenteVista = components['schemas']['FuenteVista']
/** La última pasada de asociación IMEI-pedido de cada plataforma de Amazon, con la lista «para revisar». */
export type PasadaAsociacion = components['schemas']['EstadoAsociacionesPasada']
export type ParaRevisar = components['schemas']['EstadoAsociacionesRevisar']
export type Candidato = components['schemas']['RecomendadorCandidato']
/** Un cambio del IMEI de una fila (quién, cuándo, de qué IMEI a cuál); el panel de la fila los enseña del más reciente al más antiguo. */
export type CambioImei = components['schemas']['CambioImei']

/** Almacén (sub-proyecto 4a): proveedores de componentes (`tipo` COMPONENTES/TELEFONOS viene del servidor de main). */
export type Proveedor = components['schemas']['Proveedor']
export type TipoPiezasProveedor = components['schemas']['ProveedorPiezasTipo']

/** Pedidos (sub-proyecto 4b): pedidos de componentes y "otros pedidos". `cantidadRecibida` y `fechaLlegada` vienen a null
 *  hasta la recepción (nullables del contrato desde la Task 6 del servidor). */
export type CompraComponente = components['schemas']['CompraComponente']
export type CompraOtro = components['schemas']['CompraOtro']

/** Gestión (sub-proyecto 6): usuarios TECNICO/SUPERTECNICO de GET /api/usuarios/tecnicos (sin ADMIN; `activo` es el de
 *  Tecnico) y filas del log de actividad (`detalle` y `motivo` nullables desde la Task 5 del servidor). */
export type Usuario = components['schemas']['Usuario']
/** Persona de Gestión › Usuarios (1.4.0): roles marcados, sin administradores. */
export type UsuarioVista = components['schemas']['UsuarioVista']
export type DiaHorario = components['schemas']['DiaHorario']
export type PeriodoHorario = components['schemas']['PeriodoHorario']
export type LogActividad = components['schemas']['LogActividad']

// Estadísticas › Rendimiento (1.15.0)
export type KpiEst = components['schemas']['KpiEstadisticas']
export type EstPeriodo = components['schemas']['EstPeriodo']
export type EstPeriodos = components['schemas']['EstPeriodos']
export type EstFilaTecnico = components['schemas']['EstFilaTecnico']
export type EstGrupo = components['schemas']['EstGrupo']
export type EstEvolucion = components['schemas']['EstEvolucion']
export type EstDia = components['schemas']['EstDia']
export type EstEquipo = components['schemas']['EstEquipo']
export type EstProductividad = components['schemas']['EstProductividad']
export type EstMetodo = components['schemas']['EstMetodo']
export type ControlDatos = components['schemas']['ControlDatos']
export type BarraPuntos = components['schemas']['BarraPuntos']
export type RitmoDia = components['schemas']['RitmoDia']
export type FraseDestacable = components['schemas']['FraseDestacable']
export type ValorDificultad = components['schemas']['ValorDificultad']

/** Formulario de reparación y campana (sub-proyecto 2). `ComponentesAgrupados` es la respuesta de
 *  GET /api/componentes/agrupados: prefijo del tipo → sus componentes, en el orden de claves del servidor. */
export type Componente = components['schemas']['Componente']
export type PesosPrevision = components['schemas']['PesosPrevision']
export type ComponentesAgrupados = Record<string, Componente[]>
export type FilaReparacion = components['schemas']['FilaReparacion']
/** Lo que devuelve GET …/asignaciones/{idAsignacion}/solicitudes: mismo esquema que una fila. */
export type SolicitudAsignacion = FilaReparacion
export type Reparacion = components['schemas']['Reparacion']
export type DetalleEdicion = components['schemas']['ReparacionDAODetalleEdicion']
export type AsignacionActiva = components['schemas']['ReparacionDAOAsignacionActiva']
export type SolicitudResumen = components['schemas']['SolicitudResumen']
export type SolicitudStock = components['schemas']['SolicitudStock']
export type GuardarFilaRequest = components['schemas']['ReparacionGuardarFilaRequest']
export type InsertarCompletaRequest = components['schemas']['ReparacionInsertarCompletaRequest']
export type AgotarRequest = components['schemas']['ReparacionAgotarRequest']
export type EditarReparacionRequest = components['schemas']['ReparacionEditarRequest']

/** Carga diaria por técnico (sub-proyecto 3a): los dos alcances en una respuesta. */
export type CargaTecnicosRespuesta = components['schemas']['CargaTecnicosRespuesta']
export type FilaCarga = components['schemas']['CargaTecnicosRespuestaFilaCarga']
// Carga por puntos y Estadísticas › Rendimiento (spec 2026-12-17-carga-por-puntos §11.4)
export type VistaTecnicos = components['schemas']['VistaTecnicos']
export type TallerRendimiento = components['schemas']['VistaTecnicosTaller']
export type ProduccionRendimiento = components['schemas']['VistaTecnicosProduccion']
export type FilaApoyoRendimiento = components['schemas']['VistaTecnicosFilaApoyo']
export type EscalaGlass = components['schemas']['VistasRendimientoEscalaGlass']
export type CalendarioAusencias = components['schemas']['AusenciasCalendario']
export type TramoAusencia = components['schemas']['AusenciasTramo']
export type DiaTrabajado = components['schemas']['AusenciasDiaTrabajado']
export type CambioAusencias = components['schemas']['AusenciasCambio']
export type VistaSalidas = components['schemas']['SalidasVista']
export type CambioSalidas = components['schemas']['SalidasCambio']
export type EquipoRendimiento = components['schemas']['VistaTecnicosEquipo']
export type FilaTecnicoRendimiento = components['schemas']['VistaTecnicosFilaTecnico']
export type TablaPuntos = components['schemas']['VistasRendimientoTablaPuntos']
export type FilaPuntosVista = components['schemas']['VistasRendimientoFilaPuntosVista']
export type ReglaPuntos = components['schemas']['VistasRendimientoRegla']
export type CambioRegistro = components['schemas']['VistasRendimientoCambioVista']
export type CambioValor = components['schemas']['VistasRendimientoCambioValor']
export type FilaEstimacionVista = components['schemas']['VistasRendimientoFilaEstimacionVista']
export type ObjetivosRendimiento = components['schemas']['VistasRendimientoObjetivos']
export type PreviaObjetivo = components['schemas']['VistasRendimientoPreviaObjetivo']
export type Calculo = components['schemas']['VistasRendimientoCalculo']
export type LineaCalculo = components['schemas']['VistasRendimientoLineaCalculo']
export type DesgloseCarga = components['schemas']['CargaTecnicosRespuestaDesgloseDto']
/** Una línea de «Hecho hoy» de la burbuja del panel (1.20.0, spec 2026-12-28-salida-del-dia §8.2). */
export type TareaHecha = components['schemas']['CargaTecnicosRespuestaTareaHecha']
/** El progreso del técnico (1.21.0, spec 2026-12-29-progreso-tecnicos §5.1). openapi-typescript pierde el null de un objeto: se pone aquí. */
export type SalidaProgreso = components['schemas']['MiProgresoSalida']
export type DiaProgreso = components['schemas']['MiProgresoDia']
export type MiProgreso = Omit<components['schemas']['MiProgreso'], 'salida'> & { salida: SalidaProgreso | null }
/** Pestaña «Días al 100 %» (1.21.0, §5.2). */
export type TramoDias100 = components['schemas']['Dias100Tramo']
export type DiaDias100 = components['schemas']['Dias100Dia']
export type MesDias100 = components['schemas']['Dias100Mes']
export type FilaDias100 = Omit<components['schemas']['Dias100FilaTecnico'], 'racha' | 'mejorRacha' | 'mejorDia'> & {
  racha: TramoDias100 | null; mejorRacha: TramoDias100 | null; mejorDia: components['schemas']['Dias100DiaPct'] | null
}
export type Dias100 = Omit<components['schemas']['Dias100'], 'tecnicos'> & { tecnicos: FilaDias100[] }

/** Guardado por lotes del modal "Asignar trabajos" (sub-proyecto 3b). */
export type PeticionLote = components['schemas']['LoteAsignacionesPeticion']
export type TelefonoDelLote = components['schemas']['LoteAsignacionesTelefonoDelLote']
export type AsignacionDelLote = components['schemas']['LoteAsignacionesAsignacionDelLote']
export type RespuestaLote = components['schemas']['LoteAsignacionesRespuesta']
export type ConflictoLote = components['schemas']['LoteAsignacionesConflicto']
/** Predicción de la glass automática (sub-proyecto 3b). */
export type PeticionPrediccion = components['schemas']['GlassPrediccionRequest']
export type VerdePrediccion = components['schemas']['GlassVerdeRequest']
export type RespuestaPrediccion = components['schemas']['PrediccionGlassRespuesta']

/** Stock de teléfonos y rastro (0.9.17, pieza 1 del módulo de teléfonos): espejo de solo lectura de NSYS. `estado` del
 *  móvil: STOCK, DE_PEDIDO, NO_CUENTA, VENDIDO o BAJA; `nivel` del aviso: OK, RETRASO o SIN_DATOS; fechas en hora de
 *  Madrid, sin zona. */
export type MovilStock = components['schemas']['StockTelefonosMovilStock']
export type EstadoNsys = components['schemas']['StockTelefonosEstadoImportacion']
export type MovilBuscado = components['schemas']['StockTelefonosMovilBuscado']
export type FichaMovil = components['schemas']['StockTelefonosFichaMovil']
export type EventoRastro = components['schemas']['EventoRastro']
/** 0.9.18 (spec «Columna compacta, SKU, Quién lo tiene y Revisado»): los trabajos abiertos de cada móvil (`categoria`
 *  REPARACION, GLASS o PULIDO; `entregado`, solo en la glass), la comprobación de una lista de IMEIs y la lista de
 *  importaciones de la píldora (`resultado` OK, RECHAZADO, ERROR o EN_CURSO; `historico.total` = 0 si no hay histórico).
 *  Horas de Madrid, sin zona. */
export type TrabajoAbierto = components['schemas']['TrabajoAbierto']
export type DetalleAviso = components['schemas']['DetalleAviso']
export type MovilComprobado = components['schemas']['StockTelefonosMovilComprobado']
export type ListaImportaciones = components['schemas']['StockTelefonosListaImportaciones']
export type ImportacionNsys = components['schemas']['StockTelefonosFilaImportacion']
export type ProgresoHistorico = components['schemas']['StockTelefonosProgresoHistorico']

/** 0.9.21 (spec «SKU del taller», pieza 1): lo del taller por encima de NSYS. En el stock, la ficha, «Pegar varios IMEIs» y
 *  el buscador, color, grado y SKU son los que valen; `colorNsys`, `gradoNsys` (el grado entero de NSYS, con el 100) y
 *  `skuNsys` traen lo de NSYS cuando el taller lo cambia («—» si NSYS no lo sabe) y null si no. Las opciones del diálogo «Corregir…» y su petición (`color` o `grado` null: no cambia). En el rastro, los eventos
 *  de fuente TALLER llevan `dato` (COLOR o GRADO), `origen` (MANO o REPARACION) y `motivo`; `tecnico` es quién lo hizo. */
export type PorQueTaller = components['schemas']['PorQueTaller']
export type OpcionesTaller = components['schemas']['OpcionesTaller']
export type OpcionColor = components['schemas']['OpcionColor']
export type SkuMaestro = components['schemas']['SkuMaestro']
export type PeticionTaller = components['schemas']['StockTelefonosPeticionTaller']

/** 0.9.22 (spec «plantillas NSYS» §3): las tarjetas de «Por pasar a NSYS». Las filas de Color, Grado y No está en NSYS
 *  llevan su marca «Hecho» (`hechoPor`, `hechoEn`; `hechoVolvio` si la importación vio NSYS igual y la fila cuenta otra vez); las
 *  peticiones de «Hecho» y de «deshacer» llevan la `tarjeta` (COLOR, GRADO o ALTA). Horas de Madrid, sin zona. */
export type TarjetasPorPasar = components['schemas']['TarjetasPorPasar']
export type FilaColorNsys = components['schemas']['FilaColorNsys']
export type FilaGradoNsys = components['schemas']['FilaGradoNsys']
export type FilaAltaNsys = components['schemas']['FilaAltaNsys']
export type FilaRevisarNsys = components['schemas']['FilaRevisarNsys']
export type PeticionHecho = components['schemas']['PorPasarPeticionHecho']
export type PeticionDeshacerHecho = components['schemas']['PorPasarPeticionDeshacer']
/** 0.9.22 pieza 3: los descartados de «No está en NSYS» («Ver descartados») y las peticiones de «descartar» (con motivo) y de su
 *  «deshacer». Una fila de «No está en NSYS» que vuelve tras un trabajo nuevo lleva `descartadoAntesPor/En/Motivo`. */
export type FilaDescartadaNsys = components['schemas']['FilaDescartadaNsys']
export type PeticionDescarte = components['schemas']['PorPasarPeticionDescarte']
export type PeticionDeshacerDescarte = components['schemas']['PorPasarPeticionDeshacerDescarte']

/** 0.9.22 pieza 4: «Sin grado en NSYS» en «Revisar a mano» (un móvil sin grado que ha pasado por el taller desde el 22/10, con su
 *  último trabajo y su batería recordada). Color, Grado y Revisar llevan `vendidoEn`/`bajaEn`/`vueltoDesde` si es un vendido o de
 *  baja que ha vuelto; `OpcionesTaller` trae la batería recordada (`bateriaIdRep`, `bateriaNueva`, `bateriaEn`). */
export type FilaSinGradoNsys = components['schemas']['FilaSinGradoNsys']

/** 0.9.27 (spec «ignorar» §4.2): un vendido o de baja ignorado de las filas ámbar, para «Ver ignorados»; `tarjetas` dice en cuáles
 *  saldría (COLOR, GRADO, REVISAR). Las filas de Color, Grado, Revisar y Sin grado llevan `ignoradoAntesPor`/`ignoradoAntesEn` si
 *  un trabajo nuevo superó el ignorado. */
export type FilaIgnoradaNsys = components['schemas']['FilaIgnoradaNsys']
export type PeticionIgnorado = components['schemas']['PorPasarPeticionIgnorado']

/** «Fuera de su caja»: la quinta tarjeta de «Por pasar a NSYS». Un móvil en la empresa con grado F, FD o RMA (`grado`, el que vale)
 *  en una caja que no es la de su grado: `caja`, la de NSYS hoy (null: sin caja); `ubicacion`, cómo la llama el ERP;
 *  `cajaQueToca`, «CF021», «Desguace» o «Funcionalidad pendiente»; `gradoNsys`, el de NSYS si el taller lo ha cambiado. */
export type FilaCajaNsys = components['schemas']['FilaCajaNsys']

/** 0.9.25 (spec «Qué revisar» §10.3): la hoja que el servidor convierte en el Excel para imprimir (todo textos). */
export type PeticionExcel = components['schemas']['StockTelefonosPeticionExcel']

/** Las rutas del contrato ya llevan /api/...; baseUrl es la origin: vacía en producción (misma origin),
 *  absoluta en tests porque el fetch de jsdom no admite URLs relativas. */
const baseUrl = import.meta.env.MODE === 'test' ? 'http://localhost' : ''
export const TIMEOUT_MS = 15_000

/** El límite de intentos del inicio de sesión: el servidor web responde 503 (429 si se cambia su configuración). Solo en
 *  `POST /api/auth/login`; en el resto de rutas un 503 sigue siendo "sin conexión". */
function esLimiteLogin(request: Request, status: number): boolean {
  return (status === 503 || status === 429) && request.method === 'POST' && new URL(request.url).pathname === '/api/auth/login'
}

const auth: Middleware = {
  onRequest({ request }) {
    // Cada petición sale con la sesión de SU pestaña: si la guardada ya es otra (u otra pestaña la cerró), no sale.
    if (!esSesionDeEstaPestana()) throw new SesionDeOtraPestanaError()
    // Pasada la comparación, el token guardado y el de la pestaña son el mismo: se usa el de la pestaña, sin volver a leer.
    const token = tokenDeEstaPestana()
    if (token) request.headers.set('Authorization', `Bearer ${token}`)
    return request
  },
  async onResponse({ request, response }) {
    // Por debajo de 500 el servidor ha respondido: aunque sea un error (4xx), demuestra que hay conexión.
    if (response.status < 500) reportarExito()
    if (response.ok) return response
    // Antes de clasificar: el 503 del límite no debe pasar por ConexionError (ni banner ni reintento del login).
    if (esLimiteLogin(request, response.status)) throw new LimiteLoginError(response.status, MSG_LIMITE_LOGIN)
    const texto = await response.clone().text()
    let body: unknown = texto
    try {
      body = JSON.parse(texto)
    } catch {
      /* texto plano */
    }
    // Un 503 solo es de negocio con el JSON {message} de nuestro backend (sub-proyecto 4b); el texto plano o el HTML
    // de nginx sigue siendo "sin conexión".
    const msg = response.status === 503 && typeof body === 'string' ? null : extraerMensaje(body)
    const err = clasificar(response.status, msg)
    if (err instanceof ConexionError) reportarFallo()
    else if (response.status >= 500) reportarExito()
    if (err instanceof SesionExpiradaError) dispararSesionExpirada(err.message === MSG_401_ROLES_CAMBIADOS ? 'permisos' : undefined)
    else if (err instanceof PasswordTemporalError) dispararPasswordTemporalExigida()
    throw err
  },
}

/** Estados HTTP sin cuerpo: el constructor de Response lanza si se le pasa uno. */
const SIN_CUERPO = new Set([101, 204, 205, 304])

/** openapi-fetch invoca este fetch en tiempo de ejecución como `fetch(request, requestInitExt)`, aunque
 *  su tipo solo declara un parámetro: con `init` opcional la firma sigue encajando y recibimos el segundo. */
const fetchConTimeout = async (request: Request, init?: RequestInit): Promise<Response> => {
  // La señal combina el timeout con la del llamador (TanStack Query al desmontar, AbortController propio):
  // pasar solo la del timeout descartaría la cancelación y la petición seguiría viva. Ambas se construyen
  // fuera del try: son creación de señales, no la operación que puede fallar con AbortError/TimeoutError.
  const timeout = AbortSignal.timeout(TIMEOUT_MS)
  const signal = AbortSignal.any([timeout, request.signal, init?.signal].filter((s): s is AbortSignal => !!s))
  try {
    const response = await fetch(request, { ...init, signal })
    // fetch() se resuelve con las cabeceras; el cuerpo se descarga después bajo la misma señal. Se lee entero aquí
    // para que un timeout (o un corte de red) durante la descarga pase por este catch y no escape como un AbortError
    // suelto desde response.json() o desde el middleware. La Response nueva conserva estado y cabeceras.
    const cuerpo = SIN_CUERPO.has(response.status) || response.body === null ? null : await response.arrayBuffer()
    return new Response(cuerpo, { status: response.status, statusText: response.statusText, headers: response.headers })
  } catch (e) {
    const nombre = e instanceof Error ? e.name : ''
    // El navegador puede rechazar la lectura del cuerpo con un AbortError genérico aunque la causa sea el timeout:
    // lo que decide es si la señal del timeout ha vencido.
    const esTimeout = nombre === 'TimeoutError' || timeout.aborted
    // Cancelación del llamador (p. ej. TanStack Query al desmontar): no es una caída del servidor.
    if (!esTimeout && nombre === 'AbortError') throw e
    // Solo la red (TypeError de fetch) y el timeout se disfrazan de "sin conexión".
    if (!esTimeout && !(e instanceof TypeError)) throw e
    reportarFallo()
    // El detalle (causa técnica) lo muestra el diálogo cuando el corte ocurre durante una acción del usuario.
    const detalle = esTimeout ? MSG_TIMEOUT : e instanceof Error ? e.message : String(e)
    throw new ConexionError(0, MSG_SIN_CONEXION + (esTimeout ? ` (${MSG_TIMEOUT})` : ''), detalle)
  }
}

export const api = createClient<paths>({
  baseUrl,
  fetch: fetchConTimeout,
})
api.use(auth)
