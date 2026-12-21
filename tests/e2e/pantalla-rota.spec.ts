import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { credenciales } from './credenciales.ts'

/**
 * «Pantalla rota» del formulario de glass (spec raíz 2026-12-21-captura-taller). ESCRIBE: con E2E_USER crea por la API Glass de
 * IMEIs sintéticos para TEC_USER; el técnico añade una fila de glass, marca «Rota al abrir» y termina; luego, por la API y como
 * supertécnico, se lee desde la G…, se cambia y se quita. afterAll borra todo lo que cuelga de cada IMEI.
 */
test.describe.configure({ mode: 'serial' })

/** Forma de la respuesta de POST /api/asignaciones/lote (se repite a mano: el e2e no importa código de la app). */
type RespuestaLote = { creadas: { idRep: string; imei: string; idTec: number; categoria: string }[]; conflictos: unknown[] }

let api: { ctx: APIRequestContext; headers: Record<string, string> } | null = null
const creados: { imei: string; idGlass: string }[] = []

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

/** Primer modelo con una Glass ACTIVA y con stock (el formulario de glass ofrece «Nueva Glass» solo con stock): la fila de glass
 *  que añade la prueba gasta una unidad del stock de preprod. Mismo cálculo de modelo que `modeloConOtro` de abrir-glass. */
async function modeloConGlass(): Promise<string> {
  const r = await api!.ctx.get('/api/componentes/agrupados', { headers: api!.headers })
  expect(r.status(), 'GET /api/componentes/agrupados').toBe(200)
  const agrupados = (await r.json()) as Record<string, { tipo: string; activo: boolean; stock: number }[]>
  const modelo = (agrupados.g ?? [])
    .filter((c) => c.activo && c.stock > 0)
    .map((c) => modeloDeSku(c.tipo, 'g'))
    .find((m): m is string => m !== null)
  if (!modelo) throw new Error('Ningún modelo tiene una Glass activa con stock')
  return modelo
}

async function entrar(page: Page, usuario: string, clave: string) {
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(usuario)
  await page.getByPlaceholder('Contraseña').fill(clave)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page.getByText('FSGR:')).toBeVisible()
}

/** Una Glass (sin Reparación) de un IMEI sintético para el técnico con la sesión abierta en `page`. */
async function crearGlass(page: Page): Promise<{ imei: string; idGlass: string; idTec: number }> {
  expect(api, 'sesión de API del supertécnico (beforeAll)').not.toBeNull()
  const idTec = await page.evaluate(() => (JSON.parse(localStorage.getItem('fsgr.sesion') ?? '{}') as { idTec?: number }).idTec)
  expect(typeof idTec, 'idTec del técnico en la sesión').toBe('number')
  const imei = imeiSintetico()
  const modelo = await modeloConGlass()
  const r = await api!.ctx.post('/api/asignaciones/lote', {
    headers: { ...api!.headers, 'Idempotency-Key': `e2e-pantalla-rota-${imei}` },
    data: {
      telefonos: [{ imei, modelo, idCli: null, clienteExplicito: false }],
      asignaciones: [{ imei, categoria: 'G', idTec, comentario: 'e2e pantalla rota', esChasis: false }],
    },
  })
  expect(r.status(), 'POST /api/asignaciones/lote').toBe(200)
  const gla = ((await r.json()) as RespuestaLote).creadas.find((c) => c.categoria === 'G')
  if (!gla) throw new Error(`El lote no creó la Glass del IMEI de prueba ${imei}`)
  creados.push({ imei, idGlass: gla.idRep })
  test.info().annotations.push({ type: 'e2e-creado', description: `${gla.idRep} / IMEI ${imei} / modelo ${modelo}` })
  return { imei, idGlass: gla.idRep, idTec: idTec as number }
}

const leerMarca = async (idRep: string) => {
  const r = await api!.ctx.get(`/api/reparaciones/${idRep}/pantalla-rota`, { headers: api!.headers })
  expect(r.status(), `GET /api/reparaciones/${idRep}/pantalla-rota`).toBe(200)
  return (await r.json()) as { pantallaRota: string | null; editable: boolean; idTecCargado: number | null }
}

