import { expect, test, type Locator } from '@playwright/test'
import { esperarCarga, prepararApiFalsa } from './apiFalsa'
import { IMEI_DETALLE, STOCK_FALSO } from './stockFalso'

// Mejoras pequeñas del móvil (spec 2026-12-21, 1.17.1) en Chromium, con la API falsa.
// Solo local: `npx playwright test -c playwright.local.config.ts movil-mejoras`.

const letra = (l: Locator) => l.evaluate((e) => getComputedStyle(e).fontSize)
const alto = async (l: Locator) => Math.round((await l.boundingBox())!.height)

test.describe('en el móvil (390×844)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('con el navegador vacío, el panel de carga sale minimizado (la pastilla), no abierto', async ({ page }) => {
    await prepararApiFalsa(page, { panel: null })
    await page.goto('/stock')
    await esperarCarga(page)
    await expect(page.getByTestId('pastilla-carga')).toBeVisible()
    await expect(page.getByRole('region', { name: 'Carga de técnicos' })).toHaveCount(0)
    // No se guarda nada hasta que la persona lo toque.
    expect(await page.evaluate(() => localStorage.getItem('panelCarga'))).toBeNull()
  })

  test('si lo abrió en el móvil, se respeta', async ({ page }) => {
    await prepararApiFalsa(page, { panel: 'abierto' })
    await page.goto('/stock')
    await esperarCarga(page)
    await expect(page.getByRole('region', { name: 'Carga de técnicos' })).toBeVisible()
  })

  test('detalle del IMEI: «Desde» y «Hasta» a 16 px y 44 px', async ({ page }) => {
    await prepararApiFalsa(page, { stock: STOCK_FALSO })
    await page.goto(`/reparaciones/imeis/${IMEI_DETALLE}`)
    await esperarCarga(page)
    for (const campo of [page.getByLabel('Desde:'), page.getByLabel('Hasta:')]) {
      expect(await letra(campo)).toBe('16px')
      expect(await alto(campo)).toBeGreaterThanOrEqual(44)
    }
  })

  test('Historial: «Desde» y «Hasta» a 16 px', async ({ page }) => {
    await prepararApiFalsa(page)
    await page.goto('/reparaciones/historial')
    await esperarCarga(page)
    for (const campo of [page.getByLabel('Desde:'), page.getByLabel('Hasta:')]) expect(await letra(campo)).toBe('16px')
  })
})

test.describe('en el ordenador (1280×800)', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('con el navegador vacío, el panel de carga sale abierto, como siempre', async ({ page }) => {
    await prepararApiFalsa(page, { panel: null })
    await page.goto('/stock')
    await esperarCarga(page)
    await expect(page.getByRole('region', { name: 'Carga de técnicos' })).toBeVisible()
  })

  test('las fechas siguen a 12 px y 40 px', async ({ page }) => {
    await prepararApiFalsa(page)
    await page.goto('/reparaciones/historial')
    await esperarCarga(page)
    const desde = page.getByLabel('Desde:')
    expect(await letra(desde)).toBe('12px')
    expect(await alto(desde)).toBe(40)
  })
})
