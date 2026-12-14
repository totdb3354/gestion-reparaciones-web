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

/** La caja cabe entera en la pantalla de 390 px (con su margen de 8 px). */
async function cabe(caja: import('@playwright/test').Locator) {
  const b = await caja.boundingBox()
  expect(b).not.toBeNull()
  expect(b!.x).toBeGreaterThanOrEqual(0)
  expect(b!.x + b!.width).toBeLessThanOrEqual(390)
}

test('el panel de carga abierto va abajo a todo el ancho', async ({ page }) => {
  await prepararApiFalsa(page, { panel: 'abierto' })
  await page.goto('/stock')
  await esperarCarga(page)
  const panel = page.getByRole('region', { name: 'Carga de técnicos' })
  await expect(panel).toBeVisible()
  await expect.poll(async () => (await panel.boundingBox())?.x).toBe(8)
  const b = (await panel.boundingBox())!
  expect(b.width).toBe(390 - 16)
  expect(b.y + b.height).toBe(844 - 8)
})

test('la pastilla de carga va abajo a la derecha', async ({ page }) => {
  await prepararApiFalsa(page, { panel: 'minimizado' })
  await page.goto('/stock')
  await esperarCarga(page)
  const pastilla = page.getByTestId('pastilla-carga')
  await expect(pastilla).toBeVisible()
  await expect.poll(async () => { const b = await pastilla.boundingBox(); return b && Math.round(b.x + b.width) }).toBe(390 - 8)
  const b = (await pastilla.boundingBox())!
  expect(Math.round(b.y + b.height)).toBe(844 - 8)
})

test('en el móvil la pastilla no se arrastra, no guarda ancla y un toque la abre', async ({ page }) => {
  await prepararApiFalsa(page, { panel: 'minimizado' })
  await page.goto('/stock')
  await esperarCarga(page)
  const pastilla = page.getByTestId('pastilla-carga')
  await expect(pastilla).toBeVisible()
  const antes = await pastilla.boundingBox()
  const guardadoAntes = await page.evaluate(() => localStorage.getItem('panelCarga'))
  const c = { x: antes!.x + antes!.width / 2, y: antes!.y + antes!.height / 2 }
  await page.mouse.move(c.x, c.y)
  await page.mouse.down()
  await page.mouse.move(c.x - 100, c.y - 100, { steps: 5 })
  await page.mouse.up()
  expect(await pastilla.boundingBox()).toEqual(antes)
  expect(await page.evaluate(() => localStorage.getItem('panelCarga'))).toBe(guardadoAntes)
  await pastilla.click({ position: { x: 10, y: 5 } })
  await expect(page.getByRole('region', { name: 'Carga de técnicos' })).toBeVisible()
})

test('el panel de notificaciones cabe en la pantalla', async ({ page }) => {
  await prepararApiFalsa(page)
  await page.goto('/stock')
  await esperarCarga(page)
  await page.getByTestId('campana-imagen').click()
  const panel = page.getByTestId('panel-notificaciones')
  await expect(panel).toBeVisible()
  await cabe(panel)
})

for (const panel of ['abierto', 'minimizado'] as const) {
  test(`con el panel de carga ${panel}, una ventana va por delante de él`, async ({ page }) => {
    await prepararApiFalsa(page, { panel })
    await page.goto('/clientes')
    await esperarCarga(page)
    await page.getByRole('button', { name: 'Nuevo cliente' }).click()
    const ventana = page.getByRole('dialog')
    await expect(ventana).toBeVisible()
    // Lo que hay encima del centro del panel (o de la pastilla) no puede ser el panel: la ventana va por delante en el móvil.
    const tapado = await page.evaluate((abierto) => {
      const caja = abierto ? document.querySelector('[data-testid=panel-carga]') : document.querySelector('[data-testid=pastilla-carga]')
      if (!caja) throw new Error('no hay panel')
      const r = caja.getBoundingClientRect()
      const arriba = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      return !!arriba && caja.contains(arriba)
    }, panel === 'abierto')
    expect(tapado).toBe(false)
  })
}

test('con «NSYS sin datos» en la barra superior, nada se sale de la pantalla', async ({ page }) => {
  await prepararApiFalsa(page, { nsys: 'SIN_DATOS' })
  await page.goto('/stock')
  await esperarCarga(page)
  const aviso = page.getByRole('link', { name: 'NSYS sin datos' })
  await expect(aviso).toBeVisible()
  const { ancho, visible } = await page.evaluate(() => ({ ancho: document.documentElement.scrollWidth, visible: window.innerWidth }))
  expect(ancho).toBeLessThanOrEqual(visible)
  // Todo lo que hay en la barra (el último, el menú del usuario, incluido) cabe dentro de la pantalla.
  const fuera = await page.evaluate(() => [...document.querySelectorAll('header > *')]
    .filter((e) => e.getBoundingClientRect().width > 0)
    .map((e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.left), derecha: Math.round(r.right), t: e.textContent?.slice(0, 20) } })
    .filter((r) => r.x < 0 || r.derecha > window.innerWidth))
  expect(fuera).toEqual([])
})
