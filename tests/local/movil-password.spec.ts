import { expect, test, type Locator, type Page } from '@playwright/test'
import { esperarCarga, prepararApiFalsa } from './apiFalsa'

// «Cambiar contraseña» en el móvil (spec 2026-12-28 «Móvil: desplegables, ✕ y contraseña») en Chromium táctil, con la API
// falsa (datos inventados). Solo local: `npx playwright test -c playwright.local.config.ts movil-password`.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

const CAMPOS = ['Contraseña actual', 'Nueva contraseña', 'Confirmar nueva contraseña']
const LARGA = 'una-frase-inventada-bastante-larga-para-el-campo'

async function abrirVentana(page: Page) {
  await prepararApiFalsa(page)
  await page.goto('/clientes')
  await esperarCarga(page)
  await page.getByRole('button', { name: /^Hola,/ }).tap()
  await page.getByRole('menuitem', { name: 'Cambiar contraseña' }).tap()
  const ventana = page.getByRole('dialog', { name: 'Cambiar contraseña' })
  await expect(ventana).toBeVisible()
  // La ventana entra con una animación de escala: se mide cuando ha acabado.
  await ventana.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  return ventana
}

async function caja(l: Locator) {
  const c = await l.boundingBox()
  expect(c).not.toBeNull()
  return c!
}

async function deDedo(l: Locator) {
  const c = await caja(l)
  expect(c.height).toBeGreaterThanOrEqual(44)
  expect(c.width).toBeGreaterThanOrEqual(44)
}

async function sinDesbordar(page: Page, ventana?: Locator) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  if (ventana) expect(await ventana.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
}

/** El ojo mide 44×44, no pisa el hueco del texto y su dibujo sigue a 18 px de ancho, a 13 px del borde (antes 12). Las tres cajas se
 *  miden en el mismo instante: la nota de la contraseña nueva llega después de escribirla y empuja el campo de debajo. */
async function ojoBien(campo: Locator) {
  await deDedo(campo.locator('..').getByRole('button'))
  const { c, o, d, finTexto } = await campo.evaluate((el) => {
    const caja = (e: Element) => { const { x, y, width, height } = e.getBoundingClientRect(); return { x, y, width, height } }
    const ojo = el.parentElement!.querySelector('button')!
    const e = getComputedStyle(el)
    const c = caja(el)
    return { c, o: caja(ojo), d: caja(ojo.querySelector('img')!), finTexto: c.x + c.width - parseFloat(e.paddingRight) - parseFloat(e.borderRightWidth) }
  })
  expect(o.x).toBeGreaterThanOrEqual(finTexto)
  expect(o.x + o.width).toBeLessThanOrEqual(c.x + c.width + 0.5)
  expect(d.width).toBe(18)
  expect(Math.abs(c.x + c.width - (d.x + d.width) - 13)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(d.y + d.height / 2 - (c.y + c.height / 2))).toBeLessThanOrEqual(0.5)
}

test('a 390×844: ✕, ojos y botones de dedo, campos a 16 px; el ojo enseña y la ✕ cierra', async ({ page }) => {
  const ventana = await abrirVentana(page)
  await expect(ventana.getByLabel('Contraseña actual', { exact: true })).toBeFocused()
  const cerrar = ventana.getByRole('button', { name: 'Cerrar' })
  await deDedo(cerrar)
  await deDedo(ventana.getByRole('button', { name: 'Cancelar' }))
  await deDedo(ventana.getByRole('button', { name: 'Guardar' }))
  for (const nombre of CAMPOS) {
    const campo = ventana.getByLabel(nombre, { exact: true })
    expect(await campo.evaluate((el) => getComputedStyle(el).fontSize)).toBe('16px')
    await campo.fill(LARGA)
    await ojoBien(campo)
  }
  await sinDesbordar(page, ventana)
  const actual = ventana.getByLabel('Contraseña actual', { exact: true })
  await ventana.getByRole('button', { name: 'Mostrar contraseña' }).first().tap()
  await expect(actual).toHaveAttribute('type', 'text')
  await cerrar.tap()
  await expect(ventana).toBeHidden()
})

test('a 390×320, desplazada al final: la barra y la ✕ siguen arriba', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 320 })
  const ventana = await abrirVentana(page)
  // Con overflow hidden el scrollTo también movería la ventana: se comprueba que el dedo puede desplazarla.
  expect(await ventana.evaluate((el) => getComputedStyle(el).overflowY)).toBe('auto')
  await ventana.evaluate((el) => el.scrollTo(0, el.scrollHeight))
  await expect.poll(() => ventana.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
  const barra = ventana.getByRole('heading', { name: 'Cambiar contraseña' }).locator('..')
  await expect.poll(async () => (await caja(barra)).y).toBe(0)
  const cerrar = ventana.getByRole('button', { name: 'Cerrar' })
  await expect(cerrar).toBeInViewport({ ratio: 1 })
  await deDedo(cerrar)
  await expect(ventana.getByRole('button', { name: 'Guardar' })).toBeInViewport({ ratio: 1 })
  await sinDesbordar(page, ventana)
  await cerrar.tap()
  await expect(ventana).toBeHidden()
})

test('en la entrada, el ojo mide 44 px sin moverse de sitio ni tapar el texto', async ({ page }) => {
  await page.route((u) => u.pathname.startsWith('/api/'), (route) => route.fulfill({ status: 404, json: {} }))
  await page.goto('/login')
  const campo = page.getByLabel('Contraseña', { exact: true })
  await campo.fill(LARGA)
  await ojoBien(campo)
  await page.getByRole('button', { name: 'Mostrar contraseña' }).tap()
  await expect(campo).toHaveAttribute('type', 'text')
  await sinDesbordar(page)
})
