import { expect, type Page } from '@playwright/test'
import type { StockFalso } from './stockFalso'
import type { PedidosFalsos } from './pedidosFalsos'
import type { AsignacionesFalsas } from './asignacionesFalsas'

// API falsa para las pruebas visuales y del móvil (datos inventados). Dos grupos:
//  - Lo que pide el armazón en segundo plano, en TODAS las pantallas (avisos de la campana, badges del menú, indicador NSYS,
//    asignaciones, carga de técnicos): responde con datos válidos y vacíos o neutros (listas vacías, contadores a 0, NSYS «OK»).
//    Si dieran 404, cada refetch (abrir el ☰, volver el foco) abriría el diálogo global «Error» y taparía la pantalla.
//  - Lo propio de cada pantalla: 404, así pinta su barra, su columna, sus filtros y sus cabeceras con su estado vacío o de error,
//    siempre igual. Con `retry: false` en el queryClient, el 404 llega al momento.
// `/api/eventos` (canal de avisos en directo, `fetch` directo) queda en 404: el canal lo trata como «servidor anterior» y no avisa.
// Reloj fijo para que las fechas por defecto de los filtros no cambien de un día a otro.

export const HORA_FIJA = new Date('2026-12-14T10:00:00')

const desglose = (normales: number) => ({ normales, chasis: 0, porCerrar: 0, glass: 1, enEsperaPieza: 0 })
const fila = (idTec: number, nombre: string, pctHecho: number, pctPendiente: number) => ({
  idTec, nombre, pctHecho, pctPendiente, hecho: desglose(3), pendiente: desglose(2), sinJornada: false, horasHoy: 9, horarioPropio: false,
})
const CARGA = {
  pedidos: [fila(1, 'Técnico A', 60, 32), fila(2, 'Técnico B', 40, 24), fila(3, 'Técnico C', 20, 20), fila(4, 'Técnico D', 10, 8)],
  total: [fila(1, 'Técnico A', 70, 22), fila(2, 'Técnico B', 45, 19), fila(3, 'Técnico C', 25, 15), fila(4, 'Técnico D', 12, 6)],
}

const DEL_ARMAZON: Record<string, unknown> = {
  '/api/stock-telefonos/estado': { ultimaExportacion: '2026-12-14T09:50:00', nivel: 'OK', ultimoFallo: null, motivoFallo: null },
  '/api/solicitudes/count': { value: 0 },
  '/api/solicitudes-stock/count': { value: 0 },
  '/api/solicitudes': [],
  '/api/solicitudes-stock': [],
  '/api/componentes/gestionados': [],
  '/api/reparaciones/asignaciones': [],
  '/api/glass/asignaciones': [],
  '/api/pulidos/asignaciones': [],
  '/api/reparaciones/pendientes/contadores': { reparaciones: 0, glass: 0, pulidos: 0 },
}

/** «Salida de …» (1.20.0): jornada de 8:30 a 14:30, salvo el miércoles, que entra a las 15:00. */
const dia = (fecha: string, entrada = '08:30', salidaNormal = '14:30') => ({ fecha, entrada, salidaNormal })
const SALIDAS = {
  hoy: '2026-12-14', entradaHoy: '08:30', salidaNormalHoy: '14:30',
  dias: [dia('2026-12-14'), dia('2026-12-15'), dia('2026-12-16', '15:00', '21:00'), dia('2026-12-17'), dia('2026-12-18'), dia('2026-12-21')],
  marcadas: [{ fecha: '2026-12-14', salida: '18:00', por: 'Responsable' }, { fecha: '2026-12-15', salida: '18:00', por: 'Responsable' }],
  saltados: [],
}

export type PendientesFalsos = { reparaciones?: unknown[]; glass?: unknown[]; pulidos?: unknown[] }

const SESIONES = {
  admin: { idUsu: 1, nombreUsuario: 'admin', rol: 'ADMIN', idTec: null, token: 'jwt-admin', passwordTemporal: false },
  tecnico: { idUsu: 8, nombreUsuario: 'tecnico_demo', rol: 'TECNICO', idTec: 4, token: 'jwt-tec', passwordTemporal: false },
  super: { idUsu: 7, nombreUsuario: 'super_demo', rol: 'SUPERTECNICO', idTec: 3, token: 'jwt-super', passwordTemporal: false },
} as const

const LISTA_PENDIENTES: Record<string, keyof PendientesFalsos> = {
  '/api/reparaciones/asignaciones': 'reparaciones',
  '/api/glass/asignaciones': 'glass',
  '/api/pulidos/asignaciones': 'pulidos',
}

