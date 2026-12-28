import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test'
import { credenciales } from './credenciales.ts'

// pedidos-marcas.spec.ts (0.9.35): lo que la hoja de Pedidos hace con un lector de códigos que se equivoca (cifra suelta, cifra de control), las marcas
// de la fila (En espera de stock, «Cancelar móvil» del panel, filtro «Con marca», historial) y las filas de Amazon sin asociar con la píldora de los libros.
// Al día con la spec 2026-11-25 (el IMEI se teclea en la propia celda, sin diálogo «Poner el IMEI»): una lectura no válida no se guarda,
// deja la celda en rojo, avisa arriba («IMEI no válido: …») y abre la celda siguiente; al reabrir la roja, la lectura mala sigue en el campo
// («Guardar igual» si es la cifra de control) y una lectura nueva la sustituye. La marca y su nota se ponen en el panel de la fila.
// Solo contra PREPRODUCCIÓN (se niega a seguir sin el letrero). Preprod tiene datos reales, así que la prueba:
//   - elige al empezar, por la API, tres filas PENDIENTES de ShippyPro sin IMEI, sin reserva y sin marca (no Amazon, consecutivas entre las que el
//     lector saltaría en la tabla que se ve), y apunta sus ids;
//   - al terminar (`afterAll`, también si una comprobación falla a mitad) las deja como estaban por la API: quita el IMEI con
//     `PUT /imei {imei:null, imeiAnterior}` y la marca con `PUT /marca {marca:null, marcaAnterior}`, con su Idempotency-Key, y comprueba
//     que responde 2xx y que la fila vuelve a no tener IMEI ni marca (los apuntes del historial no se pueden borrar).
// Los IMEI son sintéticos (0099…, con cifra de control válida): no están en el stock (no sueltan ninguna reserva) y saldrán en naranja
// «no está en NSYS», que es lo esperado. Las lecturas no válidas solo se apuntan en este navegador (localStorage del contexto de la prueba).
const LETRERO_PRE = 'PREPRODUCCIÓN · datos de prueba'

type Fila = {
  idFila: number; canal: string | null; pedido: string | null; imei: string | null; imeiReservado: string | null; marca: string | null
  marcaNota: string | null; estado: string; editable: boolean; fecha: string; asociadaEn: string | null; faltaEnviarEn: string | null
}
/** `orden`: el lugar de la fila entre las que se ven con ese mismo texto de pedido, en la vista reducida de las pruebas 1-4 y en la entera. */
type Elegida = { id: number; pedido: string; orden: { reducida: number; todo: number } }

/** IMEI sintético con la cifra de control de Luhn buena y un prefijo que no existe en la realidad (0099). Calculado aquí, sin el código de producción. */
function imeiSintetico(): string {
  const base = '0099' + String(Math.floor(Math.random() * 1e10)).padStart(10, '0')
  let suma = 0
  for (let i = 0; i < base.length; i++) {
    let d = Number(base[base.length - 1 - i])
    if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9 }
    suma += d
  }
  return base + String((10 - (suma % 10)) % 10)
}
/** El mismo IMEI con la última cifra cambiada: la cifra de control no cuadra. */
const conLuhnMalo = (imei: string) => imei.slice(0, 14) + String((Number(imei[14]) + 1) % 10)
const escapar = (c: string) => c.replace(/[.*+?^$|()[\]{}\\]/g, '\\$&')
const clave = () => `e2e-marcas-${Date.now()}-${Math.random().toString(36).slice(2)}`

test.describe.configure({ mode: 'serial' })

let contexto: BrowserContext
let page: Page
let token = ''
let rutaFilas = ''
let filas: Locator
// P (prev, tambien para los errores de lectura) → M (marcada, el lector la salta) → N (next, que tambien es la que se cancela).
let P: Elegida, M: Elegida, N: Elegida, C: Elegida
let imeiTest1 = ''
let tocadas: Elegida[] = []
let hayAmazonSinAsociar = false
/** Las pruebas 1-4 van con la vista reducida a «N sin stock» (y, si hace falta, una tienda); desde la 5, sin filtros. */
let enVistaReducida = true

