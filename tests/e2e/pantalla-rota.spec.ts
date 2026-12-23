import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { credenciales } from './credenciales.ts'

/**
 * «Pantalla rota» como etiqueta del IMEI (spec raíz 2026-12-23-pantalla-rota-etiqueta). ESCRIBE: con E2E_USER (logística) crea por
 * la API una AG y una A de un IMEI sintético para TEC_USER. El técnico marca «Pantalla rota en glass» desde el menú de su fila de
 * Pendientes › Glass y la etiqueta sale en la AG y en la A; logística la cambia y la quita por la API (PUT /pantalla-rota); al
 * guardar una reparación del IMEI con una pieza `lcd…` la marca se cierra sola. afterAll quita la marca y borra todo lo que cuelga
 * de cada IMEI (la fila de Pantalla_rota queda como QUITADA/CERRADA: es el rastro, no se borra).
 */
test.describe.configure({ mode: 'serial' })

/** Forma de la respuesta de POST /api/asignaciones/lote (se repite a mano: el e2e no importa código de la app). */
type RespuestaLote = { creadas: { idRep: string; imei: string; idTec: number; categoria: string }[]; conflictos: unknown[] }

let api: { ctx: APIRequestContext; headers: Record<string, string> } | null = null
/** Lo que limpia afterAll: cada IMEI una vez, con su Glass si la hay (null: solo reparaciones y teléfono). */
const creados: { imei: string; abiertas: string[] }[] = []

function apuntarLimpieza(imei: string, ...abiertas: string[]) {
  const ya = creados.find((c) => c.imei === imei)
  if (!ya) creados.push({ imei, abiertas })
  else ya.abiertas.push(...abiertas)
}

const imeiSintetico = () => `000000${String(Date.now()).slice(-9)}`

/** Códigos de modelo del catálogo, como los guarda el servidor (se repiten a mano). */
const MODELOS = [
  '6s', '6splus', '7', '7plus', '8', '8plus', 'se2020', 'x', 'xr', 'xs', 'xsmax', '11', '11pro', '11promax',
  '12', '12mini', '12pro', '12promax', '13', '13mini', '13pro', '13promax', '14', '14plus', '14pro', '14promax',
  '15', '15plus', '15pro', '15promax', '16', '16e', '16plus', '16pro', '16promax', '17', 'air', '17pro', '17promax',
]

function modeloDeSku(sku: string, prefijo: string): string | null {
  let resto = sku.toLowerCase().slice(prefijo.length)
  if (resto.startsWith('i')) resto = resto.slice(1)
  let mejor: string | null = null
  for (const m of MODELOS) if (resto.startsWith(m) && (mejor === null || m.length > mejor.length)) mejor = m
  return mejor
}

test.beforeAll(async ({ playwright }, testInfo) => {
  const usuario = process.env.E2E_USER
  const clave = process.env.E2E_PASS
  if (!usuario || !clave || !process.env.TEC_USER || !process.env.TEC_PASS) return // los tests se saltan con credenciales()
  const ctx = await playwright.request.newContext({ baseURL: testInfo.project.use.baseURL })
  const login = await ctx.post('/api/auth/login', { data: { usuario, password: clave } })
  expect(login.status(), 'POST /api/auth/login (supertécnico, por API)').toBe(200)
  const { token } = (await login.json()) as { token: string }
  api = { ctx, headers: { Authorization: `Bearer ${token}` } }
})

/** Primer modelo con una Glass ACTIVA (el lote de una AG pide modelo). Mismo cálculo de modelo que `modeloConOtro` de abrir-glass. */
async function glassConStock(): Promise<{ modelo: string }> {
  const r = await api!.ctx.get('/api/componentes/agrupados', { headers: api!.headers })
  expect(r.status(), 'GET /api/componentes/agrupados').toBe(200)
  const agrupados = (await r.json()) as Record<string, { idCom: number; tipo: string; activo: boolean; stock: number }[]>
  for (const c of agrupados.g ?? []) {
    const modelo = c.activo && c.stock > 0 ? modeloDeSku(c.tipo, 'g') : null
    if (modelo !== null) return { modelo }
  }
  throw new Error('Ningún modelo tiene una Glass activa con stock')
}

/** Una pantalla (`Componente.TIPO` que empieza por `lcd`, como `Tareas.dePieza`) activa, con el prefijo del grupo en que sale. */
async function pantallaLcd(): Promise<{ idCom: number; prefijo: string }> {
  const r = await api!.ctx.get('/api/componentes/agrupados', { headers: api!.headers })
  expect(r.status(), 'GET /api/componentes/agrupados').toBe(200)
  const agrupados = (await r.json()) as Record<string, { idCom: number; tipo: string; activo: boolean }[]>
  for (const [prefijo, piezas] of Object.entries(agrupados)) {
    const lcd = piezas.find((c) => c.activo && c.tipo.toLowerCase().startsWith('lcd'))
    if (lcd) return { idCom: lcd.idCom, prefijo }
  }
  throw new Error('Ningún componente activo cuyo tipo empiece por «lcd»')
}

