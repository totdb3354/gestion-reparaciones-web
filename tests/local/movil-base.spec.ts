import { expect, test, type Page } from '@playwright/test'
import { esperarCarga, prepararApiFalsa } from './apiFalsa'

// Base común del móvil (spec 2026-12-14 «Móvil, fase 0») en Chromium a 390×844, con la API falsa (datos inventados).
// Solo local: `npx playwright test -c playwright.local.config.ts movil-base`.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

const RUTAS = [
  '/reparaciones/historial', '/reparaciones/asignaciones', '/reparaciones/imeis', '/stock', '/stock/pedidos',
  '/telefonos/stock', '/telefonos/pedidos', '/clientes', '/gestion/usuarios', '/gestion/logs',
] as const

/** Con la API falsa, abrir el menú (el foco cambia) hace que react-query vuelva a pedir las asignaciones y el 404 abre el diálogo
 *  «Error» (modal: deja el menú oculto al lector de pantalla). Se aceptan hasta que pasan 1,5 s sin ninguno. */
async function despejarAvisos(page: Page) {
  const aceptar = page.locator('[role="dialog"]:has-text("Recurso no encontrado") button:has-text("Aceptar")')
  for (let i = 0; i < 10; i++) {
    try { await aceptar.first().waitFor({ state: 'visible', timeout: 1500 }) } catch { return }
    await aceptar.first().click()
  }
}

async function abrirMenu(page: Page) {
  await despejarAvisos(page)
  await page.getByRole('button', { name: 'Abrir el menú' }).click()
  await despejarAvisos(page)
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