async function api(metodo: 'GET' | 'PUT', ruta: string, cuerpo?: unknown): Promise<{ status: number; json: unknown }> {
  return page.evaluate(async ([m, r, c, t, k]) => {
    const cab: Record<string, string> = { Authorization: `Bearer ${t}` }
    if (c) { cab['Content-Type'] = 'application/json'; cab['Idempotency-Key'] = k as string }
    const res = await fetch(r as string, { method: m as string, headers: cab, body: (c as string | undefined) ?? undefined })
    return { status: res.status, json: await res.json().catch(() => null) }
  }, [metodo, ruta, cuerpo === undefined ? undefined : JSON.stringify(cuerpo), token, clave()] as const)
}
async function filaPorApi(id: number): Promise<Fila> {
  const r = await api('GET', rutaFilas)
  const f = ((r.json as { filas: Fila[] }).filas).find((x) => x.idFila === id)
  expect(f, `la fila ${id} sigue en la lista`).toBeTruthy()
  return f as Fila
}
const celdaDe = (e: Elegida) => filas.filter({ has: page.locator('td:nth-child(5)', { hasText: new RegExp('^\\s*' + escapar(e.pedido) + '\\s*$') }) }).nth(enVistaReducida ? e.orden.reducida : e.orden.todo)
const celdaImei = (e: Elegida) => celdaDe(e).getByRole('cell').nth(3)
const celdaEnvio = (e: Elegida) => celdaDe(e).getByRole('cell').nth(5)
/** El campo del IMEI: solo hay una celda abierta a la vez. */
const campo = () => filas.getByRole('textbox', { name: 'IMEI' })
const elPanel = () => page.getByRole('region', { name: 'Detalle del pedido' })
/** El aviso de arriba de la tabla de una lectura no válida (no modal; dice el pedido). */
const avisoNoValido = (imei: string) => page.getByRole('alert').filter({ hasText: `IMEI no válido: ${imei}` })
const pendientes = async () => Number(/^(\d+)/.exec(((await page.getByRole('group', { name: 'Contadores' }).getByRole('button', { name: /pendientes$/ }).textContent()) ?? '').trim())?.[1])

