import { expect, test } from '@playwright/test'
import { esperarCarga, prepararApiFalsa } from './apiFalsa'
import { ASIGNACIONES_FALSAS, IMEIS_NUEVOS } from './asignacionesFalsas'

// Asignaciones en el móvil (spec 2026-12-21), Chromium 390×844 táctil, API falsa. Solo local.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

const sobra = (page: import('@playwright/test').Page) => page.locator('main').evaluate((m) => m.scrollWidth - m.clientWidth)
const sobraDialogo = (page: import('@playwright/test').Page) => page.getByRole('dialog').evaluate((d) => d.scrollWidth - d.clientWidth)
const campo = (page: import('@playwright/test').Page) => page.getByPlaceholder('Escanea o escribe el IMEI (15 dígitos)...')

test.beforeEach(async ({ page }) => {
  await prepararApiFalsa(page, { sesion: 'super', asignaciones: ASIGNACIONES_FALSAS })
  await page.goto('/reparaciones/asignaciones')
  await esperarCarga(page)
})

test('tarjetas en el orden de la tabla, sin tabla y sin nada de lado', async ({ page }) => {
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.getByRole('article')).toHaveCount(5)
  await expect(page.getByRole('article').first()).toHaveAccessibleName('Asignación A20261214_31') // la urgente, primero
  expect(await sobra(page)).toBe(0)
})