/** idTec del técnico con la sesión abierta en `page`. */
async function idTecDeLaSesion(page: Page): Promise<number> {
  const idTec = await page.evaluate(() => (JSON.parse(localStorage.getItem('fsgr.sesion') ?? '{}') as { idTec?: number }).idTec)
  expect(typeof idTec, 'idTec del técnico en la sesión').toBe('number')
  return idTec as number
}

/** Lote de una AG y una A del mismo IMEI para `idTec` (y el teléfono, con su modelo), como logística. Apunta ambas para la limpieza. */
async function loteGlassYNormal(imei: string, modelo: string, idTec: number): Promise<{ idGlass: string; idNormal: string }> {
  const asignacion = (categoria: 'G' | 'R') => ({ imei, categoria, idTec, comentario: 'e2e pantalla rota', esChasis: false })
  const r = await api!.ctx.post('/api/asignaciones/lote', {
    headers: { ...api!.headers, 'Idempotency-Key': `e2e-pantalla-rota-${imei}-${Date.now()}` },
    data: { telefonos: [{ imei, modelo, idCli: null, clienteExplicito: false }], asignaciones: [asignacion('G'), asignacion('R')] },
  })
  expect(r.status(), 'POST /api/asignaciones/lote').toBe(200)
  const creadas = ((await r.json()) as RespuestaLote).creadas
  const gla = creadas.find((c) => c.categoria === 'G')
  const nor = creadas.find((c) => c.categoria === 'R')
  if (!gla || !nor) throw new Error(`El lote no creó la AG y la A del IMEI de prueba ${imei}`)
  apuntarLimpieza(imei, gla.idRep, nor.idRep)
  test.info().annotations.push({ type: 'e2e-creado', description: `${gla.idRep} + ${nor.idRep} / IMEI ${imei} / modelo ${modelo}` })
  return { idGlass: gla.idRep, idNormal: nor.idRep }
}

async function entrar(page: Page, usuario: string, clave: string) {
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(usuario)
  await page.getByPlaceholder('Contraseña').fill(clave)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page.getByText('FSGR:')).toBeVisible()
}

/** AG y A de un IMEI sintético para el técnico con la sesión abierta en `page`. */
async function crearTrabajos(page: Page): Promise<{ imei: string; idGlass: string; idNormal: string }> {
  expect(api, 'sesión de API de logística (beforeAll)').not.toBeNull()
  const idTec = await idTecDeLaSesion(page)
  const imei = imeiSintetico()
  const { modelo } = await glassConStock()
  return { imei, ...(await loteGlassYNormal(imei, modelo, idTec)) }
}

/** Logística pone, cambia o quita la marca por la API (204). */
const ponerMarca = async (idRep: string, tipo: 'GLASS' | 'ABRIR' | null) => {
  const r = await api!.ctx.put(`/api/reparaciones/asignaciones/${idRep}/pantalla-rota`, { headers: api!.headers, data: { tipo } })
  expect(r.status(), `PUT /api/reparaciones/asignaciones/${idRep}/pantalla-rota ${tipo}`).toBe(204)
}

/** Fila (escritorio) o tarjeta (móvil) del IMEI en la lista que haya abierta. */
const filaDe = (page: Page, imei: string) => page.locator('tr, article').filter({ hasText: imei })

test('el técnico marca «Pantalla rota en glass»; sale en la AG y en la A; logística la cambia y la quita; una pantalla `lcd` la cierra', async ({ page }) => {
  test.setTimeout(120_000)
  credenciales('E2E_USER', 'E2E_PASS')
  const { usuario, clave } = credenciales('TEC_USER', 'TEC_PASS')
  await entrar(page, usuario, clave)
  const { imei, idNormal } = await crearTrabajos(page)

  // 1) El técnico, desde su AG (Pendientes › Glass, clic derecho), marca «en glass».
  await page.goto('/reparaciones/pendientes/glass')
  await filaDe(page, imei).getByText(imei).click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Pantalla rota en glass' }).click()
  await expect(filaDe(page, imei)).toContainText('Pantalla rota · en glass')
  // …y la etiqueta sale también en la A del mismo IMEI (Pendientes › Reparaciones).
  await page.goto('/reparaciones/pendientes')
  await expect(filaDe(page, imei)).toContainText('Pantalla rota · en glass')

  // 2) Logística, por la API, en la A: la etiqueta cambia; sin marca desaparece.
  await ponerMarca(idNormal, 'ABRIR')
  await page.reload()
  await expect(filaDe(page, imei)).toContainText('Pantalla rota · al abrir')
  await ponerMarca(idNormal, null)
  await page.reload()
  await expect(filaDe(page, imei)).toBeVisible()
  await expect(filaDe(page, imei)).not.toContainText('Pantalla rota')

  // 3) Se vuelve a marcar y se guarda una reparación del IMEI con una pieza `lcd…`: la marca se cierra sola.
  await ponerMarca(idNormal, 'GLASS')
  await page.reload()
  await expect(filaDe(page, imei)).toContainText('Pantalla rota · en glass')
  const { idCom, prefijo } = await pantallaLcd()
  const idTec = await idTecDeLaSesion(page)
  // Reutilizada y cantidad 0: no toca el stock. Sin asignación (como una edición): `completa` no cierra la A; la limpia afterAll.
  const completa = await api!.ctx.post('/api/reparaciones/completa', {
    headers: { ...api!.headers, 'Idempotency-Key': `e2e-pantalla-rota-lcd-${imei}` },
    data: {
      filas: [{ idCom, cantidad: 0, reutilizado: true, observacion: null, prefijo, esSolicitud: false, descripcionSolicitud: null, estadoSolicitud: null, enCamino: false }],
      imei, idTec, idRepAnterior: null, idAsignacion: null, categoria: 'R',
    },
  })
  expect(completa.status(), 'POST /api/reparaciones/completa (pieza lcd)').toBe(201)
  await page.reload()
  await expect(filaDe(page, imei)).toBeVisible()
  await expect(filaDe(page, imei)).not.toContainText('Pantalla rota')
})