async function abrirCelda(e: Elegida) {
  await celdaImei(e).getByRole('button').first().click()
  await expect(celdaImei(e)).toHaveAttribute('data-editando', 'true')
  await expect(campo()).toBeFocused()
}
/** Cierra la celda abierta (si la hay) con Escape, que con el foco en el campo es de la celda y no del panel. */
async function cerrarCelda() {
  if (await campo().isVisible()) await campo().press('Escape')
  await expect(campo()).toBeHidden()
}
async function abrirPanel(e: Elegida) {
  // El botón del pedido abre y cierra el panel: si ya es el de esta fila (aria-pressed), pulsarlo lo cerraría.
  const boton = celdaDe(e).getByRole('button', { name: e.pedido, exact: true })
  if ((await boton.getAttribute('aria-pressed')) !== 'true') await boton.click()
  await expect(elPanel()).toBeVisible()
  await expect(elPanel()).toContainText(e.pedido)
  return elPanel()
}
async function cerrarPanel() {
  if (await elPanel().isVisible()) await elPanel().getByRole('button', { name: 'Cerrar', exact: true }).click()
  await expect(elPanel()).toBeHidden()
}
/** Pone una marca desde el panel de la fila (desde la spec 2026-11-25 ya no está en la celda del IMEI): elegirla la guarda; la nota, con Enter. */
async function ponerMarca(e: Elegida, marca: string, nota?: string) {
  const p = await abrirPanel(e)
  await p.getByRole('combobox', { name: 'Marca' }).selectOption(marca)
  await expect.poll(async () => (await filaPorApi(e.id)).marca).toBe(marca)
  // El editor se vuelve a montar al llegar la fila con la marca («Puesta por … el …»): la nota se escribe después, para no perderla.
  await expect(p.getByText(/^Puesta( por .+)? el /)).toBeVisible()
  if (nota) {
    const campoNota = p.getByRole('textbox', { name: 'Nota de la marca' })
    await expect(campoNota).toBeEnabled()
    await campoNota.fill(nota)
    await campoNota.press('Enter')
    await expect.poll(async () => (await filaPorApi(e.id)).marcaNota).toBe(nota)
  }
  await cerrarPanel()
}
async function quitarMarca(e: Elegida) {
  const p = await abrirPanel(e)
  await p.getByRole('combobox', { name: 'Marca' }).selectOption('')
  await expect.poll(async () => (await filaPorApi(e.id)).marca).toBeNull()
  await cerrarPanel()
}
async function cancelarPorElPanel(e: Elegida) {
  const panel = await abrirPanel(e)
  await panel.getByRole('button', { name: 'Cancelar móvil' }).click()
  const d = page.getByRole('dialog', { name: '¿Cancelar este móvil?' })
  await d.getByRole('button', { name: 'Cancelar el móvil' }).click()
  await expect.poll(async () => (await filaPorApi(e.id)).marca).toBe('CANCELADO')
}
async function quitarCancelacionPorElPanel(e: Elegida) {
  const panel = await abrirPanel(e)
  await panel.getByRole('button', { name: 'Quitar cancelación' }).click()
  const d = page.getByRole('dialog', { name: '¿Quitar la cancelación?' })
  await d.getByRole('button', { name: 'Quitar cancelación' }).click()
  await expect.poll(async () => (await filaPorApi(e.id)).marca).toBeNull()
}
async function sinFiltros() {
  const quitar = page.getByRole('button', { name: 'Quitar filtros', exact: true })
  if (await quitar.isVisible()) await quitar.click()
  await expect(quitar).toBeHidden()
  enVistaReducida = false
}
/** La tienda de una fila y su texto en el filtro de Plataforma (`tiendaDe` y `TIENDAS` de filas.ts). */
const TIENDAS: Record<string, string> = { AMAZON: 'AMZ', AMAZON_STOCKROOM: 'FNSK', DISTRIBUIDORES: 'Fonestockroom', PARTICULARES: 'Fonestore', BACKIPHONE: 'BackiPhone' }
const tiendaDe = (f: Fila) => (f.canal && f.canal in TIENDAS ? f.canal : 'OTROS')
/** Lo que deja el contador «N sin stock» (`sinStock` de filas.ts): pendiente (o falta por enviar), editable, sin IMEI, sin reserva y sin marca. */
const sinStock = (f: Fila) => (f.estado === 'PENDIENTE' || (f.estado === 'ENVIADA' && !!f.faltaEnviarEn)) && f.editable && !f.imei && !f.imeiReservado && !f.marca
/** El pedido que enseña la fila: en Amazon sin asociar, «sin asociar» (`pedidoVisible`). */
const pedidoVisible = (f: Fila) => ((f.canal ?? '').startsWith('AMAZON') && !f.asociadaEn ? null : f.pedido)