export type FormularioFalso = { asignacion: unknown; agrupados: unknown; modelo: string }

/** Respuestas de la carga y del guardado del formulario de reparación (flujo nuevo). `null` = no es del formulario. */
function respuestaFormulario(metodo: string, ruta: string, f: FormularioFalso): { status?: number; json: unknown } | null {
  if (metodo === 'GET') {
    if (ruta === '/api/componentes/agrupados') return { json: f.agrupados }
    if (/^\/api\/reparaciones\/asignaciones\/[^/]+\/solicitudes$/.test(ruta)) return { json: [] }
    if (/^\/api\/reparaciones\/asignaciones\/[^/]+$/.test(ruta)) return { json: f.asignacion }
    if (/^\/api\/reparaciones\/imei\/[^/]+\/incidencia-activa$/.test(ruta)) return { json: { value: null } }
    if (/^\/api\/reparaciones\/imei\/[^/]+\/asignaciones-activas$/.test(ruta)) return { json: [] }
    if (/^\/api\/reparaciones\/imei\/[^/]+\/acciones$/.test(ruta)) return { json: [] }
    if (/^\/api\/telefonos\/[^/]+\/modelo$/.test(ruta)) return { json: { value: f.modelo } }
    if (/^\/api\/reparaciones\/[^/]+\/borrador$/.test(ruta)) return { json: { contenido: null } }
  }
  if ((metodo === 'PUT' || metodo === 'DELETE') && /^\/api\/reparaciones\/[^/]+\/borrador$/.test(ruta)) return { json: {} }
  if (metodo === 'POST' && /^\/api\/reparaciones\/[^/]+\/filas$/.test(ruta)) return { status: 201, json: { value: 'R20261215_9' } }
  if (metodo === 'POST' && /^\/api\/reparaciones\/[^/]+\/agotar-componente$/.test(ruta)) return { status: 201, json: {} }
  if (metodo === 'POST' && ruta === '/api/reparaciones/completa') return { status: 201, json: {} }
  return null
}

/** Respuestas de Stock de teléfonos y del detalle de un IMEI. `null` = no es de aquí. La ficha es la misma para cualquier IMEI. */
function respuestaStock(metodo: string, ruta: string, s: StockFalso): { json: unknown } | null {
  if (metodo === 'GET') {
    if (ruta === '/api/stock-telefonos') return { json: s.moviles }
    if (ruta === '/api/stock-telefonos/por-pasar/tarjetas') return { json: s.tarjetas }
    if (/^\/api\/stock-telefonos\/\d{6,}\/rastro$/.test(ruta)) return { json: [] }
    if (/^\/api\/stock-telefonos\/\d{6,}$/.test(ruta)) return { json: s.ficha }
    if (ruta === '/api/reparaciones/historial') return { json: s.trabajos.reparaciones }
    if (ruta === '/api/glass/historial') return { json: s.trabajos.glass }
    if (ruta === '/api/pulidos/historial') return { json: s.trabajos.pulidos }
    if (ruta === '/api/tecnicos' || ruta === '/api/tecnicos/activos') return { json: [] }
  }
  if ((metodo === 'PUT' || metodo === 'DELETE' || metodo === 'POST') && ruta.startsWith('/api/stock-telefonos/por-pasar/')) return { json: {} }
  return null
}

/** Asignaciones (supertécnico): las tres listas SIN `?tecnico=` (las de la vista; el armazón las pide igual), técnicos, clientes y
 *  lo que pide «Asignar trabajos». Las escrituras cambian la copia de la página (se ve al recargar la lista). `null` = no es suyo. */
