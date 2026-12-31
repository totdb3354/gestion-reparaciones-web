import { expect, type APIRequestContext, type Page } from '@playwright/test'

// Lo común de las E2E de Pedidos (pedidos-marcas, pedidos-salida, pedidos-rango; el login con la guarda del letrero está en entrar.ts):
// la llamada a la API, los IMEI sintéticos, la copia exacta de las reglas de filas.ts que deciden qué filas se ven y la limpieza de lo
// que escriben las pruebas (al empezar, los restos de una pasada cortada; al terminar, las filas tocadas, con un segundo login si la
// sesión de la página ya no llega a la API).

/** La fila tal como la manda `GET /api/pedidos/filas` (FilaVista de src/shared/api/schema.d.ts), con los campos que usan las pruebas. */
export type Fila = {
  idFila: number; fecha: string; canal: string | null; pedido: string | null; plataforma: string | null; sku: string | null
  imei: string | null; imeiReservado: string | null; estado: string; editable: boolean
  marca: string | null; marcaNota: string | null; marcaPor: string | null
  impresaEn: string | null; faltaEnviarEn: string | null; asociadaEn: string | null
  fechaSalida: string | null; salidaDesde: string | null; pais: string | null
}

// ── Reglas de la pantalla ────────────────────────────────────────────────────────────────────────────────────────────────────
// COPIA EXACTA de src/modules/telefonos/pedidos/filas.ts (las E2E no importan de src: el tsconfig.node.json de las E2E no resuelve el
// alias `@/` y filas.ts trae de paso salida.ts, modelos, etc.). Si cambia alguna de estas funciones allí, hay que cambiarla aquí:
//   estadoDe (l.154), estadoPantalla (l.205), esPendiente (l.231), yaNoEsta (l.237), esAmazon / sinAsociar / pedidoVisible
//   (l.241-247), faltaImei (l.332), sinStock (l.340), TIENDAS / tiendaDe / textoTienda (l.423-437), diaDe + separarPorPeriodo (l.554-567),
//   y el filtro de «ya no están» de PedidosPage.tsx (l.60-65). Números de línea a 28/12/2026 (main 1.19.1).

