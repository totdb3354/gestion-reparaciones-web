import { expect, test, type Page } from '@playwright/test'
import { esperarCarga, prepararApiFalsa } from './apiFalsa'
import { PEDIDOS_FALSOS, imeiValido, pedidosMuchos } from './pedidosFalsos'

// Pedidos en el móvil (spec 2026-12-19) en Chromium a 390×844, con la API falsa y pedidos inventados.
// Solo local: `npx playwright test -c playwright.p5299.config.ts movil-pedidos`.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

/** Lo que se sale de lado. Se mide `main`: desde la 1.6.0 lleva `max-md:overflow-x-auto`, así que el documento nunca se desborda. */
const sobra = (page: Page) => page.locator('main').evaluate((m) => m.scrollWidth - m.clientWidth)
const letra = (page: Page, etiqueta: string) => page.getByLabel(etiqueta, { exact: true }).evaluate((e) => getComputedStyle(e).fontSize)

test('lista: tarjetas sin salirse, buscador a 16 px, contadores de 44 px y la hoja «Filtros»', async ({ page }) => {
  await prepararApiFalsa(page, { pedidos: PEDIDOS_FALSOS })
  await page.goto('/telefonos/pedidos')
  await esperarCarga(page)
  await expect(page.getByRole('article', { name: 'Pedido W-1005 1/2' })).toBeVisible()
  expect(await sobra(page)).toBeLessThanOrEqual(0)
  expect(await letra(page, 'Buscar en todo el historial')).toBe('16px')
  for (const b of await page.getByRole('group', { name: 'Contadores' }).getByRole('button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await page.getByRole('button', { name: 'Filtros', exact: true }).click()
  const hoja = page.getByRole('dialog', { name: 'Filtros' })
  await hoja.getByRole('checkbox', { name: 'Solo sin IMEI' }).click()
  await hoja.getByRole('button', { name: /^Ver \d+ filas?$/ }).click()
  await expect(page.getByRole('button', { name: 'Filtros (1)' })).toBeVisible()
  await expect(page.getByRole('article', { name: /^Pedido W-1001/ })).toHaveCount(0)
})

test('detalle: poner un IMEI, «Siguiente sin IMEI →» y «← Pedidos» vuelve a la lista con la tarjeta', async ({ page }) => {
  await prepararApiFalsa(page, { pedidos: PEDIDOS_FALSOS })
  await page.goto('/telefonos/pedidos')
  await esperarCarga(page)
  await page.getByRole('article', { name: 'Pedido W-1004' }).getByRole('button').click()
  const detalle = page.getByRole('region', { name: 'Detalle del pedido' })
  await expect(detalle).toBeVisible()
  expect(await sobra(page)).toBeLessThanOrEqual(0)
  expect(await letra(page, 'IMEI')).toBe('16px')
  const put = page.waitForRequest((r) => r.method() === 'PUT' && r.url().endsWith('/api/pedidos/filas/4/imei'))
  await detalle.getByLabel('IMEI', { exact: true }).fill(imeiValido(40))
  await detalle.getByRole('button', { name: 'Guardar' }).click()
  await put
  await expect(detalle.getByText('✓ Guardado')).toBeVisible()
  await detalle.getByRole('button', { name: 'Siguiente sin IMEI →' }).click()
  await expect(page.getByRole('heading', { name: /W-1005/ })).toBeVisible()
  await page.getByRole('button', { name: '← Pedidos' }).click()
  await expect(page).toHaveURL(/\/telefonos\/pedidos$/)
  await expect(page.getByRole('article', { name: 'Pedido W-1005 1/2' })).toBeInViewport()
})

test('detalle: el gesto de atrás vuelve a la lista; la nota de la marca va a 16 px', async ({ page }) => {
  await prepararApiFalsa(page, { pedidos: PEDIDOS_FALSOS })
  await page.goto('/telefonos/pedidos')
  await esperarCarga(page)
  await page.getByRole('article', { name: 'Pedido W-1003' }).getByRole('button').click()
  await expect(page.getByRole('region', { name: 'Detalle del pedido' })).toBeVisible()
  expect(await letra(page, 'Nota de la marca')).toBe('16px')
  await page.goBack()
  await expect(page.getByRole('article', { name: 'Pedido W-1003' })).toBeVisible()
})

test('2.000 filas: se pintan pocas tarjetas, empieza al final y se llega a la primera', async ({ page }) => {
  const muchos = pedidosMuchos(2000)
  await prepararApiFalsa(page, { pedidos: muchos })
  await page.goto('/telefonos/pedidos')
  await esperarCarga(page)
  const lista = page.getByRole('region', { name: 'Lista de pedidos' })
  await expect(lista.getByRole('article').first()).toBeVisible()
  expect(await lista.getByRole('article').count()).toBeLessThan(60)
  await expect(lista.getByRole('article', { name: `Pedido ${muchos.filas.at(-1)!.pedido}` })).toBeInViewport()
  await lista.evaluate((el) => { el.scrollTop = 0 })
  await expect(lista.getByRole('article', { name: `Pedido ${muchos.filas[0].pedido}` })).toBeVisible()
})
