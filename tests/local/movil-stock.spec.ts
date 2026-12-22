import { expect, test, type Page } from '@playwright/test'
import { esperarCarga, prepararApiFalsa } from './apiFalsa'
import { IMEI_DETALLE, STOCK_FALSO } from './stockFalso'

// Stock de teléfonos y el detalle del IMEI en el móvil (spec 2026-12-17) en Chromium a 390×844, con la API falsa y un stock inventado.
// Solo local: `npx playwright test -c playwright.local.config.ts movil-stock`.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

/** Lo que se sale de lado. Se mide `main`: desde la 1.6.0 lleva `max-md:overflow-x-auto`, así que el documento nunca se desborda. */
const sobra = (page: Page) => page.locator('main').evaluate((m) => m.scrollWidth - m.clientWidth)
const alto = async (page: Page, nombre: string | RegExp) => (await page.getByRole('button', { name: nombre }).first().boundingBox())!.height

test('Móviles: modelos → modelo → Filtros → tarjeta → detalle → «← Volver» al mismo modelo con su filtro', async ({ page }) => {
  await prepararApiFalsa(page, { stock: STOCK_FALSO })
  await page.goto('/telefonos/stock')
  await esperarCarga(page)
  await expect(page.getByRole('navigation', { name: 'Modelos' })).toBeVisible()
  expect(await sobra(page)).toBeLessThanOrEqual(0)
  await page.getByRole('button', { name: /^iPhone 13 128GB: \d+$/ }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'iPhone 13' })).toBeVisible()
  expect(await sobra(page)).toBeLessThanOrEqual(0)
  await page.getByRole('button', { name: 'Filtros', exact: true }).click()
  const hoja = page.getByRole('dialog', { name: 'Filtros' })
  await hoja.getByRole('button', { name: /^Azul \(/ }).click()
  await hoja.getByRole('button', { name: /^Ver \d+ móvil/ }).click()
  await expect(hoja).toBeHidden()
  const tarjetas = page.getByRole('article', { name: /^Móvil / })
  await expect(tarjetas.first()).toBeVisible()
  // Con «Azul», solo los Azul que se ven con los interruptores de serie (101 y 102); se cuenta aquí para comprobarlo a la vuelta.
  const n = await tarjetas.count()
  for (let i = 0; i < n; i++) await expect(tarjetas.nth(i)).toContainText('Azul')
  await page.getByRole('button', { name: `Abrir ${IMEI_DETALLE}` }).click()
  await expect(page).toHaveURL(new RegExp(`/reparaciones/imeis/${IMEI_DETALLE}$`))
  await expect(page.getByRole('article', { name: 'Trabajo R20261210_4' })).toBeVisible()
  expect(await sobra(page)).toBeLessThanOrEqual(0)
  await page.getByRole('button', { name: '← Volver' }).click()
  await expect(page).toHaveURL(/\/telefonos\/stock$/)
  await expect(page.getByRole('heading', { level: 2, name: 'iPhone 13' })).toBeVisible()
  await expect(tarjetas).toHaveCount(n)
})

test('Por pasar a NSYS: tarjetas que se deslizan, filas en tarjetas y «Hecho» manda la marca', async ({ page }) => {
  await prepararApiFalsa(page, { stock: STOCK_FALSO })
  await page.goto('/telefonos/stock')
  await esperarCarga(page)
  await page.getByRole('button', { name: /^Por pasar a NSYS/ }).click()
  const fila = page.getByRole('article', { name: 'Cambio de color: 350000000000201' })
  await expect(fila).toBeVisible()
  expect(await sobra(page)).toBeLessThanOrEqual(0)
  const peticion = page.waitForRequest((r) => r.method() === 'PUT' && r.url().includes('/api/stock-telefonos/por-pasar/hecho'))
  await fila.getByRole('button', { name: 'Hecho 350000000000201' }).click()
  await peticion
})

test('Descartar: el motivo se escribe a 16 px (iOS no hace zoom)', async ({ page }) => {
  await prepararApiFalsa(page, { stock: STOCK_FALSO })
  await page.goto('/telefonos/stock')
  await esperarCarga(page)
  await page.getByRole('button', { name: /^Por pasar a NSYS/ }).click()
  await page.getByRole('button', { name: 'No está en NSYS', exact: true }).click()
  await page.getByRole('button', { name: 'Descartar 350000000000203' }).click()
  const motivo = page.getByRole('dialog').getByRole('textbox')
  await expect(motivo).toBeVisible()
  expect(await motivo.evaluate((e) => getComputedStyle(e).fontSize)).toBe('16px')
})

test('Qué revisar: un modelo-color se abre con sus móviles', async ({ page }) => {
  await prepararApiFalsa(page, { stock: STOCK_FALSO })
  await page.goto('/telefonos/stock')
  await esperarCarga(page)
  await page.getByRole('button', { name: /^Qué revisar/ }).click()
  const rosa = page.getByRole('article', { name: 'iPhone 13 128 GB Rosa' })
  await rosa.getByRole('button').first().click()
  await expect(rosa.getByRole('button', { name: 'Abrir 350000000000105' })).toBeVisible()
  expect(await sobra(page)).toBeLessThanOrEqual(0)
})

test('Detalle del IMEI: «⋯» abre la hoja con «Copiar Id»', async ({ page }) => {
  await prepararApiFalsa(page, { stock: STOCK_FALSO })
  await page.goto(`/reparaciones/imeis/${IMEI_DETALLE}`)
  await esperarCarga(page)
  await page.getByRole('article', { name: 'Trabajo R20261212_9' }).getByRole('button', { name: 'Más acciones' }).click()
  await expect(page.getByRole('dialog', { name: 'R20261212_9' }).getByRole('button', { name: 'Copiar Id' })).toBeVisible()
})

test('buscadores a 16 px y botones de 44 px', async ({ page }) => {
  await prepararApiFalsa(page, { stock: STOCK_FALSO })
  await page.goto('/telefonos/stock')
  await esperarCarga(page)
  expect(await page.getByLabel('Buscar IMEI en todos los móviles').evaluate((e) => getComputedStyle(e).fontSize)).toBe('16px')
  expect(await page.getByLabel('Buscar modelo o SKU').evaluate((e) => getComputedStyle(e).fontSize)).toBe('16px')
  for (const nombre of [/^Móviles/, /^Por pasar a NSYS/, /^Qué revisar/, 'Pegar varios']) expect(await alto(page, nombre)).toBeGreaterThanOrEqual(44)
  expect((await page.getByRole('switch', { name: 'Ver también lo que no cuenta como stock' }).boundingBox())!.height).toBeGreaterThanOrEqual(44)
})