export type EstadoFila = 'PENDIENTE' | 'ENVIADA' | 'NO_PENDIENTE' | 'HISTORICO'
export function estadoDe(f: Fila): EstadoFila {
  switch (f.estado) {
    case 'ENVIADA':
    case 'NO_PENDIENTE':
    case 'HISTORICO': return f.estado
    // PENDIENTE y cualquier valor que la web aún no conozca: se trata como pendiente.
    default: return 'PENDIENTE'
  }
}
export type EstadoPantalla = 'PENDIENTE' | 'FALTA_ENVIAR' | 'GENERADA' | 'ENVIADO' | 'NO_PENDIENTE' | 'CANCELADO' | 'HISTORICO'
export function estadoPantalla(f: Fila): EstadoPantalla {
  const e = estadoDe(f)
  if (f.marca === 'CANCELADO' && e !== 'HISTORICO') return 'CANCELADO'
  if (e !== 'ENVIADA') return e
  return f.faltaEnviarEn ? 'FALTA_ENVIAR' : f.impresaEn ? 'ENVIADO' : 'GENERADA'
}
export function esPendiente(f: Fila): boolean {
  const e = estadoPantalla(f)
  return e === 'PENDIENTE' || e === 'FALTA_ENVIAR'
}
/** 1.2.0: «Ya no está en ShippyPro» o «Ya no está en el Simulador»; las del Simulador con IMEI están terminadas y no cuentan. */
export const yaNoEsta = (f: Fila): boolean => estadoPantalla(f) === 'NO_PENDIENTE' && !(f.canal === 'SIMULADOR' && !!f.imei)
const CANALES_AMAZON = new Set(['AMAZON', 'AMAZON_STOCKROOM'])
export const esAmazon = (f: Fila): boolean => f.canal != null && CANALES_AMAZON.has(f.canal)
export const sinAsociar = (f: Fila): boolean => esAmazon(f) && !f.asociadaEn
/** El pedido que enseña la fila: en Amazon sin asociar, «sin asociar» (null). */
export const pedidoVisible = (f: Fila): string | null => (sinAsociar(f) ? null : f.pedido)
export function faltaImei(f: Fila): boolean {
  return (f.editable || f.canal === 'SIMULADOR') && !f.imei && f.marca !== 'CANCELADO'
}
/** Lo que deja el contador «N sin stock»: pendiente, sin IMEI, sin reserva y sin marca. */
export const sinStock = (f: Fila): boolean => esPendiente(f) && faltaImei(f) && !f.imeiReservado && !f.marca
export const TIENDAS: { valor: string; texto: string }[] = [
  { valor: 'AMAZON', texto: 'AMZ' },
  { valor: 'AMAZON_STOCKROOM', texto: 'FNSK' },
  { valor: 'DISTRIBUIDORES', texto: 'Fonestockroom' },
  { valor: 'PARTICULARES', texto: 'Fonestore' },
  { valor: 'BACKIPHONE', texto: 'BackiPhone' },
  { valor: 'SIMULADOR', texto: 'Simulador' },
  { valor: 'OTROS', texto: 'Histórico (otros)' },
]
const VALORES_TIENDA = new Set(TIENDAS.map((t) => t.valor))
export const tiendaDe = (f: Fila): string => (f.canal && VALORES_TIENDA.has(f.canal) ? f.canal : 'OTROS')
export const textoTienda = (valor: string): string => TIENDAS.find((t) => t.valor === valor)?.texto ?? valor
const diaDe = (f: Fila): string => f.fecha.slice(0, 10)
/** `delPeriodo` de separarPorPeriodo: la fila es del periodo (extremos incluidos). */
export const delPeriodo = (f: Fila, desde: string, hasta: string): boolean => diaDe(f) >= desde && diaDe(f) <= hasta
/** Lo que enseña la tabla (y cuentan los contadores) sin búsqueda ni interruptores: las filas del periodo sin las que «ya no están», en
 *  el orden recibido (PedidosPage.tsx: `partes.delPeriodo` y después `filter(!yaNoEsta)`). */
export const visibles = (lista: Fila[], desde: string, hasta: string): Fila[] => lista.filter((f) => delPeriodo(f, desde, hasta) && !yaNoEsta(f))
// ── Fin de la copia de filas.ts ──────────────────────────────────────────────────────────────────────────────────────────────

/** IMEI sintético con la cifra de control de Luhn buena y un prefijo que no existe en la realidad (0099): no está en el stock (no suelta
 *  ninguna reserva). Calculado aquí, sin el código de producción. */
export function imeiSintetico(): string {
  const base = '0099' + String(Math.floor(Math.random() * 1e10)).padStart(10, '0')
  let suma = 0
  for (let i = 0; i < base.length; i++) {
    let d = Number(base[base.length - 1 - i])
    if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9 }
    suma += d
  }
  return base + String((10 - (suma % 10)) % 10)
}
/** ¿Es un IMEI de los que fabrica `imeiSintetico` (0099 + 11 cifras)? */
export const esImeiSintetico = (imei: string | null): boolean => !!imei && /^0099\d{11}$/.test(imei)
/** ¿Es una marca con la nota de las pruebas («prueba E2E …»)? Lo único que la limpieza del principio quita en filas que no son suyas. */
export const tieneNotaDePrueba = (f: Fila): boolean => !!f.marca && (f.marcaNota ?? '').startsWith('prueba E2E')
/** ¿La puso el usuario de las E2E? (`marcaPor` es su nombre de usuario, el mismo del login). Esa cuenta también se usa a mano en preprod. */
const esDelUsuario = (f: Fila, usuarioE2E: string): boolean => !!f.marca && f.marcaPor?.toLowerCase() === usuarioE2E.toLowerCase()
/** ¿Es una marca puesta por la prueba en una de SUS filas? Con su nota o puesta por el usuario de las E2E. Solo para el `afterAll`, que
 *  mira las filas que la propia prueba ha tocado; en las demás filas vale solo `tieneNotaDePrueba`. */
