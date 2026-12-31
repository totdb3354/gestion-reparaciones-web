import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test'
import { credenciales } from './credenciales.ts'
import { entrarEnPreprod } from './entrar.ts'
import {
  apiDePagina, esImeiSintetico, esPendiente, filaPorApi as filaApi, imeiSintetico, limpiarAlTerminar, limpiarRestos, sesionPorApi,
  visibles as filasVisibles, type Api, type Fila,
} from './pedidos-comun.ts'

// pedidos-salida.spec.ts (0.9.37, spec 2026-11-18 «buscar y salida»): la fecha de salida en «Enviado», el contador «salen hoy», los tres
// «Listado» (Excel de lo que hay que buscar) y el IMEI duplicado, contra la base real de PREPRODUCCIÓN (lo que los tests unitarios solo vieron por el
// texto del SQL); desde la 0.9.44 las webs salen hoy desde su primer laborable (`salidaDesde`). Solo contra PREPRODUCCIÓN (se niega a seguir sin el letrero). No crea filas: usa las que hay.
//   - Lo que escribe: poner en una fila pendiente sin IMEI, sin reserva y sin marca el IMEI de una fila ENVIADA (o de una viva cancelada),
//     que el servidor debe aceptar; `afterAll` lo quita con `PUT /imei {imei:null, imeiAnterior}` y comprueba que la fila queda sin IMEI.
//     El IMEI prestado no puede estar reservado en ninguna fila: ponerlo a mano soltaría esa reserva (1.5.2) y no se podría devolver.
//   - Los intentos que deben dar 409 no escriben nada (se comprueba que la fila sigue sin IMEI). Aun así la fila se apunta como tocada
//     antes de cada PUT, y justo antes la prueba comprueba que sigue sin reserva, IMEI ni marca (si no, se salta).
//   - Al empezar quita los restos de una pasada anterior que se cortó sin su `afterAll` (IMEI 0099…, marcas con nota «prueba E2E»:
//     `limpiarRestos` de pedidos-comun.ts; si no puede, falla); si al terminar la sesión de la página ya no llega a la API, vuelve a entrar por la API y limpia otra vez.
//   - Los tres Excel y lo que debería salir en ellos (calculado aquí desde /api/pedidos/filas) se guardan en E2E_SALIDA_DIR (por defecto
//     test-results/pedidos-salida) para compararlos fuera con openpyxl. En WEBS el Excel va por web (DISTRIBUIDORES, PARTICULARES,
//     BACKIPHONE), cliente + SKU + día de entrada: `esperado.WEBS` lleva canal, cliente (plataforma) y fecha de cada fila y
//     `esperadoWebs` ya trae los bloques agrupados (cliente + SKU sin mayúsculas + día, uds) en el orden del Excel.
//   - Los contadores cuentan lo que se ve (0.9.38 y 1.2.0): las filas del periodo sin las que «ya no están»; no las abiertas de otras
//     fechas que el servidor manda además.
// MIENTRAS CORRE, en preprod no puede haber otra pasada de E2E (tampoco desde otra sesión) ni nadie probando Pedidos a mano con IMEI
// 0099…: la limpieza del principio quita todos los IMEI 0099… y las marcas con nota «prueba E2E», sean de quien sean.
const DIR = process.env.E2E_SALIDA_DIR ?? join('test-results', 'pedidos-salida')
const PREFIJO = 'e2e-salida'

test.describe.configure({ mode: 'serial' })

let contexto: BrowserContext
let page: Page
let token = ''
let api: Api
let base = ''
let usuario = ''
let pass = ''
let rutaFilas = ''
let lista: Fila[] = []
/** Lo que enseña la tabla (y cuentan los contadores): las filas del periodo sin las que «ya no están». */
let visibles: Fila[] = []
/** Los IMEI reservados en alguna fila: no se usan como IMEI prestado. */
let reservados = new Set<string>()
let filas: Locator
let hoy = ''
let destino: Fila | null = null // fila pendiente sin IMEI ni marca donde se prueban los IMEI ajenos
let otra: Fila | null = null // otra como ella: la del IMEI duplicado de la prueba 4
/** Las filas en las que la prueba ha intentado escribir (se apunta ANTES de cada PUT, también de los que deben dar 409): solo esas
 *  limpia el `afterAll`. */
const tocadas = new Set<number>()
/** Los IMEI de verdad (de una enviada o de una «falta por enviar») que la prueba intenta poner: el `afterAll` quita de las filas tocadas
 *  esos y los sintéticos, y nunca otro que alguien haya puesto a mano mientras tanto. */