test.beforeAll(async ({ browser }, info) => {
  test.setTimeout(120_000)
  const { usuario, clave: pass } = credenciales('E2E_USER', 'E2E_PASS')
  const base = info.project.use.baseURL as string
  contexto = await browser.newContext({
    baseURL: base,
    storageState: { cookies: [], origins: [{ origin: new URL(base).origin, localStorage: [{ name: 'panelCarga', value: JSON.stringify({ estado: 'cerrado' }) }] }] },
    viewport: { width: 1600, height: 900 },
  })
  page = await contexto.newPage()
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(usuario)
  await page.getByPlaceholder('Contraseña').fill(pass)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page.getByText('FSGR:')).toBeVisible()
  expect(await page.getByText(LETRERO_PRE).isVisible(), `solo corre contra PREPRODUCCIÓN (letrero «${LETRERO_PRE}»)`).toBe(true)
  token = await page.evaluate(() => (JSON.parse(localStorage.getItem('fsgr.sesion') ?? '{}') as { token?: string }).token ?? '')
  expect(token, 'hay sesión').not.toBe('')

  // La lista exacta que enseña la hoja (la misma petición y el mismo orden), para elegir las filas por la API.
  const respuesta = page.waitForResponse((r) => /\/api\/pedidos\/filas\?/.test(r.url()) && !r.url().includes('vista=') && r.request().method() === 'GET')
  await page.getByRole('navigation', { name: 'Sub-navegación' }).getByRole('link', { name: 'Pedidos', exact: true }).click()
  const r = await respuesta
  const url = new URL(r.url())
  rutaFilas = url.pathname + url.search
  const lista = ((await r.json()) as { filas: Fila[] }).filas
  filas = page.getByRole('region', { name: 'Tabla de pedidos' }).locator('tbody tr')
  // Con ~2.000 filas en el último mes la primera carga de preprod puede pasar de 5 s.
  await expect(filas.first()).toBeVisible({ timeout: 30_000 })

  // La tabla que se ve: las filas del periodo (el servidor manda además las abiertas de otras fechas, que no salen) sin las que «ya no
  // están» (1.2.0), en el orden recibido.
  const desde = url.searchParams.get('desde') ?? '', hasta = url.searchParams.get('hasta') ?? ''
  const visibles = lista.filter((f) => f.fecha.slice(0, 10) >= desde && f.fecha.slice(0, 10) <= hasta && !(f.estado === 'NO_PENDIENTE' && f.marca !== 'CANCELADO'))
  // El lector salta a la siguiente fila que puede rellenar entre las que se ven (`saltaElLector`: editable, sin IMEI y sin En espera de
  // stock, En revisión ni Cancelado, también enviadas). En preprod casi todas las pendientes sin IMEI tienen ya un móvil reservado (y
  // una reserva se soltaría al marcarlas), y entre las demás hay cientos de enviadas sin IMEI: tres filas buenas seguidas en la tabla
  // entera no las hay. Así que las pruebas 1-4 reducen la vista con el contador «N sin stock» (pendientes sin IMEI, sin reserva y sin
  // marca: todas saltables) y, si hace falta, con una tienda en el filtro de Plataforma; la vista se queda fija mientras tanto (una fila
  // que deja de cumplir el filtro sigue a la vista). Se buscan tres seguidas con el pedido a la vista, las más recientes primero.
  const reducidas = visibles.filter(sinStock)
  const tiendas = [null, ...new Set(reducidas.map(tiendaDe))]
  let corrida: Fila[] | null = null
  let tienda: string | null = null
  let vista: Fila[] = []
  for (const t of tiendas) {
    vista = t === null ? reducidas : reducidas.filter((f) => tiendaDe(f) === t)
    for (let i = vista.length - 3; i >= 0 && !corrida; i--) {
      const tres = vista.slice(i, i + 3)
      if (tres.every((f) => f.estado === 'PENDIENTE' && !!pedidoVisible(f))) corrida = tres
    }
    if (corrida) { tienda = t; break }
  }
  console.log(`periodo ${desde}..${hasta}: recibidas ${lista.length}, se ven ${visibles.length}, sin stock ${reducidas.length}`
    + ` (${[...new Set(reducidas.map(tiendaDe))].map((t) => `${TIENDAS[t] ?? t} ${reducidas.filter((f) => tiendaDe(f) === t).length}`).join(', ')}); vista: sin stock${tienda ? ` + ${TIENDAS[tienda] ?? tienda}` : ''}`)
  test.skip(!corrida, 'no hay tres filas pendientes seguidas sin IMEI, reserva ni marca y con su pedido a la vista (ni con una sola tienda): no se puede probar')
  const ordenEn = (l: Fila[], f: Fila) => l.filter((x) => pedidoVisible(x) === f.pedido).findIndex((x) => x.idFila === f.idFila)
  const elegidas = (corrida as Fila[]).map((f): Elegida => ({ id: f.idFila, pedido: f.pedido as string, orden: { reducida: ordenEn(vista, f), todo: ordenEn(visibles, f) } }))
  // La vista reducida, por la pantalla: el contador y, si hace falta, la tienda.
  await page.getByRole('group', { name: 'Contadores' }).getByRole('button', { name: / sin stock$/ }).click()
  await expect(page.getByRole('button', { name: 'Quitar filtro Sin stock' })).toBeVisible()
  if (tienda) {
    await page.getByRole('button', { name: /^Filtrar Plataforma/ }).click()
    await page.getByRole('checkbox', { name: new RegExp('^' + escapar(TIENDAS[tienda] ?? tienda) + '(\\s|\\d|$)') }).click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: `Quitar filtro Plataforma: ${TIENDAS[tienda] ?? tienda}` })).toBeVisible()
  }
  await expect(filas).toHaveCount(vista.length)
  enVistaReducida = true
  hayAmazonSinAsociar = visibles.some((f) => (f.canal ?? '') === 'AMAZON' && !f.asociadaEn)
  ;[P, M, N] = elegidas
  C = N
  tocadas = elegidas
  console.log(`filas de la prueba: ${elegidas.map((e) => e.id).join(', ')}`)
})

