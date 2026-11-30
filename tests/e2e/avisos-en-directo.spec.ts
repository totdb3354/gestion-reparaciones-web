import { expect, test, type Page } from '@playwright/test'
import { credenciales } from './credenciales.ts'

// avisos-en-directo.spec.ts (0.9.50): lo que cambia otra sesión aparece en Asignaciones sin F5, y con el menú contextual abierto la
// tabla espera a que se cierre (D4). Solo contra PREPRODUCCIÓN (se niega sin el letrero) y con el móvil SINTÉTICO del guion de
// preprod (por defecto 350000000009921; otro con E2E_IMEI_TALLER): nunca uno real. Dos sesiones de E2E_USER en contextos
// distintos: A escribe por la API, B mira la tabla. Al acabar borra todo lo del taller de ese IMEI.
const LETRERO_PRE = 'PREPRODUCCIÓN · datos de prueba'
const IMEI = process.env.E2E_IMEI_TALLER ?? '350000000009921'
const SIN_NADA = 'Este móvil no tiene nada del taller'
/** El objetivo de la spec: el cambio de otro, en menos de 3 s. */
const LIMITE_MS = 3_000

type Respuesta = { estado: number; cuerpo: unknown }
type Fila = { idRep: string; idTec: number; updatedAt: string; comentarioAsignacion: string | null }

const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

async function entrar(page: Page, usuario: string, clave: string) {
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(usuario)
  await page.getByPlaceholder('Contraseña').fill(clave)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page.getByText('FSGR:')).toBeVisible()
  expect(await page.getByText(LETRERO_PRE).isVisible(), `solo corre contra PREPRODUCCIÓN (letrero «${LETRERO_PRE}»)`).toBe(true)
}

async function pedir(page: Page, metodo: string, ruta: string, cuerpo?: unknown, cabeceras: Record<string, string> = {}): Promise<Respuesta> {
  return page.evaluate(async ({ metodo, ruta, cuerpo, cabeceras }) => {
    const sesion = JSON.parse(localStorage.getItem('fsgr.sesion') ?? '{}') as { token?: string }
    const res = await fetch(ruta, {
      method: metodo,
      headers: { Authorization: `Bearer ${sesion.token}`, 'Content-Type': 'application/json', ...cabeceras },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    })
    const texto = await res.text()
    return { estado: res.status, cuerpo: texto ? (JSON.parse(texto) as unknown) : null }
  }, { metodo, ruta, cuerpo, cabeceras })
}

async function limpiar(page: Page) {
  const r = await pedir(page, 'GET', `/api/reparaciones/imei/${IMEI}`)
  expect(r.estado, `GET /api/reparaciones/imei/${IMEI}`).toBe(200)
  const ids = (r.cuerpo as { idRep: string }[]).map((x) => x.idRep)
  for (const idRep of [...ids.filter((id) => id.startsWith('R')), ...ids.filter((id) => !id.startsWith('R'))]) {
    const b = await pedir(page, 'DELETE', `/api/reparaciones/${idRep}`, { motivo: 'E2E: limpieza' })
    expect.soft(b.estado, `limpieza DELETE /api/reparaciones/${idRep}`).toBe(204)
  }
  const t = await pedir(page, 'DELETE', `/api/telefonos/${IMEI}`)
  expect.soft([204, 404], `limpieza DELETE /api/telefonos/${IMEI}`).toContain(t.estado)
  const v = await pedir(page, 'DELETE', `/api/stock-telefonos/${IMEI}/taller`, { motivo: 'E2E: limpieza' })
  const detalle = `limpieza del móvil de prueba: ${v.estado} ${JSON.stringify(v.cuerpo)}`
  // 404 = el espejo de NSYS no conoce el IMEI sintético: esta spec no lo necesita y no hay nada de NSYS que deshacer.
  expect.soft([204, 400, 404], detalle).toContain(v.estado)
  if (v.estado === 400) expect.soft(JSON.stringify(v.cuerpo), `${detalle} (se esperaba «${SIN_NADA}»)`).toContain(SIN_NADA)
}