const prestados = new Set<string>()

const filaPorApi = (id: number) => filaApi(api, rutaFilas, id)
/** Justo antes de escribir en una fila elegida: si mientras tanto ha cogido un móvil reservado (o un IMEI o una marca), la prueba se
 *  salta. Escribir en ella soltaría esa reserva (1.5.2) sin vuelta atrás. */
async function sigueLibre(...elegidas: Fila[]) {
  for (const e of elegidas) {
    const f = await filaPorApi(e.idFila)
    test.skip(!!f.imeiReservado || !!f.imei || !!f.marca, `la fila ${e.idFila} ya no está libre (reserva ${f.imeiReservado ?? '-'}, IMEI ${f.imei ?? '-'}, marca ${f.marca ?? '-'}): no se escribe en ella`)
  }
}
/** PUT del IMEI de una fila elegida, apuntándola antes como tocada. */
function ponerImei(f: Fila, imei: string | null, imeiAnterior: string) {
  tocadas.add(f.idFila)
  return api('PUT', `/api/pedidos/filas/${f.idFila}/imei`, { imei, imeiAnterior })
}
async function excel(): Promise<Buffer> {
  const b64 = await page.evaluate(async ([t]) => {
    const res = await fetch('/api/pedidos/buscar', { headers: { Authorization: `Bearer ${t}` } })
    if (!res.ok) return `ERROR ${res.status}`
    const bytes = new Uint8Array(await res.arrayBuffer())
    let s = ''
    for (const b of bytes) s += String.fromCharCode(b)
    return btoa(s)
  }, [token] as const)
  expect(b64.startsWith('ERROR'), `el Listado se descarga (${b64.slice(0, 12)})`).toBe(false)
  return Buffer.from(b64, 'base64')
}
/** Pendiente (o «falta por enviar»), sin IMEI y sin «Cancelado»: lo que cuenta el Excel. */
const cuentaEnExcel = (f: Fila) => !f.imei && f.marca !== 'CANCELADO' && (f.estado === 'PENDIENTE' || (f.estado === 'ENVIADA' && !!f.faltaEnviarEn))

/** La fecha con la que la web calcula «Sale hoy» / «Con retraso» (0.9.44; igual que `fechaReferencia` de salida.ts). */
function referencia(f: Fila, hoy: string): string | null {
  if (!f.fechaSalida) return null
  const desde = f.salidaDesde
  if (!desde || hoy > f.fechaSalida) return f.fechaSalida
  if (hoy < desde) return desde
  const dia = new Date(`${hoy}T12:00:00Z`).getUTCDay()
  if (dia !== 0 && dia !== 6) return hoy
  const d = new Date(`${hoy}T12:00:00Z`)
  do d.setUTCDate(d.getUTCDate() + 1); while (d.getUTCDay() !== 1)
  return d.toISOString().slice(0, 10)
}
const CANALES: Record<string, string[]> = { AMZ: ['AMAZON'], FNSK: ['AMAZON_STOCKROOM'], WEBS: ['DISTRIBUIDORES', 'PARTICULARES', 'BACKIPHONE'] }

/** Abre (o vuelve a cargar) la hoja de Pedidos y lee la lista exacta que pide (la misma petición y el mismo orden). */
async function cargarPedidos(volver: boolean) {
  const respuesta = page.waitForResponse((r) => /\/api\/pedidos\/filas\?/.test(r.url()) && !r.url().includes('vista=') && r.request().method() === 'GET')
  if (volver) await page.reload()
  else await page.getByRole('navigation', { name: 'Sub-navegación' }).getByRole('link', { name: 'Pedidos', exact: true }).click()
  const r = await respuesta
  const url = new URL(r.url())
  rutaFilas = url.pathname + url.search
  lista = ((await r.json()) as { filas: Fila[] }).filas
  return url
}