test.afterAll(async () => {
  test.setTimeout(120_000)
  if (!page || !token) return
  const fallos: string[] = []
  for (const e of tocadas) {
    try {
      let f = await filaPorApi(e.id)
      if (f.imei) {
        const r = await api('PUT', `/api/pedidos/filas/${e.id}/imei`, { imei: null, imeiAnterior: f.imei })
        if (r.status >= 300) fallos.push(`fila ${e.id}: no se pudo quitar el IMEI (HTTP ${r.status})`)
        f = await filaPorApi(e.id)
      }
      if (f.marca) {
        const r = await api('PUT', `/api/pedidos/filas/${e.id}/marca`, { marca: null, nota: null, marcaAnterior: f.marca })
        if (r.status >= 300) fallos.push(`fila ${e.id}: no se pudo quitar la marca (HTTP ${r.status})`)
        f = await filaPorApi(e.id)
      }
      if (f.imei || f.marca) fallos.push(`fila ${e.id}: quedó con imei=${f.imei} marca=${f.marca}`)
    } catch (err) { fallos.push(`fila ${e.id}: ${String(err)}`) }
  }
  await contexto?.close()
  if (fallos.length) throw new Error(`HAY QUE LIMPIAR A MANO: ${fallos.join(' | ')}`)
})

test('1. una cifra suelta delante del IMEI: no se guarda, la celda queda en rojo con el aviso y se abre la siguiente; una lectura nueva la sustituye', async () => {
  test.setTimeout(90_000)
  const imei = imeiSintetico()
  const malo = '5' + imei
  await abrirCelda(P)
  await page.keyboard.type(malo + '\n', { delay: 0 })
  await expect(page.getByRole('alert').filter({ hasText: `IMEI no válido: 16 cifras (${malo})` })).toBeVisible()
  // Una lectura no válida no frena al lector: se abre la celda siguiente (M).
  await expect(celdaImei(M)).toHaveAttribute('data-editando', 'true')
  await expect(celdaImei(P)).toContainText('IMEI no válido · 16 cifras')
  await page.waitForTimeout(1_000)
  expect((await filaPorApi(P.id)).imei, 'con la cifra suelta no se guarda').toBeNull()
  await cerrarCelda()
  // Al reabrir la roja, la lectura mala sigue en el campo; una lectura nueva tras una pausa (>= 300 ms) la sustituye y se guarda.
  await abrirCelda(P)
  await expect(campo()).toHaveValue(malo)
  await page.waitForTimeout(400)
  await page.keyboard.type(imei + '\n', { delay: 0 })
  await expect.poll(async () => (await filaPorApi(P.id)).imei, { timeout: 15_000 }).toBe(imei)
  imeiTest1 = imei
  await expect(celdaImei(P)).toContainText(imei)
  await cerrarCelda()
})