const esMarcaDePrueba = (f: Fila, usuarioE2E: string): boolean => tieneNotaDePrueba(f) || esDelUsuario(f, usuarioE2E)

export const escapar = (c: string) => c.replace(/[.*+?^$|()[\]{}\\]/g, '\\$&')
export const claveIdem = (prefijo: string) => `${prefijo}-${Date.now()}-${Math.random().toString(36).slice(2)}`

// ── La API ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export type Respuesta = { status: number; json: unknown }
export type Api = (metodo: 'GET' | 'PUT', ruta: string, cuerpo?: unknown) => Promise<Respuesta>
/** La sesión ya no llega a la API: la página no responde (p. ej. «Failed to fetch» tras suspenderse el PC) o el servidor dice 401. */
export class SesionCaida extends Error {}

/** La API con el token de la sesión de la página (misma origin que la app), con su Idempotency-Key en las escrituras. */
export function apiDePagina(page: Page, token: string, prefijo: string): Api {
  return async (metodo, ruta, cuerpo) => {
    let r: Respuesta
    try {
      r = await page.evaluate(async ([m, rr, c, t, k]) => {
        const cab: Record<string, string> = { Authorization: `Bearer ${t}` }
        if (c) { cab['Content-Type'] = 'application/json'; cab['Idempotency-Key'] = k as string }
        const res = await fetch(rr as string, { method: m as string, headers: cab, body: (c as string | undefined) ?? undefined })
        return { status: res.status, json: await res.json().catch(() => null) }
      }, [metodo, ruta, cuerpo === undefined ? undefined : JSON.stringify(cuerpo), token, claveIdem(prefijo)] as const)
    } catch (err) {
      throw new SesionCaida(`la página no llega a la API: ${String(err).slice(0, 160)}`)
    }
    if (r.status === 401) throw new SesionCaida(`${metodo} ${ruta.split('?')[0]}: HTTP 401`)
    return r
  }
}

type ConPeticiones = { request: { newContext: (o: { baseURL: string }) => Promise<APIRequestContext> } }
/** Sesión nueva solo por la API (`playwright.request`), para limpiar cuando la de la página ya no sirve. Solo se usa después de que el
 *  `beforeAll` haya comprobado el letrero de PREPRODUCCIÓN con el mismo `baseURL`. El login tiene el mismo límite que el de la pantalla
 *  (entrar.ts): con 429/503 espera 13 s y lo reintenta. */
export async function sesionPorApi(playwright: ConPeticiones, baseURL: string, usuario: string, clave: string, prefijo: string): Promise<{ api: Api; cerrar: () => Promise<void> }> {
  const ctx = await playwright.request.newContext({ baseURL })
  for (let intento = 0; intento < 5; intento++) {
    const login = await ctx.post('/api/auth/login', { data: { usuario, password: clave } })
    if (login.status() === 200) {
      const { token } = (await login.json()) as { token: string }
      const api: Api = async (metodo, ruta, cuerpo) => {
        const headers: Record<string, string> = { Authorization: `Bearer ${token}` }
        if (cuerpo !== undefined) headers['Idempotency-Key'] = claveIdem(prefijo)
        const res = await ctx.fetch(ruta, { method: metodo, headers, data: cuerpo })
        if (res.status() === 401) throw new SesionCaida(`${metodo} ${ruta.split('?')[0]}: HTTP 401 (sesión por la API)`)
        return { status: res.status(), json: await res.json().catch(() => null) }
      }
      return { api, cerrar: () => ctx.dispose() }
    }
    if (login.status() !== 429 && login.status() !== 503) {
      await ctx.dispose()
      throw new Error(`POST /api/auth/login (${usuario}): HTTP ${login.status()}`)
    }
    await new Promise((r) => setTimeout(r, 13_000))
  }
  await ctx.dispose()
  throw new Error(`POST /api/auth/login (${usuario}): sigue el límite de inicios de sesión`)
}

