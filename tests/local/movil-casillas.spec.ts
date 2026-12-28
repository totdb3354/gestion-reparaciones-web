import { expect, test, type Locator, type Page } from '@playwright/test'
import { esperarCarga, prepararApiFalsa } from './apiFalsa'
import { PENDIENTES } from './pendientesFalsos'
import { IMEI_DETALLE, STOCK_FALSO } from './stockFalso'

// El desplegable de casillas y los filtros de Pendientes en el móvil (spec 2026-12-28) en Chromium a 390×844, con la API falsa.
// Solo local: `npx playwright test -c playwright.local.config.ts movil-casillas`.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

const TECNICOS = Array.from({ length: 14 }, (_, i) => ({ idTec: i + 1, nombre: `Técnico ${i + 1}`, activo: true }))

const caja = async (l: Locator) => (await l.boundingBox())!
const letra = (l: Locator) => l.evaluate((e) => getComputedStyle(e).fontSize)
/** Lo que se sale de lado. Se mide `main`: lleva `max-md:overflow-x-auto`, así que el documento nunca se desborda. */
const sobra = (page: Page) => page.locator('main').evaluate((m) => m.scrollWidth - m.clientWidth)

const SIN_FONDO = 'rgba(0, 0, 0, 0)'
/** Fondo y línea de arriba calculados de una fila (tokens `seleccion-suave` #EAF1FF y `pill-bg` #F0F2F5). */
const MARCADA = 'rgb(234, 241, 255)'
const fila = (page: Page, nombre: string) => page.getByRole('checkbox', { name: nombre, exact: true }).locator('..')
const fondo = (l: Locator) => l.evaluate((e) => getComputedStyle(e).backgroundColor)
const linea = (l: Locator) => l.evaluate((e) => [getComputedStyle(e).borderTopWidth, getComputedStyle(e).borderTopColor])

/** Abre el desplegable tocando el botón y mide botón, lista, filas y casillas. */
async function abrirYMedir(page: Page, boton: Locator) {
  const b = await caja(boton)
  expect(b.height).toBeGreaterThanOrEqual(44)
  expect(await letra(boton)).toBe('14px')
  await boton.tap()
  const lista = page.locator('[data-slot="popover-content"]')
  await expect(lista).toBeVisible()
  // La lista entra con zoom: se mide cuando la animación ha acabado.
  await lista.evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)))
  const l = await caja(lista)
  expect(l.width).toBeGreaterThanOrEqual(b.width - 0.5)
  expect(l.x).toBeGreaterThanOrEqual(0)
  expect(l.x + l.width).toBeLessThanOrEqual(390)
  expect(l.y).toBeGreaterThanOrEqual(0)
  expect(l.y + l.height).toBeLessThanOrEqual(844)
  expect(await lista.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
  const filas = lista.locator('label')
  const n = await filas.count()
  expect(n).toBeGreaterThan(0)
  for (let i = 0; i < n; i++) {
    const renglon = filas.nth(i)
    expect((await caja(renglon)).height).toBeGreaterThanOrEqual(44)
    expect(await letra(renglon)).toBe('14px')
    const casilla = renglon.getByRole('checkbox')
    const c = await caja(casilla)
    expect([c.width, c.height]).toEqual([20, 20])
  }
  return { boton: b, lista: l, filas: n }
}

/** La marca de una casilla marcada queda en su centro (1 px como mucho). */
async function marcaCentrada(casilla: Locator) {
  const c = await caja(casilla)
  const m = await caja(casilla.locator('svg:visible'))
  expect(Math.abs(c.x + c.width / 2 - (m.x + m.width / 2))).toBeLessThanOrEqual(1)
  expect(Math.abs(c.y + c.height / 2 - (m.y + m.height / 2))).toBeLessThanOrEqual(1)
}