test('2. con la cifra de control mala no se guarda, Enter no fuerza y sale «Guardar igual» (sin pulsarlo)', async () => {
  test.setTimeout(90_000)
  // En P, que ya tiene el IMEI de la prueba 1: esta prueba no puede cambiarlo.
  const malo = conLuhnMalo(imeiSintetico())
  await abrirCelda(P)
  await expect(campo()).toHaveValue('')
  await page.keyboard.type(malo + '\n', { delay: 0 })
  await expect(avisoNoValido(malo)).toContainText('la cifra de control no cuadra')
  await expect(celdaImei(P)).toContainText(`IMEI no válido · …${malo.slice(-4)}`)
  await cerrarCelda()
  await page.waitForTimeout(800)
  expect((await filaPorApi(P.id)).imei, 'la lectura con la cifra de control mala no se guarda').toBe(imeiTest1)
  // Al reabrirla: la lectura mala en el campo y «Guardar igual»; Enter no la fuerza.
  await abrirCelda(P)
  await expect(campo()).toHaveValue(malo)
  await expect(celdaImei(P).getByRole('button', { name: 'Guardar igual' })).toBeVisible()
  await campo().press('Enter')
  await page.waitForTimeout(800)
  await expect(campo()).toHaveValue(malo)
  expect((await filaPorApi(P.id)).imei, 'Enter no fuerza el IMEI con la cifra de control mala').toBe(imeiTest1)
  await cerrarCelda()
  expect((await filaPorApi(P.id)).imei).toBe(imeiTest1)
})

test('3. «En espera de stock» con nota: se ve en la celda de envío, el lector la salta y al poner el IMEI la marca se quita sola', async () => {
  test.setTimeout(120_000)
  const nota = 'prueba E2E ' + Date.now()
  await ponerMarca(M, 'ESPERA_STOCK', nota)
  await expect(celdaEnvio(M).locator('[data-marca="ESPERA_STOCK"]')).toHaveText('En espera de stock')
  await expect(celdaEnvio(M).locator('[data-marca]')).toHaveAttribute('title', new RegExp(`En espera de stock — ${escapar(nota)}`))
  await expect(celdaImei(M).locator('[data-marca]')).toHaveCount(0)
  const f = await filaPorApi(M.id)
  expect(f.marca).toBe('ESPERA_STOCK')
  expect(f.marcaNota).toBe(nota)

  // El lector escribe en P (la fila anterior; sigue en rojo por la prueba 2, así que la lectura nueva sustituye a la mala): el salto se
  // salta M y abre N.
  const imeiP = imeiSintetico()
  await abrirCelda(P)
  await page.waitForTimeout(400)
  await page.keyboard.type(imeiP + '\n', { delay: 0 })
  await expect.poll(async () => (await filaPorApi(P.id)).imei, { timeout: 15_000 }).toBe(imeiP)
  await expect(celdaImei(N)).toHaveAttribute('data-editando', 'true')
  await expect(celdaImei(M)).not.toHaveAttribute('data-editando')
  await cerrarCelda()

  // Al poner un IMEI en M, la marca se quita sola.
  const imeiM = imeiSintetico()
  await abrirCelda(M)
  await page.keyboard.type(imeiM + '\n', { delay: 0 })
  await expect.poll(async () => (await filaPorApi(M.id)).imei, { timeout: 15_000 }).toBe(imeiM)
  expect((await filaPorApi(M.id)).marca, 'al poner el IMEI la marca se quita sola').toBeNull()
  await expect(celdaEnvio(M).locator('[data-marca]')).toHaveCount(0)
  await cerrarCelda()
})

test('4. «Cancelar móvil» (panel, con confirmación): la celda de envío lo dice, «N pendientes» baja en uno, y al quitarla vuelve', async () => {
  test.setTimeout(120_000)
  const antes = await pendientes()
  expect(antes).toBeGreaterThan(0)
  await cancelarPorElPanel(C)
  await expect(celdaEnvio(C)).toContainText('Cancelado')
  await expect.poll(pendientes).toBe(antes - 1)
  expect((await filaPorApi(C.id)).marca).toBe('CANCELADO')
  await quitarCancelacionPorElPanel(C)
  // Desde la 0.9.37 una pendiente con fecha de salida dice «Sale hoy», «Sale mié 25/11» o «Con retraso» en vez de «Pendiente».
  await expect(celdaEnvio(C)).toContainText(/Pendiente|Sale |Con retraso/)
  await expect(celdaEnvio(C)).not.toContainText('Cancelado')
  await expect.poll(pendientes).toBe(antes)
  expect((await filaPorApi(C.id)).marca).toBeNull()
  await cerrarPanel()
})