test.beforeAll(async ({ browser }, info) => {
  test.setTimeout(120_000)
  ;({ usuario, clave: pass } = credenciales('E2E_USER', 'E2E_PASS'))
  base = info.project.use.baseURL as string
  contexto = await browser.newContext({
    baseURL: base,
    storageState: { cookies: [], origins: [{ origin: new URL(base).origin, localStorage: [{ name: 'panelCarga', value: JSON.stringify({ estado: 'cerrado' }) }] }] },
    viewport: { width: 1600, height: 900 },
  })
  page = await contexto.newPage()
  // Antes de escribir NADA: el letrero de PREPRODUCCIÓN.
  await entrarEnPreprod(page, usuario, pass)
  token = await page.evaluate(() => (JSON.parse(localStorage.getItem('fsgr.sesion') ?? '{}') as { token?: string }).token ?? '')
  expect(token, 'hay sesión').not.toBe('')
  api = apiDePagina(page, token, PREFIJO)
  let url = await cargarPedidos(false)
  // Lo que dejó una pasada anterior cortada sin su `afterAll` (IMEI 0099…, marcas con nota «prueba E2E»): se quita y se vuelve a cargar la hoja.
  if (await limpiarRestos(api, rutaFilas, lista, usuario)) url = await cargarPedidos(true)
  const desde = url.searchParams.get('desde') ?? '', hasta = url.searchParams.get('hasta') ?? ''
  visibles = filasVisibles(lista, desde, hasta)
  reservados = new Set(lista.map((f) => f.imeiReservado).filter((x): x is string => !!x))
  filas = page.getByRole('region', { name: 'Tabla de pedidos' }).locator('tbody tr')
  // Con ~2.000 filas en el último mes la primera carga de preprod puede pasar de 5 s.
  await expect(filas.first()).toBeVisible({ timeout: 30_000 })
  hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date())
  const candidatas = lista.filter((f) => f.editable && f.estado === 'PENDIENTE' && !f.imei && !f.imeiReservado && !f.marca && !!f.pedido)
  destino = candidatas[candidatas.length - 1] ?? null
  otra = candidatas[candidatas.length - 2] ?? null
  console.log(`hoy ${hoy} · filas ${lista.length} (se ven ${visibles.length}) · fila destino ${destino?.idFila ?? 'ninguna'} · otra ${otra?.idFila ?? 'ninguna'}`)
})

test.afterAll(async ({ playwright }) => {
  test.setTimeout(120_000)
  if (!page || !token) return
  // Primero los IMEI de las filas tocadas y después la marca (quitar «Cancelado» con su IMEI puesto en otra fila viva daría 409); si
  // la sesión de la página ya no llega a la API, con un login nuevo por la API.
  const fallos = await limpiarAlTerminar({
    api, rutaFilas, ids: [...tocadas], usuarioE2E: usuario,
    esNuestro: (imei) => esImeiSintetico(imei) || prestados.has(imei),
    nuevaSesion: () => sesionPorApi(playwright, base, usuario, pass, PREFIJO),
  })
  await contexto?.close()
  if (fallos.length) throw new Error(`HAY QUE LIMPIAR A MANO: ${fallos.join(' | ')}`)
})

test('1. todas las pendientes tienen fecha de salida y el contador «salen hoy» cuadra con ellas', async () => {
  const vivas = lista.filter((f) => f.estado === 'PENDIENTE' && f.marca !== 'CANCELADO')
  const sinFecha = vivas.filter((f) => !f.fechaSalida)
  console.log(`pendientes ${vivas.length} · sin fecha ${sinFecha.length} · sin país ${vivas.filter((f) => !f.pais).length}`)
  expect(sinFecha.map((f) => f.idFila), 'pendientes de ShippyPro sin fecha de salida').toEqual([])
  // `recuentoSalida` de filas.ts: `nivelSalida` 'HOY' = pendiente (o falta por enviar, `esPendiente`) con su fecha de referencia hoy.
  const deHoy = visibles.filter((f) => esPendiente(f) && referencia(f, hoy) === hoy).length
  const boton = page.getByRole('group', { name: 'Contadores' }).getByRole('button', { name: /salen hoy$/ })
  await expect(boton).toHaveText(`${deHoy} salen hoy`)
})