test('Pendientes: «Tipo» a tamaño de dedo; tocar una fila la marca y cambia el botón', async ({ page }, info) => {
  await prepararApiFalsa(page, { sesion: 'tecnico', pendientes: PENDIENTES })
  await page.goto('/reparaciones/pendientes')
  await esperarCarga(page)
  const medidas = await abrirYMedir(page, page.getByRole('button', { name: 'Tipo', exact: true }))
  info.annotations.push({ type: 'medidas', description: JSON.stringify(medidas) })
  console.log('Pendientes', JSON.stringify(medidas))
  await page.getByRole('checkbox', { name: 'Incidencias' }).locator('..').tap({ position: { x: 150, y: 22 } })
  await expect(page.getByRole('checkbox', { name: 'Incidencias' })).toBeChecked()
  await marcaCentrada(page.getByRole('checkbox', { name: 'Incidencias' }))
  expect(await fondo(fila(page, 'Incidencias'))).toBe(MARCADA)
  expect(await fondo(fila(page, 'Asignaciones'))).toBe(SIN_FONDO)
  // Línea entre filas seguidas; sobre la primera, ninguna.
  expect((await linea(fila(page, 'Solicitudes pieza')))[0]).toBe('0px')
  for (const nombre of ['Incidencias', 'Asignaciones']) expect(await linea(fila(page, nombre))).toEqual(['1px', 'rgb(240, 242, 245)'])
  for (const nombre of ['Solicitudes pieza', 'Incidencias', 'Asignaciones']) expect((await caja(fila(page, nombre))).height).toBeGreaterThanOrEqual(44)
  await page.screenshot({ path: '.superpowers/sdd/casillas-pendientes.png' })
  await expect(page.locator('[data-slot="popover-trigger"]', { hasText: 'Incidencias' })).toBeVisible()
  expect(await sobra(page)).toBeLessThanOrEqual(0)
})

for (const [ruta, nombre] of [['/reparaciones/pendientes', 'Reparaciones'], ['/reparaciones/pendientes/glass', 'Glass'], ['/reparaciones/pendientes/pulidos', 'Pulidos']]) {
  test(`${nombre}: «Filtrar por IMEI» y «Limpiar filtros» a 44 px, sin desbordar`, async ({ page }) => {
    await prepararApiFalsa(page, { sesion: 'tecnico', pendientes: PENDIENTES })
    await page.goto(ruta)
    await esperarCarga(page)
    expect((await caja(page.getByLabel('Filtrar por IMEI'))).height).toBeGreaterThanOrEqual(44)
    expect((await caja(page.getByRole('button', { name: 'Limpiar filtros' }))).height).toBeGreaterThanOrEqual(44)
    if (nombre === 'Pulidos') expect((await caja(page.getByRole('button', { name: 'Seleccionar todo' }))).height).toBeGreaterThanOrEqual(44)
    expect(await sobra(page)).toBeLessThanOrEqual(0)
  })
}

test('Detalle del IMEI: «Técnico» e «Incidencias» a tamaño de dedo; la lista larga cabe en la pantalla y se desplaza', async ({ page }) => {
  await prepararApiFalsa(page, { stock: STOCK_FALSO })
  // La API falsa de Stock no trae técnicos; la ruta registrada después manda.
  await page.route('**/api/tecnicos', (route) => route.fulfill({ json: TECNICOS }))
  await page.goto(`/reparaciones/imeis/${IMEI_DETALLE}`)
  await esperarCarga(page)

  const tecnico = page.getByRole('button', { name: 'Técnico', exact: true })
  const medidas = await abrirYMedir(page, tecnico)
  console.log('Técnico', JSON.stringify(medidas))
  expect(medidas.filas).toBe(14)
  const lista = page.locator('[data-slot="popover-content"]')
  expect(await lista.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeGreaterThan(0)
  await page.getByRole('checkbox', { name: 'Técnico 1', exact: true }).locator('..').tap({ position: { x: 150, y: 22 } })
  await page.getByRole('checkbox', { name: 'Técnico 3', exact: true }).locator('..').tap({ position: { x: 150, y: 22 } })
  await marcaCentrada(page.getByRole('checkbox', { name: 'Técnico 3', exact: true }))
  await page.screenshot({ path: '.superpowers/sdd/casillas-detalle.png' })
  await page.keyboard.press('Escape')
  await expect(lista).toHaveCount(0)
  await expect(page.getByRole('button', { name: '2 técnicos', exact: true })).toBeVisible()

  const incidencias = page.getByRole('button', { name: 'Incidencias', exact: true })
  console.log('Incidencias', JSON.stringify(await abrirYMedir(page, incidencias)))
  await page.getByRole('checkbox', { name: 'Abiertas' }).locator('..').tap({ position: { x: 150, y: 22 } })
  await expect(page.locator('[data-slot="popover-trigger"]', { hasText: 'Abiertas' })).toBeVisible()
  expect(await sobra(page)).toBeLessThanOrEqual(0)
})