test.describe('0.9.50: avisos en directo en Asignaciones', () => {
  test.describe.configure({ mode: 'serial' })
  let escribe: Page
  let mira: Page
  let enPreprod = false
  let idAsig: string

  /** Cambia el comentario de la asignación de prueba desde la sesión A (el mismo PATCH que la celda Comentario). */
  async function comentar(texto: string) {
    const r = await pedir(escribe, 'GET', '/api/reparaciones/asignaciones')
    const fila = (r.cuerpo as Fila[]).find((x) => x.idRep === idAsig)
    expect(fila, `la asignación ${idAsig}`).toBeTruthy()
    const p = await pedir(escribe, 'PATCH', `/api/reparaciones/asignaciones/${idAsig}`,
      { idTec: fila!.idTec, comentarioAsignacion: texto, updatedAt: fila!.updatedAt })
    expect(p.estado, `PATCH comentario «${texto}»`).toBeLessThan(300)
  }

  const celdaComentario = () =>
    mira.locator('tr', { has: mira.locator('td[data-columna="id"]', { hasText: new RegExp(`^\\s*${escapar(idAsig)}\\s*$`) }) })
      .locator('td[data-columna="comentario"]')

  test.beforeAll(async ({ browser }, testInfo) => {
    const { usuario, clave } = credenciales('E2E_USER', 'E2E_PASS')
    const baseURL = testInfo.project.use.baseURL
    const estado = testInfo.project.use.storageState
    escribe = await (await browser.newContext({ baseURL, storageState: estado })).newPage()
    await entrar(escribe, usuario, clave)
    enPreprod = true
    await limpiar(escribe)
    const idTec = await escribe.evaluate(() => (JSON.parse(localStorage.getItem('fsgr.sesion') ?? '{}') as { idTec?: number }).idTec)
    const lote = await pedir(escribe, 'POST', '/api/asignaciones/lote', {
      telefonos: [{ imei: IMEI, modelo: '13', idCli: null, clienteExplicito: false }],
      asignaciones: [{ imei: IMEI, categoria: 'R', idTec, comentario: 'E2E-0', esChasis: false }],
    }, { 'Idempotency-Key': `e2e-avisos-directo-${Date.now()}` })
    expect(lote.estado, 'POST /api/asignaciones/lote').toBe(200)
    idAsig = (lote.cuerpo as { creadas: { idRep: string }[] }).creadas[0].idRep

    // B en otro contexto (otra «pestaña» con su propia sesión), mirando Asignaciones filtrada por el IMEI de prueba.
    mira = await (await browser.newContext({ baseURL, storageState: estado })).newPage()
    await entrar(mira, usuario, clave)
    const canal = mira.waitForRequest((r) => r.url().endsWith('/api/eventos'))
    await mira.goto('/reparaciones/asignaciones')
    await expect(mira.getByText(/^Actualizado [0-9][0-9]:[0-9][0-9]$/)).toBeVisible({ timeout: 30_000 })
    await mira.getByPlaceholder('Filtrar por IMEI').fill(IMEI)
    await expect(celdaComentario()).toHaveText('E2E-0')
    await canal
  })

  test.afterAll(async () => {
    try {
      if (escribe && enPreprod) await limpiar(escribe)
    } finally {
      await mira?.context().close()
      await escribe?.context().close()
    }
  })

  test(`el cambio de otra sesión aparece en menos de ${LIMITE_MS / 1000} s sin recargar`, async () => {
    // Que el canal ya esté abierto y escuchando antes de escribir (la conexión tarda un instante tras cargar la vista).
    await mira.waitForTimeout(2_000)
    const t0 = Date.now()
    await comentar('E2E-1')
    await expect(celdaComentario()).toHaveText('E2E-1', { timeout: LIMITE_MS })
    console.log(`cambio visto en ${Date.now() - t0} ms`)
  })

  test('con el menú contextual abierto la tabla espera; al cerrarlo se pone al día (D4)', async () => {
    await mira.locator('td[data-columna="id"]', { hasText: new RegExp(`^\\s*${escapar(idAsig)}\\s*$`) }).click({ button: 'right' })
    await expect(mira.getByRole('menuitem').first()).toBeVisible()
    await comentar('E2E-2')
    await mira.waitForTimeout(LIMITE_MS)
    await expect(celdaComentario(), 'con el menú abierto no se recarga').toHaveText('E2E-1')
    const t0 = Date.now()
    await mira.keyboard.press('Escape')
    await expect(mira.getByRole('menuitem')).toHaveCount(0)
    await expect(celdaComentario()).toHaveText('E2E-2', { timeout: LIMITE_MS })
    console.log(`al cerrar el menú, al día en ${Date.now() - t0} ms`)
  })
})