export async function leerFilas(api: Api, rutaFilas: string): Promise<Fila[]> {
  const r = await api('GET', rutaFilas)
  if (r.status !== 200) throw new Error(`GET ${rutaFilas.split('?')[0]}: HTTP ${r.status}`)
  return (r.json as { filas: Fila[] }).filas
}
export async function filaPorApi(api: Api, rutaFilas: string, id: number): Promise<Fila> {
  const f = (await leerFilas(api, rutaFilas)).find((x) => x.idFila === id)
  expect(f, `la fila ${id} sigue en la lista`).toBeTruthy()
  return f as Fila
}

// ── Limpieza ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Deja como estaban las filas `ids`: primero los IMEI (quitar «Cancelado» con su IMEI puesto en otra fila viva daría 409) y después
 *  las marcas, y comprueba que quedan sin ellos. Solo quita lo que es de las pruebas: un IMEI si `esNuestro(imei)` y una marca si
 *  `esMarcaNuestra(fila)`; lo demás (un IMEI o una marca que alguien puso a mano mientras tanto) no lo toca y lo avisa en `ajeno`.
 *  `caida`: la sesión dejó de llegar a la API a mitad (lo que falte se reintenta con otra sesión). */
export async function limpiarFilas(api: Api, rutaFilas: string, ids: number[], esNuestro: (imei: string) => boolean, esMarcaNuestra: (f: Fila) => boolean):
  Promise<{ hechos: string[]; fallos: string[]; ajeno: string[]; caida: boolean }> {
  const hechos: string[] = [], fallos: string[] = [], ajeno: string[] = []
  if (ids.length === 0) return { hechos, fallos, ajeno, caida: false }
  const de = (lista: Fila[]) => ids.map((id) => [id, lista.find((f) => f.idFila === id)] as const)
  try {
    for (const [id, f] of de(await leerFilas(api, rutaFilas))) {
      if (!f) { fallos.push(`fila ${id}: ya no está en la lista`); continue }
      if (!f.imei) continue
      if (!esNuestro(f.imei)) { ajeno.push(`fila ${id}: tiene el IMEI ${f.imei}, que no puso la prueba (no se toca)`); continue }
      const r = await api('PUT', `/api/pedidos/filas/${id}/imei`, { imei: null, imeiAnterior: f.imei })
      if (r.status >= 300) fallos.push(`fila ${id}: no se pudo quitar el IMEI ${f.imei} (HTTP ${r.status})`)
      else hechos.push(`fila ${id}: quitado el IMEI ${f.imei}`)
    }
    for (const [id, f] of de(await leerFilas(api, rutaFilas))) {
      if (!f?.marca) continue
      if (!esMarcaNuestra(f)) { ajeno.push(`fila ${id}: tiene la marca ${f.marca} de ${f.marcaPor ?? '¿?'}, que no puso la prueba (no se toca)`); continue }
      const r = await api('PUT', `/api/pedidos/filas/${id}/marca`, { marca: null, nota: null, marcaAnterior: f.marca })
      if (r.status >= 300) fallos.push(`fila ${id}: no se pudo quitar la marca ${f.marca} (HTTP ${r.status})`)
      else hechos.push(`fila ${id}: quitada la marca ${f.marca}`)
    }
    for (const [id, f] of de(await leerFilas(api, rutaFilas))) {
      if (!f) continue
      if ((f.imei && esNuestro(f.imei)) || (f.marca && esMarcaNuestra(f))) fallos.push(`fila ${id}: quedó con imei=${f.imei} marca=${f.marca}`)
    }
  } catch (err) {
    if (err instanceof SesionCaida) return { hechos, fallos, ajeno, caida: true }
    fallos.push(String(err))
  }
  return { hechos, fallos, ajeno, caida: false }
}