test('2. la columna Enviado enseña «Sale hoy» en una pendiente de hoy y la fecha en una posterior', async () => {
  const unaDeHoy = visibles.find((f) => f.estado === 'PENDIENTE' && f.marca == null && referencia(f, hoy) === hoy)
  // Una de web (su número de pedido se ve siempre; en Amazon puede salir «sin asociar»), para buscarla por el pedido.
  const posterior = lista.find((f) => f.estado === 'PENDIENTE' && f.marca == null && (referencia(f, hoy) ?? '') > hoy && !(f.canal ?? '').startsWith('AMAZON') && !!f.pedido)
  test.skip(!unaDeHoy && !posterior, 'no hay pendientes con fecha para mirar')
  console.log(`una de hoy: ${unaDeHoy ? `fila ${unaDeHoy.idFila}` : 'ninguna'} · una posterior de web: ${posterior ? `fila ${posterior.idFila}` : 'ninguna (no se mira la fecha)'}`)
  const boton = page.getByRole('group', { name: 'Contadores' }).getByRole('button', { name: /salen hoy$/ })
  if (unaDeHoy) {
    await boton.click()
    await expect(filas.first()).toContainText('Sale hoy')
    await page.getByRole('button', { name: 'Quitar filtro Sale hoy' }).click()
    await expect(boton).toHaveAttribute('aria-pressed', 'false')
  }
  if (posterior) {
    const buscador = page.getByPlaceholder(/Buscar en todo el historial/)
    await buscador.fill(posterior.pedido as string)
    const fila = filas.filter({ hasText: posterior.pedido as string }).first()
    await expect(fila).toContainText(/Sale (mañana|[a-zé]{3} \d\d\/\d\d)/)
    console.log(`fila ${posterior.idFila} (${posterior.fechaSalida} ${posterior.salidaDesde ?? ''}): ${(await fila.innerText()).replace(/\s+/g, ' ').slice(0, 160)}`)
    await buscador.fill('')
  }
})

test('3. el botón «Listado» está y baja un solo Excel con las pestañas AMZ, FNSK y Webs (se guarda con lo esperado)', async () => {
  // No se pulsa: abriría el «Guardar como» del sistema. El fichero se pide por la API, como hace el botón.
  await expect(page.getByRole('button', { name: 'Listado', exact: true })).toBeVisible()
  mkdirSync(DIR, { recursive: true })
  writeFileSync(join(DIR, 'Listado.xlsx'), await excel())
  const esperado: Record<string, { canal: string | null; plataforma: string | null; fecha: string | null; sku: string | null; pais: string | null; fechaSalida: string | null }[]> = {}
  for (const p of Object.keys(CANALES)) {
    esperado[p] = lista.filter((f) => f.canal != null && CANALES[p].includes(f.canal) && cuentaEnExcel(f))
      .map((f) => ({ canal: f.canal, plataforma: f.plataforma, fecha: f.fecha, sku: f.sku, pais: f.pais, fechaSalida: f.fechaSalida }))
  }
  // Excel de WEBS: por web, una fila por cliente + SKU (sin mayúsculas) + día de entrada, ordenadas por día, cliente y SKU.
  const esperadoWebs = CANALES.WEBS.map((canal) => {
    const grupos = new Map<string, { cliente: string; sku: string; entro: string; uds: number }>()
    for (const f of esperado.WEBS.filter((x) => x.canal === canal)) {
      const cliente = (f.plataforma ?? '').trim() || '(sin cliente)'
      const sku = f.sku ?? '(sin SKU)'
      const k = `${cliente}|${sku.toLowerCase()}|${f.fecha ?? ''}`
      const g = grupos.get(k) ?? { cliente, sku, entro: f.fecha ?? '', uds: 0 }
      g.uds++
      grupos.set(k, g)
    }
    const cmp = (a: string, b: string) => a.toLowerCase().localeCompare(b.toLowerCase())
    const filasWeb = [...grupos.values()].sort((a, b) => (a.entro || '9999').localeCompare(b.entro || '9999') || cmp(a.cliente, b.cliente) || cmp(a.sku, b.sku))
    return { canal, filas: filasWeb, total: filasWeb.reduce((n, g) => n + g.uds, 0) }
  })
  writeFileSync(join(DIR, 'esperado.json'), JSON.stringify({ hoy, esperado, esperadoWebs }, null, 2))
  console.log(`Excel y esperado en ${DIR}: ${Object.entries(esperado).map(([p, v]) => `${p} ${v.length}`).join(' · ')}`)
})

test('4. un IMEI que ya está en otra fila pendiente da 409 «Este IMEI ya está…» y no se guarda (por la API)', async () => {
  // En preprod casi ninguna pendiente tiene ya el IMEI puesto (esperan con un móvil reservado): la prueba se fabrica el caso con un
  // IMEI sintético (fuera del stock: no suelta ninguna reserva) en la fila destino, lo intenta en otra y lo quita.
  test.skip(!destino || !otra, 'no hay dos filas pendientes sin IMEI, reserva ni marca')
  await sigueLibre(destino!, otra!)
  const imei = imeiSintetico()
  const puesto = await ponerImei(destino!, imei, '')
  expect(puesto.status, JSON.stringify(puesto.json)).toBe(200)
  const r = await ponerImei(otra!, imei, '')
  expect(r.status).toBe(409)
  expect(JSON.stringify(r.json)).toContain('Este IMEI ya está')
  console.log(`409: ${JSON.stringify(r.json).slice(0, 160)}`)
  expect((await filaPorApi(otra!.idFila)).imei).toBeNull()
  const q = await ponerImei(destino!, null, imei)
  expect(q.status).toBe(200)
  expect((await filaPorApi(destino!.idFila)).imei).toBeNull()
})