function respuestaAsignaciones(metodo: string, url: URL, a: AsignacionesFalsas, cuerpo: () => Record<string, unknown> | null): { status?: number; json: unknown } | null {
  const ruta = url.pathname
  const listas: Record<string, unknown[]> = { '/api/reparaciones/asignaciones': a.reparaciones, '/api/glass/asignaciones': a.glass, '/api/pulidos/asignaciones': a.pulidos }
  if (metodo === 'GET') {
    if (ruta in listas && !url.searchParams.has('tecnico')) return { json: listas[ruta] }
    if (ruta === '/api/tecnicos/activos' || ruta === '/api/tecnicos') return { json: a.tecnicos }
    if (ruta === '/api/clientes' || ruta === '/api/clientes/activos') return { json: a.clientes }
    if (/^\/api\/telefonos\/\d+\/modelo$/.test(ruta)) return { json: { value: '13' } }
    if (/^\/api\/telefonos\/\d+\/cliente$/.test(ruta)) return { json: { value: '' } }
    return null
  }
  if (metodo === 'POST') {
    if (ruta === '/api/stock-telefonos/comprobar') return { json: ((cuerpo()?.imeis as string[]) ?? []).map((imei) => ({ imei, encontrado: true })) }
    if (ruta === '/api/glass/prediccion') return { json: { idTec: 2, nombre: 'Técnico B' } }
    if (ruta === '/api/asignaciones/lote') return { json: { creadas: [], conflictos: [] } }
    if (ruta === '/api/telefonos') return { json: {} }
    return null
  }
  const m = /^\/api\/(reparaciones|pulidos)\/asignaciones\/([^/]+)(\/urgente|\/chasis)?$/.exec(ruta)
  if (metodo === 'PATCH' && m) {
    const todas = [...a.reparaciones, ...a.glass, ...a.pulidos] as Record<string, unknown>[]
    const f = todas.find((x) => x.idRep === m[2])
    if (!f) return { status: 404, json: {} }
    const c = cuerpo() ?? {}
    if (m[3] === '/urgente') f.urgente = c.urgente
    else if (m[3] === '/chasis') f.esChasis = c.esChasis
    else {
      const t = (a.tecnicos as { idTec: number; nombre: string }[]).find((x) => x.idTec === c.idTec)
      Object.assign(f, { idTec: c.idTec, nombreTecnico: t?.nombre ?? '', updatedAt: '2026-12-14T10:00:01' })
    }
    return { json: f }
  }
  return null
}

/** Respuestas de Pedidos de teléfonos. `null` = no es de aquí. Las filas se copian por página: lo que se guarda (IMEI, marca, «falta
 *  por enviar», validación) cambia la copia y se ve al recargar la lista, como en el servidor. La vista del Simulador va vacía. */
function respuestaPedidos(metodo: string, url: URL, filas: PedidosFalsos['filas'], p: PedidosFalsos, cuerpo: () => Record<string, unknown> | null): { json: unknown } | null {
  const ruta = url.pathname
  if (metodo === 'GET') {
    if (ruta === '/api/pedidos/filas') return { json: { filas: url.searchParams.get('vista') === 'simulador' ? [] : filas, hayMas: false } }
    if (ruta === '/api/pedidos/fuentes') return { json: [{ fuente: 'SHIPPYPRO', ultimaBuena: '2026-12-14T09:50:00', resultado: 'OK', filas: filas.length, skuDesconocidos: null, motivo: null, nivel: 'OK', aviso: null }] }
    if (ruta === '/api/pedidos/asociaciones') return { json: { canales: [] } }
    if (/^\/api\/pedidos\/filas\/\d+\/recomendados$/.test(ruta)) return { json: p.recomendados }
    if (/^\/api\/pedidos\/filas\/\d+\/cambios$/.test(ruta)) return { json: [] }
  }
  const m = /^\/api\/pedidos\/filas\/(\d+)\/(imei|marca|falta-enviar|validacion)$/.exec(ruta)
  if (metodo === 'PUT' && m) {
    const f = filas.find((x) => x.idFila === Number(m[1]))
    if (!f) return null
    const c = cuerpo() ?? {}
    if (m[2] === 'imei') Object.assign(f, { imei: c.imei ?? null, imeiReservado: null, nivel: c.imei ? 'OK' : null })
    if (m[2] === 'marca') Object.assign(f, { marca: c.marca ?? null, marcaNota: c.marca ? (c.nota ?? null) : null, marcaEn: c.marca ? '2026-12-14T10:00:00' : null, marcaPor: c.marca ? 'admin' : null })
    if (m[2] === 'falta-enviar') Object.assign(f, { faltaEnviarEn: c.falta ? '2026-12-14T10:00:00' : null })
    return { json: f }
  }
  return null
}

