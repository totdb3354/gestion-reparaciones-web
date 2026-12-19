import { expect, test } from '@playwright/test'
import { esperarCarga, prepararApiFalsa } from './apiFalsa'

// Color de la cuenta (spec 2026-12-18-color-cuenta). Solo local:
// `npx playwright test -c playwright.local.config.ts colores-cuenta`. Las capturas quedan en test-results para mirarlas.
const COLORES = [
  ['verde', 'rgb(30, 59, 47)'],
  ['petroleo', 'rgb(14, 58, 64)'],
  ['granate', 'rgb(74, 30, 42)'],
  ['berenjena', 'rgb(51, 33, 63)'],
  ['grafito', 'rgb(42, 46, 53)'],
] as const

for (const [color, rgb] of COLORES) {
  test(`${color}: barra, pestaña activa y botón principal toman su color`, async ({ page }, info) => {
    await prepararApiFalsa(page, { color })
    await page.goto('/clientes')
    await esperarCarga(page)
    await expect(page.locator('html')).toHaveAttribute('data-tema', color)
    await expect(page.getByRole('banner')).toHaveCSS('background-color', rgb)
    await expect(page.getByRole('navigation', { name: 'Sub-navegación' }).locator('a[aria-current="page"]')).toHaveCSS('background-color', rgb)
    await page.screenshot({ path: info.outputPath(`${color}.png`) })
  })
}

test('azul: sin data-tema y la barra es la de siempre', async ({ page }) => {
  await prepararApiFalsa(page)
  await page.goto('/clientes')
  await esperarCarga(page)
  await expect(page.locator('html')).not.toHaveAttribute('data-tema', /.*/)
  await expect(page.getByRole('banner')).toHaveCSS('background-color', 'rgb(0, 18, 50)')
})

test('elegir un color en el menú lo aplica sin recargar', async ({ page }) => {
  await prepararApiFalsa(page)
  await page.goto('/clientes')
  await esperarCarga(page)
  await page.getByRole('button', { name: /Hola, admin/ }).click()
  await page.getByRole('menuitem', { name: /Color de la cuenta/ }).click()
  await page.getByRole('menuitemradio', { name: 'Petróleo' }).click()
  await expect(page.getByRole('banner')).toHaveCSS('background-color', 'rgb(14, 58, 64)')
})

test.describe('en el móvil', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })
  test('el submenú se abre al tocar y cabe en la pantalla', async ({ page }, info) => {
    await prepararApiFalsa(page)
    await page.goto('/clientes')
    await esperarCarga(page)
    await page.getByRole('button', { name: /Hola, admin/ }).tap()
    await page.getByRole('menuitem', { name: /Color de la cuenta/ }).tap()
    const sub = page.getByRole('menuitemradio', { name: 'Grafito' })
    await expect(sub).toBeVisible()
    // La caja y la captura se toman con la animación de entrada del submenú ya terminada.
    await page.locator('[data-slot="dropdown-menu-sub-content"]').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
    const caja = await page.locator('[data-slot="dropdown-menu-sub-content"]').boundingBox()
    expect(caja).not.toBeNull()
    expect(caja!.x).toBeGreaterThanOrEqual(0)
    expect(caja!.x + caja!.width).toBeLessThanOrEqual(390)
    await page.screenshot({ path: info.outputPath('movil-submenu.png'), animations: 'disabled' })
    await sub.tap()
    await expect(page.getByRole('banner')).toHaveCSS('background-color', 'rgb(42, 46, 53)')
  })
})
