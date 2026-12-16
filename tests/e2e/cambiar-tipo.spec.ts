import { expect, test, type Locator, type Page } from '@playwright/test'
import { credenciales } from './credenciales.ts'

// cambiar-tipo.spec.ts (1.7.0): Asignaciones cambia el tipo de una asignación (reparación → glass → reparación) y «por cerrar» lo
// bloquea. Solo contra PREPRODUCCIÓN (se niega sin el letrero) y con el móvil SINTÉTICO del guion de preprod (por defecto
// 350000000009921; otro con E2E_IMEI_TALLER): nunca uno real. La asignación es del propio supertécnico (E2E_USER); al acabar se borra
// todo lo del taller de ese IMEI.
const LETRERO_PRE = 'PREPRODUCCIÓN · datos de prueba'
const IMEI = process.env.E2E_IMEI_TALLER ?? '350000000009921'
const SIN_NADA = 'Este móvil no tiene nada del taller'

type Respuesta = { estado: number; cuerpo: unknown }

const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

async function entrar(page: Page, usuario: string, clave: string) {
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(usuario)
  await page.getByPlaceholder('Contraseña').fill(clave)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page.getByText('FSGR:')).toBeVisible()
  expect(await page.getByText(LETRERO_PRE).isVisible(), `solo corre contra PREPRODUCCIÓN (letrero «${LETRERO_PRE}»)`).toBe(true)
}

/** Una petición a la API con el token de la sesión de la página (patrón de sku-taller.spec.ts). */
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

/** Lo del taller de ese IMEI fuera: las reparaciones (las R… antes que las asignaciones), el teléfono del lote y, por si quedó algo
 *  a mano, «Volver a lo de NSYS» (como sku-taller-reparacion.spec.ts). */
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
  expect.soft([204, 400], detalle).toContain(v.estado)
  if (v.estado === 400) expect.soft(JSON.stringify(v.cuerpo), `${detalle} (se esperaba «${SIN_NADA}»)`).toContain(SIN_NADA)
}

const MOTIVO = 'E2E 1.7.0: cambiar el tipo'

/** El ID nuevo del aviso «<viejo> pasada a …: ahora es <nuevo>», leído mientras el aviso sigue a la vista (se cierra solo). */
async function idDelAviso(aviso: Locator, patron: RegExp): Promise<string> {
  let id = ''
  await expect.poll(async () => {
    const texto = await aviso.textContent({ timeout: 1_000 }).catch(() => null)
    id = texto?.match(patron)?.[1] ?? ''
    return id
  }, { message: 'el ID nuevo en el aviso del cambio de tipo' }).not.toBe('')
  return id
}