test('reasignar con la hoja de técnicos y deshacer', async ({ page }) => {
  await page.getByRole('button', { name: 'Técnico de A20261214_27: Técnico B' }).tap()
  await page.getByRole('button', { name: /Técnico C/ }).tap()
  await expect(page.getByText('A20261214_27 reasignada a Técnico C')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Técnico de A20261214_27: Técnico C' })).toBeVisible()
  await page.getByRole('button', { name: 'Deshacer' }).tap()
  await expect(page.getByRole('button', { name: 'Técnico de A20261214_27: Técnico B' })).toBeVisible()
})

test('«⋯» de una reparación y de un pulido', async ({ page }) => {
  await page.getByRole('article', { name: 'Asignación A20261214_27' }).getByRole('button', { name: 'Más acciones' }).tap()
  for (const n of ['Cambiar a glass', 'Editar comentario', 'Editar cliente', 'Marcar urgente', 'Marcar chasis', 'Copiar IMEI', 'Borrar asignación'])
    await expect(page.getByRole('button', { name: n })).toBeVisible()
  await page.getByRole('button', { name: 'Cancelar' }).tap()
  await page.getByRole('article', { name: 'Asignación AP20261214_3' }).getByRole('button', { name: 'Más acciones' }).tap()
  await expect(page.getByRole('button', { name: 'Editar modelo' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Marcar urgente' })).toHaveCount(0)
})

test('Filtros: Glass deja una tarjeta y el botón cuenta 1', async ({ page }) => {
  await page.getByRole('button', { name: 'Filtros' }).tap()
  await page.getByRole('button', { name: 'Glass' }).tap()
  await page.getByRole('button', { name: 'Ver 1 asignación' }).tap()
  await expect(page.getByRole('article')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Filtros (1)' })).toBeVisible()
})

test('Asignar trabajos por pasos: dos IMEIs y el lote que se envía', async ({ page }) => {
  await page.getByRole('button', { name: 'Asignar', exact: true }).tap()
  const c = campo(page)
  await expect(c).toHaveAttribute('inputmode', 'numeric')
  expect(await c.evaluate((e) => getComputedStyle(e).fontSize)).toBe('16px')
  await c.fill(IMEIS_NUEVOS[0])
  await expect(page.getByTestId('imei-en-curso')).toHaveText(IMEIS_NUEVOS[0])
  await page.getByLabel(/^Técnico A/).check()
  await page.getByRole('button', { name: 'Asignar →' }).tap()
  await expect(campo(page)).toBeVisible() // sin rojas: de vuelta a la lista
  await campo(page).fill(IMEIS_NUEVOS[1])
  await expect(page.getByTestId('imei-en-curso')).toHaveText(IMEIS_NUEVOS[1])
  await page.getByRole('button', { name: 'Asignar →' }).tap() // Técnico A se mantiene
  const lote = page.waitForRequest('**/api/asignaciones/lote')
  await page.getByRole('button', { name: 'Guardar (2)' }).tap()
  const cuerpo = (await lote).postDataJSON()
  expect(JSON.stringify(cuerpo)).toContain(IMEIS_NUEVOS[0])
  expect(JSON.stringify(cuerpo)).toContain(IMEIS_NUEVOS[1])
  expect(await sobra(page)).toBe(0)
})

test('Pulido: escanear no abre el detalle; tocar la fila sí; atrás vuelve a la lista', async ({ page }) => {
  await page.getByRole('button', { name: 'Asignar', exact: true }).tap()
  await page.getByRole('button', { name: /^Pulido/ }).tap()
  await campo(page).fill(IMEIS_NUEVOS[2])
  await expect(page.getByTestId('imei-pulido')).toHaveCount(0)
  await page.getByText(IMEIS_NUEVOS[2]).tap()
  await expect(page.getByTestId('imei-pulido')).toHaveText(IMEIS_NUEVOS[2])
  await page.goBack()
  await expect(page.getByTestId('imei-pulido')).toHaveCount(0)
  await expect(page.getByRole('dialog', { name: /Descartar/ })).toHaveCount(0) // no pregunta «Descartar»
})

test('Técnicos de glass: filas de 44 px', async ({ page }) => {
  await page.getByRole('button', { name: 'Técnicos de glass' }).tap()
  const fila = page.getByRole('dialog').locator('label', { hasText: 'Técnico D' })
  // el diálogo entra con una animación de escala: se espera a que termine para medir
  await expect.poll(async () => Math.round((await fila.boundingBox())!.height)).toBeGreaterThanOrEqual(44)
})

test('«Asignar trabajos»: el diálogo no se desborda de lado, ni en la lista ni en el detalle', async ({ page }) => {
  await page.getByRole('button', { name: 'Asignar', exact: true }).tap()
  await campo(page).fill(IMEIS_NUEVOS[0])
  await expect(page.getByTestId('imei-en-curso')).toHaveText(IMEIS_NUEVOS[0])
  expect(await sobraDialogo(page)).toBeLessThanOrEqual(1) // paso de la lista
  await page.getByLabel(/^Técnico A/).check()
  await page.getByRole('button', { name: 'Asignar →' }).tap()
  await campo(page).fill(IMEIS_NUEVOS[1])
  await expect(page.getByTestId('imei-en-curso')).toHaveText(IMEIS_NUEVOS[1])
  expect(await sobraDialogo(page)).toBeLessThanOrEqual(1) // paso de detalle de reparación
  await page.getByRole('button', { name: /^Pulido/ }).tap()
  await campo(page).fill(IMEIS_NUEVOS[2])
  await page.getByText(IMEIS_NUEVOS[2]).tap()
  await expect(page.getByTestId('imei-pulido')).toHaveText(IMEIS_NUEVOS[2])
  expect(await sobraDialogo(page)).toBeLessThanOrEqual(1) // detalle de pulido (min-w-[280px])
})

test.describe('hoja de técnicos con un ausente (1.19.1)', () => {
  // Corre después del beforeEach de arriba: la ruta de la carga registrada aquí es la última y gana, y el goto recarga la página.
  test.beforeEach(async ({ page }) => {
    await prepararApiFalsa(page, { sesion: 'super', asignaciones: ASIGNACIONES_FALSAS, cargaAusentes: [3] })
    await page.goto('/reparaciones/asignaciones')
    await esperarCarga(page)
  })

  test('el ausente va abajo, tras «No vienen hoy», y se le puede reasignar', async ({ page }) => {
    await page.getByRole('button', { name: 'Técnico de A20261214_27: Técnico B' }).tap()
    const hoja = page.getByRole('dialog')
    await expect(hoja.getByText('No vienen hoy')).toBeVisible()
    const nombres = await hoja.getByRole('list').getByRole('button').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') ?? b.textContent?.replace(/\d+%|✓/g, '').trim()))
    expect(nombres).toEqual(['Técnico A', 'Técnico B', 'Técnico D', 'Técnico C, no viene hoy'])
    const ausente = hoja.getByRole('button', { name: 'Técnico C, no viene hoy' })
    await expect(ausente).toContainText('Ausente')
    await expect(ausente).not.toContainText('%')
    expect(Math.round((await ausente.boundingBox())!.height)).toBeGreaterThanOrEqual(48)
    expect(await sobra(page)).toBe(0)
    expect(await sobraDialogo(page)).toBeLessThanOrEqual(1) // la hoja va en un portal, fuera de main
    await ausente.tap()
    await expect(page.getByText('A20261214_27 reasignada a Técnico C')).toBeVisible()
  })
})