/** La limpieza del `afterAll`: con la sesión de la página y, si ya no llega a la API (401 o «Failed to fetch»), una vez más con una
 *  sesión nueva por la API. Devuelve lo que no se pudo dejar como estaba (vacío si todo bien). */
export async function limpiarAlTerminar(o: {
  api: Api; nuevaSesion: () => Promise<{ api: Api; cerrar: () => Promise<void> }>; rutaFilas: string; ids: number[]; usuarioE2E: string
  esNuestro: (imei: string) => boolean
}): Promise<string[]> {
  const esMarcaNuestra = (f: Fila) => esMarcaDePrueba(f, o.usuarioE2E)
  let r = await limpiarFilas(o.api, o.rutaFilas, o.ids, o.esNuestro, esMarcaNuestra)
  if (r.caida) {
    console.log('limpieza: la sesión de la página ya no llega a la API; se vuelve a entrar por la API y se reintenta')
    let s: { api: Api; cerrar: () => Promise<void> }
    try { s = await o.nuevaSesion() } catch (err) { return [...r.fallos, `no se pudo volver a entrar: ${String(err)}`] }
    try { r = await limpiarFilas(s.api, o.rutaFilas, o.ids, o.esNuestro, esMarcaNuestra) } finally { await s.cerrar() }
    if (r.caida) r.fallos.push('la sesión nueva tampoco llega a la API')
  }
  for (const h of r.hechos) console.log(`limpieza: ${h}`)
  for (const a of r.ajeno) console.warn(`limpieza: ${a}`)
  return r.fallos
}

/** Al empezar, antes de elegir filas: los restos de una pasada anterior que se cortó sin su `afterAll` (p. ej. el PC suspendido). Mira
 *  solo `lista` y solo quita un IMEI sintético (0099 + 11 cifras) y una marca con la nota «prueba E2E …». Otra marca del usuario de las
 *  E2E puede ser de alguien que prueba a mano con esa cuenta: se dice en el log y no se toca. Devuelve cuántas filas ha limpiado (0: la
 *  lista sigue valiendo; si no, hay que volver a leerla). Si queda algo sin quitar, falla: no se sigue con datos sucios. */
export async function limpiarRestos(api: Api, rutaFilas: string, lista: Fila[], usuarioE2E: string): Promise<number> {
  const otras = lista.filter((f) => esDelUsuario(f, usuarioE2E) && !tieneNotaDePrueba(f))
  if (otras.length > 0) console.warn(`marcas del usuario de las E2E sin la nota «prueba E2E» (no se tocan): ${otras.map((f) => `fila ${f.idFila} ${f.marca}`).join(', ')}`)
  const ids = lista.filter((f) => esImeiSintetico(f.imei) || tieneNotaDePrueba(f)).map((f) => f.idFila)
  if (ids.length === 0) return 0
  console.log(`restos de una pasada anterior en ${ids.length} filas (${ids.join(', ')}): se limpian antes de empezar`)
  const r = await limpiarFilas(api, rutaFilas, ids, esImeiSintetico, tieneNotaDePrueba)
  for (const h of r.hechos) console.log(`restos: ${h}`)
  for (const a of r.ajeno) console.warn(`restos: ${a}`)
  if (r.caida) r.fallos.push(`la sesión dejó de llegar a la API al limpiar los restos (filas ${ids.join(', ')})`)
  if (r.fallos.length > 0) throw new Error(`HAY QUE LIMPIAR A MANO (restos de una pasada anterior): ${r.fallos.join(' | ')}`)
  return ids.length
}