const cambiarMarca = async (idRep: string, pantallaRota: 'GLASS' | 'ABRIR' | null) => {
  const r = await api!.ctx.patch(`/api/reparaciones/${idRep}/pantalla-rota`, { headers: api!.headers, data: { pantallaRota } })
  expect(r.status(), `PATCH /api/reparaciones/${idRep}/pantalla-rota ${pantallaRota}`).toBe(204)
}

/** Abre el formulario de su glass desde la pestaña Glass («Añadir glass»; el título del diálogo es el de siempre). */
async function abrirFormularioGlass(page: Page, imei: string) {
  await page.goto('/reparaciones/pendientes/glass')
  await page.getByRole('row').filter({ hasText: imei }).getByRole('button', { name: 'Añadir glass' }).click()
  const formulario = page.getByRole('dialog', { name: /^Nueva reparación — IMEI / })
  await expect(formulario.getByTestId('pantalla-rota')).toBeVisible()
  return formulario
}

test('marcar «Rota al abrir» al terminar; desde la edición se cambia y se quita', async ({ page }) => {
  credenciales('E2E_USER', 'E2E_PASS')
  const { usuario, clave } = credenciales('TEC_USER', 'TEC_PASS')
  await entrar(page, usuario, clave)
  const { imei, idGlass, idTec } = await crearGlass(page)

  const formulario = await abrirFormularioGlass(page, imei)
  // Sin trabajo la zona de guardar no sale: se añade la fila de glass («Nueva Glass», como en el formulario de glass).
  await formulario.getByTestId('fila-g').getByRole('button', { name: 'Nueva Glass' }).click()
  await formulario.getByRole('button', { name: 'Rota al abrir' }).click()
  await expect(formulario.getByRole('button', { name: 'Rota al abrir' })).toHaveAttribute('aria-pressed', 'true')
  const terminar = formulario.getByTestId('zona-guardar').getByRole('button')
  await terminar.click()
  await terminar.click()
  await expect(formulario).toBeHidden()

  // La AG queda cerrada y la fila de glass crea una G…, que se busca por el IMEI.
  const hist = await api!.ctx.get(`/api/reparaciones/imei/${imei}`, { headers: api!.headers })
  expect(hist.status(), 'GET /api/reparaciones/imei').toBe(200)
  const g = ((await hist.json()) as { idRep: string }[]).find((r) => r.idRep.startsWith('G'))
  expect(g, `Terminar con una fila de glass debe crear la G… de ${idGlass}`).toBeTruthy()
  expect(await leerMarca(g!.idRep)).toEqual({ pantallaRota: 'ABRIR', editable: true, idTecCargado: null }) // sin entrega

  await cambiarMarca(g!.idRep, 'GLASS')
  expect(await leerMarca(g!.idRep)).toEqual({ pantallaRota: 'GLASS', editable: true, idTecCargado: idTec })
  await cambiarMarca(g!.idRep, null)
  expect(await leerMarca(g!.idRep)).toEqual({ pantallaRota: null, editable: true, idTecCargado: null })
})

test('móvil a 390 px: «Pantalla rota» sin desplazamiento lateral', async ({ browser }, testInfo) => {
  credenciales('E2E_USER', 'E2E_PASS')
  const { usuario, clave } = credenciales('TEC_USER', 'TEC_PASS')
  const ctx = await browser.newContext({ baseURL: testInfo.project.use.baseURL, viewport: { width: 390, height: 844 } })
  const page = await ctx.newPage()
  try {
    await entrar(page, usuario, clave)
    const { imei } = await crearGlass(page)
    const formulario = await abrirFormularioGlass(page, imei)
    await formulario.getByRole('button', { name: 'Rota en glass' }).click()
    // Como texto: el tsconfig de las E2E no trae los tipos del DOM.
    expect(await page.evaluate<number>('document.documentElement.scrollWidth'), 'sin desplazamiento lateral').toBeLessThanOrEqual(390)
    await page.screenshot({ path: testInfo.outputPath('pantalla-rota-390.png'), fullPage: true })
    await formulario.getByRole('button', { name: 'Cerrar formulario' }).click()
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
      const ruta = `/api/reparaciones/asignaciones/${restante.idGlass}`
      const abierta = await sesion.ctx.get(ruta, { headers: sesion.headers })
      if (abierta.status() !== 404) {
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