test('5. el filtro «Con marca» deja solo las filas marcadas', async () => {
  test.setTimeout(120_000)
  // Fuera la vista reducida de las pruebas 1-4: desde aquí, la tabla entera.
  await sinFiltros()
  await ponerMarca(C, 'EN_REVISION', 'prueba E2E filtro')
  await page.getByRole('button', { name: /^Filtrar IMEI/ }).click()
  const grupo = page.getByRole('group', { name: 'Con marca' })
  await grupo.getByRole('checkbox', { name: /^En revisión/ }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Quitar filtro Con marca: En revisión' })).toBeVisible()
  const n = await filas.count()
  expect(n, 'sale al menos la fila marcada').toBeGreaterThan(0)
  await expect(filas.locator('[data-marca]')).toHaveCount(n)
  await expect(filas.locator('[data-marca]:not([data-marca="EN_REVISION"])')).toHaveCount(0)
  // Con el filtro puesto el orden entre las filas del mismo pedido cambia: se busca por el pedido y la marca.
  await expect(filas.filter({ has: page.locator('td:nth-child(5)', { hasText: new RegExp('^\\s*' + escapar(C.pedido) + '\\s*$') }) }).first()).toBeVisible()
  await sinFiltros()
  expect(await filas.count(), 'sin el filtro vuelven las demás filas').toBeGreaterThan(n)
  await quitarMarca(C)
  expect((await filaPorApi(C.id)).marca).toBeNull()
})

test('6. el panel de una fila tocada enseña en el Historial los apuntes de la prueba', async () => {
  test.setTimeout(90_000)
  // M: marca puesta, IMEI puesto y marca quitada sola. P: su IMEI.
  const imeiP = (await filaPorApi(P.id)).imei as string
  const historial = (await abrirPanel(M)).getByRole('list', { name: 'Historial de la fila' })
  await expect(historial).toContainText('Marca: En espera de stock')
  await expect(historial).toContainText('Marca quitada')
  await expect(historial).toContainText('puso ' + ((await filaPorApi(M.id)).imei as string))
  await cerrarPanel()
  await expect((await abrirPanel(P)).getByRole('list', { name: 'Historial de la fila' })).toContainText(imeiP)
  await cerrarPanel()
})

test('7. Amazon: filas «sin asociar» y la píldora de los libros con su lista «para revisar»', async () => {
  test.setTimeout(90_000)
  await sinFiltros()
  await page.getByRole('button', { name: /^Filtrar Plataforma/ }).click()
  await page.getByRole('checkbox', { name: /^AMZ/ }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Quitar filtro Plataforma: AMZ' })).toBeVisible()
  const sinAsociar = filas.filter({ has: page.locator('td:nth-child(5)', { hasText: /^\s*sin asociar\s*$/ }) })
  if (hayAmazonSinAsociar) await expect(sinAsociar.first(), 'alguna fila de AMZ dice «sin asociar»').toBeVisible()
  else {
    await expect(sinAsociar).toHaveCount(0)
    test.info().annotations.push({ type: 'aviso', description: 'Ninguna fila de AMZ sin asociar en el periodo: no se ha podido ver «sin asociar»' })
  }
  await sinFiltros()

  const pildora = page.getByRole('button', { name: /^(Asociación Amazon:|Libros de Amazon:)/ })
  await expect(pildora).toBeVisible()
  const texto = (await pildora.textContent()) ?? ''
  await pildora.click()
  const lista = page.getByRole('dialog', { name: 'Asociación de Amazon' })
  await expect(lista).toBeVisible()
  await expect(lista.getByRole('heading', { name: 'Asociación de Amazon' })).toBeVisible()
  const paraRevisar = /(\d+) para revisar/.exec(texto)
  if (paraRevisar && Number(paraRevisar[1]) > 0) await expect(lista.getByRole('list', { name: /^Para revisar:/ }).first()).toBeVisible()
  else await expect(lista).toContainText(/Nada para revisar|con errores|No se pudo leer/)
  await page.keyboard.press('Escape')
  await expect(lista).toBeHidden()
})
