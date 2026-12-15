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
    const { ancho, visible } = await page.evaluate(() => ({ ancho: document.documentElement.scrollWidth, visible: window.innerWidth }))
    expect(ancho).toBeLessThanOrEqual(visible)
  })
}

test('Pulidos: marcar dos y «Completar seleccionados (2)» pide confirmación', async ({ page }) => {
  await prepararApiFalsa(page, { sesion: 'tecnico', pendientes: PENDIENTES })
  await page.goto('/reparaciones/pendientes/pulidos')
  await esperarCarga(page)
  await page.getByRole('article', { name: 'Pulido AP20261214_3' }).click()
  await page.getByRole('article', { name: 'Pulido AP20261214_2' }).click()
  await page.getByRole('button', { name: 'Completar seleccionados (2)' }).click()
  await expect(page.getByText('Completar 2 pulidos').first()).toBeVisible()
})