test('5. el IMEI de una fila con «falta por enviar» también da 409', async () => {
  test.skip(!destino, 'no hay fila destino')
  const falta = lista.find((f) => f.estado === 'ENVIADA' && !!f.faltaEnviarEn && !!f.imei && /^\d{15}$/.test(f.imei))
  test.skip(!falta, 'no hay filas con «falta por enviar» e IMEI en la lista')
  await sigueLibre(destino!)
  // Si el servidor lo aceptara (el fallo que busca la prueba), el `afterAll` tiene que poder quitarlo: se apunta antes.
  prestados.add(falta!.imei!)
  const r = await ponerImei(destino!, falta!.imei, '')
  expect(r.status).toBe(409)
  expect((await filaPorApi(destino!.idFila)).imei).toBeNull()
})

test('6. el IMEI de una fila ya enviada (sin falta) SÍ se pone (un móvil devuelto se vuelve a vender) y se quita después', async () => {
  test.skip(!destino, 'no hay fila destino')
  const ocupados = new Set(lista.filter((f) => f.imei && (f.estado === 'PENDIENTE' || (f.estado === 'ENVIADA' && f.faltaEnviarEn)) && f.marca !== 'CANCELADO').map((f) => f.imei))
  const enviada = lista.find((f) => f.estado === 'ENVIADA' && !f.faltaEnviarEn && !!f.imei && /^\d{15}$/.test(f.imei) && !ocupados.has(f.imei) && !reservados.has(f.imei))
  test.skip(!enviada, 'no hay una enviada con un IMEI libre y sin reservar')
  await sigueLibre(destino!)
  prestados.add(enviada!.imei!)
  const r = await ponerImei(destino!, enviada!.imei, '')
  expect(r.status, JSON.stringify(r.json)).toBe(200)
  expect((await filaPorApi(destino!.idFila)).imei).toBe(enviada!.imei)
  const q = await ponerImei(destino!, null, enviada!.imei!)
  expect(q.status).toBe(200)
  expect((await filaPorApi(destino!.idFila)).imei).toBeNull()
})

test('7. el IMEI de una fila pendiente CANCELADA no bloquea (se pone y se quita)', async () => {
  // En preprod no suele haber una pendiente cancelada con IMEI: la prueba se fabrica el caso con las dos filas de la prueba 4 y un IMEI
  // sintético (fuera del stock): lo pone en la destino, la cancela, lo pone en la otra (no debe dar 409) y lo deshace todo en orden
  // (quitar la cancelación con el IMEI puesto en otra fila viva daría 409).
  test.skip(!destino || !otra, 'no hay dos filas pendientes sin IMEI, reserva ni marca')
  await sigueLibre(destino!, otra!)
  const imei = imeiSintetico()
  expect((await ponerImei(destino!, imei, '')).status).toBe(200)
  tocadas.add(destino!.idFila)
  const cancelar = await api('PUT', `/api/pedidos/filas/${destino!.idFila}/marca`, { marca: 'CANCELADO', nota: 'prueba E2E pedidos-salida', marcaAnterior: '' })
  expect(cancelar.status, JSON.stringify(cancelar.json)).toBe(200)
  expect((await filaPorApi(destino!.idFila)).marca).toBe('CANCELADO')
  const r = await ponerImei(otra!, imei, '')
  expect(r.status, JSON.stringify(r.json)).toBe(200)
  expect((await filaPorApi(otra!.idFila)).imei).toBe(imei)
  expect((await ponerImei(otra!, null, imei)).status).toBe(200)
  expect((await filaPorApi(otra!.idFila)).imei).toBeNull()
  const descancelar = await api('PUT', `/api/pedidos/filas/${destino!.idFila}/marca`, { marca: null, nota: null, marcaAnterior: 'CANCELADO' })
  expect(descancelar.status, JSON.stringify(descancelar.json)).toBe(200)
  expect((await ponerImei(destino!, null, imei)).status).toBe(200)
  const f = await filaPorApi(destino!.idFila)
  expect([f.imei, f.marca]).toEqual([null, null])
})
