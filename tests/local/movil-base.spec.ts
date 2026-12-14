import { expect, test, type Page } from '@playwright/test'
import { esperarCarga, prepararApiFalsa } from './apiFalsa'

// Base común del móvil (spec 2026-12-14 «Móvil, fase 0») en Chromium a 390×844, con la API falsa (datos inventados).
// Solo local: `npx playwright test -c playwright.local.config.ts movil-base`.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

const RUTAS = [
  '/reparaciones/historial', '/reparaciones/asignaciones', '/reparaciones/imeis', '/stock', '/stock/pedidos',
  '/telefonos/stock', '/telefonos/pedidos', '/clientes', '/gestion/usuarios', '/gestion/logs',
] as const

async function abrirMenu(page: Page) {
  await page.getByRole('button', { name: 'Abrir el menú' }).click()
}

test('no se ve la columna; el ☰ abre el menú, navegar lo cierra y Escape también', async ({ page }) => {
  await prepararApiFalsa(page)
  await page.goto('/stock')
  await esperarCarga(page)
  await expect(page.getByRole('navigation', { name: 'Sub-navegación' })).toBeHidden()
  await abrirMenu(page)
  const menu = page.getByRole('navigation', { name: 'Menú' })
  await expect(menu).toBeVisible()
  await expect(menu.getByRole('link', { name: 'Usuarios' })).toBeVisible()
  await menu.getByRole('link', { name: 'Listado' }).click()
  await expect(page).toHaveURL(/\/clientes$/)
  await expect(menu).toBeHidden()
  await esperarCarga(page) // /clientes también da 404 en lo suyo: su primer aviso se acepta antes de volver a tocar
  await abrirMenu(page)
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
})

for (const ruta of RUTAS) {
  test(`${ruta}: la página no se desborda de lado`, async ({ page }) => {
    await prepararApiFalsa(page)
    await page.goto(ruta)
    await esperarCarga(page)
    const { ancho, visible } = await page.evaluate(() => ({ ancho: document.documentElement.scrollWidth, visible: window.innerWidth }))
    expect(ancho).toBeLessThanOrEqual(visible)
  })
}

test('una ventana ocupa la pantalla entera y se desplaza por dentro', async ({ page }) => {
  await prepararApiFalsa(page)
  await page.goto('/clientes')
  await esperarCarga(page)
  await page.getByRole('button', { name: 'Nuevo cliente' }).click()
  const ventana = page.getByRole('dialog')
  await expect(ventana).toBeVisible()
  await expect.poll(async () => ventana.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 })
  expect(await ventana.evaluate((el) => getComputedStyle(el).overflowY)).toBe('auto')
  await expect(ventana.getByRole('button', { name: 'Close' })).toBeInViewport()
})

test('con la ventana más alta que la pantalla, la ✕ sigue arriba a la derecha tras desplazarse', async ({ page }) => {
  await prepararApiFalsa(page)
  await page.goto('/clientes')
  await esperarCarga(page)
  await page.getByRole('button', { name: 'Nuevo cliente' }).click()
  const ventana = page.getByRole('dialog')
  await expect(ventana).toBeVisible()
  await ventana.evaluate((el) => {
    const relleno = document.createElement('div')
    relleno.style.height = '2000px'
    el.appendChild(relleno)
    el.scrollTo(0, el.scrollHeight)
  })
  await expect.poll(() => ventana.evaluate((el) => el.scrollTop)).toBeGreaterThan(1000)
  const cerrar = ventana.getByRole('button', { name: 'Close' })
  await expect(cerrar).toBeInViewport()
  const caja = await cerrar.boundingBox()
  expect(caja).not.toBeNull()
  expect(caja!.y).toBeLessThan(40)
  expect(caja!.x + caja!.width).toBeGreaterThan(390 - 40)
})
