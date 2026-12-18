import { expect, test } from '@playwright/test'
import { esperarCarga, prepararApiFalsa } from './apiFalsa'
import { PENDIENTES } from './pendientesFalsos'

// Pendientes en el móvil (spec 2026-12-15) en Chromium a 390×844, con la API falsa y pendientes inventados.
// Solo local: `npx playwright test -c playwright.local.config.ts movil-pendientes`.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

test('Reparaciones: tarjetas y no tabla; «Añadir reparación» abre el formulario', async ({ page }) => {
  await prepararApiFalsa(page, { sesion: 'tecnico', pendientes: PENDIENTES })
  await page.goto('/reparaciones/pendientes')
  await esperarCarga(page)
  const tarjeta = page.getByRole('article', { name: 'Asignación A20261214_31' })
  await expect(tarjeta).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
  await tarjeta.getByRole('button', { name: 'Añadir reparación' }).click()
  await expect(page).toHaveURL(/\/reparaciones\/pendientes\/reparar\/A20261214_31$/)
})

test('«⋯» abre la hoja; «Marcar por cerrar» manda el PATCH', async ({ page }) => {
  await prepararApiFalsa(page, { sesion: 'tecnico', pendientes: PENDIENTES })
  await page.goto('/reparaciones/pendientes')
  await esperarCarga(page)
  await page.getByRole('article', { name: 'Asignación A20261214_27' }).getByRole('button', { name: 'Más acciones' }).click()
  const hoja = page.getByRole('dialog', { name: '350000000000025' })
  await expect(hoja.getByRole('button', { name: 'Copiar IMEI' })).toBeVisible()
  const peticion = page.waitForRequest((r) => r.method() === 'PATCH' && r.url().includes('/api/reparaciones/asignaciones/A20261214_27/por-cerrar'))
  await hoja.getByRole('button', { name: 'Marcar por cerrar' }).click()
  await peticion
})

for (const ruta of ['/reparaciones/pendientes', '/reparaciones/pendientes/glass', '/reparaciones/pendientes/pulidos']) {
  test(`${ruta}: la página no se desborda de lado`, async ({ page }) => {
    await prepararApiFalsa(page, { sesion: 'tecnico', pendientes: PENDIENTES })
    await page.goto(ruta)
    await esperarCarga(page)
    // Se mide `main`, no el documento: desde la 1.6.0 `main` lleva `max-md:overflow-x-auto`, así que el documento nunca se desborda.
    const sobra = await page.locator('main').evaluate((m) => m.scrollWidth - m.clientWidth)
    expect(sobra).toBeLessThanOrEqual(0)
  })
}

test('aviso «Sin actualizar» (spec 2026-12-17): si falla el refresco, el aviso sale al pie y no desborda a 390 px', async ({ page }) => {
  await prepararApiFalsa(page, { sesion: 'tecnico', pendientes: PENDIENTES })
  await page.goto('/reparaciones/pendientes')
  await esperarCarga(page)
  await expect(page.getByRole('button', { name: /^Actualizado \d\d:\d\d$/ })).toBeAttached()
  // Desde aquí la lista da 503 (la ruta registrada después manda) y se fuerza el refresco por foco, como al volver a la pestaña.
  // Con el reintento de producción: dos 503 (1 s entre medias) antes del aviso.
  await page.route('**/api/reparaciones/asignaciones', (route) => route.fulfill({ status: 503, body: 'boom' }))
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
  const aviso = page.getByRole('button', { name: /^Sin actualizar desde \d\d:\d\d · pulsa para reintentar$/ })
  await expect(aviso).toBeAttached({ timeout: 10_000 })
  await aviso.scrollIntoViewIfNeeded()
  await expect(aviso).toBeVisible()
  const sobra = await page.locator('main').evaluate((m) => m.scrollWidth - m.clientWidth)
  expect(sobra).toBeLessThanOrEqual(0)
  const caja = await aviso.locator('span').first().boundingBox()
  expect(caja).not.toBeNull()
  expect(caja!.x).toBeGreaterThanOrEqual(0)
  expect(caja!.x + caja!.width).toBeLessThanOrEqual(390)
})

test('Pulidos: marcar dos y «Completar seleccionados (2)» pide confirmación', async ({ page }) => {
  await prepararApiFalsa(page, { sesion: 'tecnico', pendientes: PENDIENTES })
  await page.goto('/reparaciones/pendientes/pulidos')
  await esperarCarga(page)
  await page.getByRole('article', { name: 'Pulido AP20261214_3' }).click()
  await page.getByRole('article', { name: 'Pulido AP20261214_2' }).click()
  await page.getByRole('button', { name: 'Completar seleccionados (2)' }).click()
  await expect(page.getByText('Completar 2 pulidos').first()).toBeVisible()
})

test('Pulidos (supertécnico): la pastilla «Carga» minimizada no tapa el botón «Completar seleccionados»', async ({ page }) => {
  await prepararApiFalsa(page, { sesion: 'super', pendientes: PENDIENTES, panel: 'minimizado' })
  await page.goto('/reparaciones/pendientes/pulidos')
  await esperarCarga(page)
  const pastilla = await page.getByTestId('pastilla-carga').boundingBox()
  const boton = await page.getByRole('button', { name: 'Completar seleccionados' }).boundingBox()
  expect(pastilla).not.toBeNull()
  expect(boton).not.toBeNull()
  const seCruzan = pastilla!.x < boton!.x + boton!.width && boton!.x < pastilla!.x + pastilla!.width
    && pastilla!.y < boton!.y + boton!.height && boton!.y < pastilla!.y + pastilla!.height
  expect(seCruzan).toBe(false)
})

test('el filtro por IMEI va a 16 px (iOS hace zoom al enfocar un campo con menos)', async ({ page }) => {
  await prepararApiFalsa(page, { sesion: 'tecnico', pendientes: PENDIENTES })
  await page.goto('/reparaciones/pendientes/pulidos')
  await esperarCarga(page)
  const tamano = await page.getByLabel('Filtrar por IMEI').evaluate((e) => getComputedStyle(e).fontSize)
  expect(tamano).toBe('16px')
})