test.describe('1.7.0: cambiar el tipo de una asignación (reparación ↔ glass)', () => {
  test.describe.configure({ mode: 'serial' })
  let pagina: Page
  let enPreprod = false
  let idAsig: string

  test.beforeAll(async ({ browser }, testInfo) => {
    const { usuario, clave } = credenciales('E2E_USER', 'E2E_PASS')
    pagina = await browser.newPage({ baseURL: testInfo.project.use.baseURL })
    await entrar(pagina, usuario, clave)
    enPreprod = true
    expect((await pedir(pagina, 'GET', `/api/stock-telefonos/${IMEI}`)).estado,
      `falta el móvil sintético ${IMEI} en el espejo de preprod (lo mete el guion)`).toBe(200)
    await limpiar(pagina)
    const idTec = await pagina.evaluate(() => (JSON.parse(localStorage.getItem('fsgr.sesion') ?? '{}') as { idTec?: number }).idTec)
    const lote = await pedir(pagina, 'POST', '/api/asignaciones/lote', {
      telefonos: [{ imei: IMEI, modelo: '13', idCli: null, clienteExplicito: false }],
      asignaciones: [{ imei: IMEI, categoria: 'R', idTec, comentario: MOTIVO, esChasis: true }],
    }, { 'Idempotency-Key': `e2e-cambiar-tipo-${Date.now()}` })
    expect(lote.estado, 'POST /api/asignaciones/lote').toBe(200)
    idAsig = (lote.cuerpo as { creadas: { idRep: string }[] }).creadas[0].idRep
  })

  test.afterAll(async () => {
    try {
      if (pagina && enPreprod) await limpiar(pagina)
    } finally {
      await pagina?.close()
    }
  })

  test('reparación con chasis → glass → reparación: conserva comentario y vuelve con «Chasis»', async () => {
    await pagina.goto('/reparaciones/asignaciones')
    const fila = pagina.getByRole('row').filter({ hasText: idAsig })
    await expect(fila.getByText('Chasis')).toBeVisible()
    await fila.getByRole('combobox', { name: `Tipo de ${idAsig}` }).click()
    await pagina.getByRole('listbox').getByRole('button', { name: 'Glass' }).click()
    // getByRole('status') también encuentra el ConnectionBanner (siempre montado): el aviso, filtrado por su texto.
    const avisoGlass = pagina.getByRole('status').filter({ hasText: `${idAsig} pasada a glass` })
    await expect(avisoGlass).toContainText(new RegExp(`${escapar(idAsig)} pasada a glass: ahora es AG\\d{8}_\\d+`))
    const idGlass = await idDelAviso(avisoGlass, /ahora es (AG\d{8}_\d+)/)

    // En la API de glass, con el comentario de siempre.
    const glass = await pedir(pagina, 'GET', '/api/glass/asignaciones')
    const enGlass = (glass.cuerpo as { idRep: string; comentarioAsignacion: string | null }[]).find((g) => g.idRep === idGlass)
    expect(enGlass?.comentarioAsignacion).toBe(MOTIVO)

    const filaGlass = pagina.getByRole('row').filter({ hasText: idGlass })
    await expect(filaGlass.getByText('Chasis')).toHaveCount(0)
    await filaGlass.getByRole('combobox', { name: `Tipo de ${idGlass}` }).click()
    await pagina.getByRole('listbox').getByRole('button', { name: 'Reparación' }).click()
    const avisoReparacion = pagina.getByRole('status').filter({ hasText: `${idGlass} pasada a reparación` })
    await expect(avisoReparacion).toContainText(new RegExp(`${escapar(idGlass)} pasada a reparación: ahora es A\\d{8}_\\d+`))
    idAsig = await idDelAviso(avisoReparacion, /ahora es (A\d{8}_\d+)/)
    await expect(pagina.getByRole('row').filter({ hasText: idAsig }).getByText('Chasis')).toBeVisible()
  })

  test('«por cerrar» bloquea: la opción sale apagada con el motivo y la API da 409', async () => {
    const pc = await pedir(pagina, 'PATCH', `/api/reparaciones/asignaciones/${idAsig}/por-cerrar`, { porCerrar: true })
    expect([200, 204], 'marcar por cerrar').toContain(pc.estado)
    await pagina.goto('/reparaciones/asignaciones')
    await pagina.getByRole('combobox', { name: `Tipo de ${idAsig}` }).click()
    await expect(pagina.getByRole('listbox').getByRole('button', { name: 'Glass' })).toBeDisabled()
    await expect(pagina.getByText('Está «por cerrar»: el técnico ya lo dio por terminado.')).toBeVisible()
    await pagina.keyboard.press('Escape')
    const fila = ((await pedir(pagina, 'GET', '/api/reparaciones/asignaciones')).cuerpo as { idRep: string; updatedAt: string }[])
      .find((f) => f.idRep === idAsig)
    expect(fila, 'fila de la asignación').toBeDefined()
    const r = await pedir(pagina, 'PATCH', `/api/reparaciones/asignaciones/${idAsig}/tipo`, { tipo: 'GLASS', updatedAt: fila!.updatedAt })
    expect(r.estado).toBe(409)
  })
})