test('móvil a 390 px: la etiqueta en la tarjeta y la opción en la hoja «⋯», sin desplazamiento lateral', async ({ browser }, testInfo) => {
  credenciales('E2E_USER', 'E2E_PASS')
  const { usuario, clave } = credenciales('TEC_USER', 'TEC_PASS')
  const ctx = await browser.newContext({ baseURL: testInfo.project.use.baseURL, viewport: { width: 390, height: 844 } })
  const page = await ctx.newPage()
  try {
    await entrar(page, usuario, clave)
    const { imei } = await crearTrabajos(page)
    await page.goto('/reparaciones/pendientes/glass')
    const tarjeta = page.locator('article').filter({ hasText: imei })
    await tarjeta.getByRole('button', { name: 'Más acciones' }).click()
    await page.getByText('Pantalla rota en glass', { exact: true }).click()
    await expect(tarjeta).toContainText('Pantalla rota · en glass')
    // Como texto: el tsconfig de las E2E no trae los tipos del DOM.
    expect(await page.evaluate<number>('document.documentElement.scrollWidth'), 'sin desplazamiento lateral').toBeLessThanOrEqual(390)
    await page.screenshot({ path: testInfo.outputPath('pantalla-rota-390.png'), fullPage: true })
  } finally {
    await ctx.close()
  }
})

test.afterAll(async () => {
  const sesion = api
  const restantes = creados.splice(0)
  api = null
  if (!sesion) return
  try {
    const motivo = { motivo: 'Limpieza del smoke e2e' }
    for (const restante of restantes) {
      // Quita la marca abierta (si la hay) antes de borrar: queda como QUITADA, rastro que no se borra.
      for (const idRep of restante.abiertas.filter((id) => id.startsWith('A'))) {
        const quitar = await sesion.ctx.put(`/api/reparaciones/asignaciones/${idRep}/pantalla-rota`, { headers: sesion.headers, data: { tipo: null } })
        if (quitar.status() === 204) break // una sola quita vale: la marca es del IMEI
      }
      for (const idRep of restante.abiertas) {
        const ruta = `/api/reparaciones/asignaciones/${idRep}`
        const abierta = await sesion.ctx.get(ruta, { headers: sesion.headers })
        if (abierta.status() === 404) continue
        expect.soft(abierta.status(), `limpieza GET ${ruta}`).toBe(200)
        if (abierta.ok()) {
          const r = await sesion.ctx.delete(ruta, { headers: sesion.headers, data: motivo })
          expect.soft(r.status(), `limpieza DELETE ${ruta}`).toBe(204)
        }
      }
      const rutaImei = `/api/reparaciones/imei/${restante.imei}`
      const delImei = await sesion.ctx.get(rutaImei, { headers: sesion.headers })
      expect.soft(delImei.status(), `limpieza GET ${rutaImei}`).toBe(200)
      if (delImei.ok()) {
        for (const { idRep } of (await delImei.json()) as { idRep: string }[]) {
          const rutaRep = `/api/reparaciones/${idRep}`
          const r = await sesion.ctx.delete(rutaRep, { headers: sesion.headers, data: motivo })
          expect.soft(r.status(), `limpieza DELETE ${rutaRep}`).toBe(204)
        }
        const despues = await sesion.ctx.get(rutaImei, { headers: sesion.headers })
        expect.soft(despues.ok() ? await despues.json() : null, `limpieza: sin reparaciones del IMEI ${restante.imei}`).toEqual([])
      }
      const rutaTelefono = `/api/telefonos/${restante.imei}`
      const borrado = await sesion.ctx.delete(rutaTelefono, { headers: sesion.headers })
      expect.soft(borrado.status(), `limpieza DELETE ${rutaTelefono}`).toBe(204)
    }
  } finally {
    await sesion.ctx.dispose()
  }
})