export async function prepararApiFalsa(
  page: Page,
  opciones: { /** null: el navegador no tiene nada guardado del panel (lo de fábrica). */ panel?: 'abierto' | 'minimizado' | 'cerrado' | null; plegada?: boolean; nsys?: 'OK' | 'SIN_DATOS'; sesion?: keyof typeof SESIONES; pendientes?: PendientesFalsos; formulario?: FormularioFalso; stock?: StockFalso; pedidos?: PedidosFalsos; asignaciones?: AsignacionesFalsas; color?: string; /** 1.19.1: idTec que hoy no vienen en la carga falsa. Solo para pruebas del móvil: la carga de siempre la usan las capturas de escritorio. */ cargaAusentes?: number[] } = {},
) {
  const { panel = 'cerrado', plegada = false, nsys = 'OK', sesion = 'admin', pendientes, formulario, stock, pedidos, asignaciones, color, cargaAusentes = [] } = opciones
  const datosSesion = color === undefined ? SESIONES[sesion] : { ...SESIONES[sesion], color }
  // Copia por página (las escrituras de una prueba no pasan a la siguiente).
  const filasPedidos = pedidos ? structuredClone(pedidos.filas) : []
  const asig = asignaciones ? structuredClone(asignaciones) : null
  const marcar = (filas: Array<Record<string, unknown>>) => filas.map((f) => (cargaAusentes.includes(f.idTec as number) ? { ...f, ausente: true } : f))
  const carga = cargaAusentes.length === 0 ? CARGA : { pedidos: marcar(CARGA.pedidos), total: marcar(CARGA.total) }
  await page.clock.setFixedTime(HORA_FIJA)
  await page.addInitScript(([panel, plegada, datosSesion]) => {
    localStorage.setItem('fsgr.sesion', JSON.stringify(datosSesion))
    localStorage.setItem('fsgr.latido', String(Date.now()))
    if (panel !== null) localStorage.setItem('panelCarga', JSON.stringify({ estado: panel }))
    localStorage.setItem('columnaLateral.plegada', plegada ? 'si' : 'no')
  }, [panel, plegada, datosSesion] as const)
  await page.route((u) => u.pathname.startsWith('/api/'), (route) => {
    const url = new URL(route.request().url())
    const ruta = url.pathname
    if (formulario) {
      const r = respuestaFormulario(route.request().method(), ruta, formulario)
      if (r) return route.fulfill({ status: r.status ?? 200, json: r.json })
    }
    if (stock) {
      const r = respuestaStock(route.request().method(), ruta, stock)
      if (r) return route.fulfill({ json: r.json })
    }
    if (pedidos) {
      const r = respuestaPedidos(route.request().method(), url, filasPedidos, pedidos, () => route.request().postDataJSON() as Record<string, unknown> | null)
      if (r) return route.fulfill({ json: r.json })
    }
    if (asig) {
      const r = respuestaAsignaciones(route.request().method(), url, asig, () => route.request().postDataJSON() as Record<string, unknown> | null)
      if (r) return route.fulfill({ status: r.status ?? 200, json: r.json })
    }
    // Las listas de Pendientes: el técnico las pide sin `?tecnico=`; el supertécnico, con su `?tecnico=`. Sin `?tecnico=`, para el
    // supertécnico son las del armazón (badges del menú), que siguen vacías.
    const lista = LISTA_PENDIENTES[ruta]
    if (pendientes && lista && (sesion === 'tecnico' || url.searchParams.has('tecnico'))) return route.fulfill({ json: pendientes[lista] ?? [] })
    if (pendientes && ruta === '/api/reparaciones/pendientes/contadores')
      return route.fulfill({ json: { reparaciones: pendientes.reparaciones?.length ?? 0, glass: pendientes.glass?.length ?? 0, pulidos: pendientes.pulidos?.length ?? 0 } })
    if (ruta === '/api/reparaciones/carga-tecnicos') return route.fulfill({ json: carga })
    if (/^\/api\/tecnicos\/\d+\/salidas$/.test(ruta)) return route.fulfill({ json: SALIDAS })
    if (ruta === '/api/stock-telefonos/estado' && nsys === 'SIN_DATOS') return route.fulfill({ json: { ultimaExportacion: null, nivel: 'SIN_DATOS', ultimoFallo: null, motivoFallo: null } })
    if (Object.hasOwn(DEL_ARMAZON, ruta)) return route.fulfill({ json: DEL_ARMAZON[ruta] })
    if (ruta === '/api/usuarios/yo/color' && route.request().method() === 'PUT') return route.fulfill({ status: 204 })
    return route.fulfill({ status: 404, json: {} })
  })
}

/** Espera a que acabe la carga inicial: el layout lleva `aria-busy="true"` mientras hay consultas en su primera carga.
 *  Los endpoints propios de cada pantalla dan 404 y su primer fallo abre el diálogo global «Error»: se acepta aquí, hasta que no
 *  salga ninguno, para que las capturas y las pruebas vean la pantalla limpia. Termina exigiendo que no quede ninguno.
 *  Las pruebas que esperan un diálogo «Error» no deben usar esta función. */
export async function esperarCarga(page: Page) {
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 20_000 })
  const aviso = page.getByRole('dialog', { name: 'Error', exact: true })
  for (let i = 0; i < 6; i++) {
    try { await aviso.waitFor({ state: 'visible', timeout: 700 }) } catch { break }
    await aviso.getByRole('button', { name: 'Aceptar' }).click()
    await aviso.waitFor({ state: 'hidden' })
  }
  await expect(aviso).toBeHidden()
}
