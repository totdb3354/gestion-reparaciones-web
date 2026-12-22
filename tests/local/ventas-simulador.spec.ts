import { expect, test, type Locator, type Page } from '@playwright/test'
import { esperarCarga, prepararApiFalsa } from './apiFalsa'
import { PEDIDOS_FALSOS } from './pedidosFalsos'
import { CATALOGO_VENTAS, LISTA_VENTAS, PEDIDO_ERP } from './ventasFalsas'

// Simulador fase 2, entrega 2 (crear, editar, cancelar y quitar líneas de un pedido de venta) en Chromium, con la API falsa y
// pedidos inventados. Solo local: `npx playwright test -c playwright.local.config.ts local.ventas-simulador.spec`.
// Ojo: el filtro «ventas-simulador» solo no vale; también está en la ruta de la copia `web-ventas-simulador` y entran todas.
// Con CAPTURAS_VENTAS=<carpeta FUERA del repo> guarda además las capturas para el guion (el repo es público: no van aquí).

const CARPETA = process.env.CAPTURAS_VENTAS

async function capturar(page: Page, nombre: string) {
  if (!CARPETA) return
  await page.waitForTimeout(400) // que acabe la animación de entrada del menú o de la ventana
  await page.screenshot({ path: `${CARPETA}/${nombre}.png` })
}

/** Pedidos › Simulador con la fase 2 encendida: la API falsa de siempre y, encima, la de ventas (se registra después: va antes). */
async function abrirSimulador(page: Page) {
  await prepararApiFalsa(page, { pedidos: PEDIDOS_FALSOS })
  await page.route((u) => u.pathname.startsWith('/api/ventas/simulador/'), (route) => {
    const ruta = new URL(route.request().url()).pathname
    if (ruta === '/api/ventas/simulador/pedidos' && route.request().method() === 'GET') return route.fulfill({ json: LISTA_VENTAS })
    if (ruta === '/api/ventas/simulador/catalogo') return route.fulfill({ json: CATALOGO_VENTAS })
    return route.fulfill({ json: PEDIDO_ERP })
  })
  await page.goto('/telefonos/pedidos')
  await esperarCarga(page)
  await page.getByRole('group', { name: 'Vista' }).getByRole('button', { name: /^Simulador/ }).click()
  await expect(page.getByRole('region', { name: 'Pedidos de venta' })).toBeVisible()
}

async function abrirEditar(page: Page): Promise<Locator> {
  await page.getByLabel('Acciones del pedido 9106').click()
  await page.getByRole('menuitem', { name: 'Editar…' }).click()
  const dialogo = page.getByRole('dialog', { name: 'Editar pedido 9106' })
  await expect(dialogo).toBeVisible()
  return dialogo
}

/** Nada del formulario se sale de lado: ni la ventana (dentro de los 390 px), ni ella ni la tabla de líneas se desplazan. (La página
 *  de detrás no cuenta: a 390 px la vista de bloques no existe en la app, ver abajo.) */
async function sinDesbordar(_page: Page, dialogo: Locator) {
  const caja = (await dialogo.boundingBox())!
  expect(caja.x).toBeGreaterThanOrEqual(0)
  expect(caja.x + caja.width).toBeLessThanOrEqual(390)
  const tabla = dialogo.locator('table').locator('xpath=..')
  expect(await tabla.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
  expect(await dialogo.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
}

test.describe('en el móvil (390×844)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('el formulario cabe sin desplazar de lado: SKU, cantidad y ✕ a la vista', async ({ page }) => {
    // En el móvil Pedidos es la lista de tarjetas (PedidosMovil), sin la vista Simulador: hoy al formulario no se llega desde un
    // teléfono. Para ver su CSS a 390 px (`max-md:`), el JS de Pedidos se queda en el escritorio (useEsMovil → false).
    await page.addInitScript(() => {
      const original = window.matchMedia.bind(window)
      window.matchMedia = (q: string) => (q === '(width < 48rem)'
        ? { matches: false, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false } as MediaQueryList
        : original(q))
    })
    await abrirSimulador(page)
    await capturar(page, 'movil-bloques')
    const editar = await abrirEditar(page)
    await sinDesbordar(page, editar)
    for (const n of [1, 2, 3, 4, 5]) {
      await expect(editar.getByLabel(`SKU de la línea ${n}`)).toBeInViewport({ ratio: 0.5 })
    }
    await expect(editar.getByRole('button', { name: 'Quitar línea 3' })).toBeVisible()
    await capturar(page, 'movil-editar')
    await editar.getByRole('button', { name: 'Cancelar' }).click()
    await page.getByRole('button', { name: '+ Nuevo pedido' }).click()
    const nuevo = page.getByRole('dialog', { name: 'Nuevo pedido de venta' })
    await expect(nuevo).toBeVisible()
    await nuevo.getByLabel('SKU de la línea 1').fill('i13128NegroA')
    await nuevo.getByLabel('Cantidad de la línea 1').fill('2')
    await nuevo.getByRole('button', { name: '+ Añadir línea' }).click()
    await sinDesbordar(page, nuevo)
    await capturar(page, 'movil-nuevo')
  })
})

test.describe('en el escritorio (1280×900)', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test('bloques, menú, formulario y confirmaciones', async ({ page }) => {
    await abrirSimulador(page)
    await expect(page.getByText('Número cambiado de 9107 a 9108')).toBeVisible()
    await expect(page.getByText('⏳ por quitar de la hoja')).toBeVisible()
    await capturar(page, 'escritorio-bloques')
    await page.getByLabel('Acciones del pedido 9106').click()
    await expect(page.getByRole('menuitem', { name: 'Cancelar pedido…' })).toBeVisible()
    await capturar(page, 'escritorio-menu')
    await page.getByRole('menuitem', { name: 'Cancelar pedido…' }).click()
    await expect(page.getByRole('dialog', { name: 'Cancelar el pedido 9106' })).toBeVisible()
    await capturar(page, 'escritorio-cancelar')
    await page.getByRole('button', { name: 'Volver' }).click()
    await page.getByRole('button', { name: 'Quitar i13128AzulB del pedido' }).click()
    await expect(page.getByRole('dialog', { name: 'Quitar la línea' })).toBeVisible()
    await capturar(page, 'escritorio-quitar')
    await page.getByRole('dialog', { name: 'Quitar la línea' }).getByRole('button', { name: 'Cancelar' }).click()
    await abrirEditar(page)
    await capturar(page, 'escritorio-editar')
    await page.getByRole('dialog', { name: 'Editar pedido 9106' }).getByRole('button', { name: 'Cancelar' }).click()
    await page.getByRole('button', { name: '+ Nuevo pedido' }).click()
    const nuevo = page.getByRole('dialog', { name: 'Nuevo pedido de venta' })
    await nuevo.getByLabel('SKU de la línea 1').fill('i13128NegroA')
    await nuevo.getByLabel('Cantidad de la línea 1').fill('2')
    await capturar(page, 'escritorio-nuevo')
  })
})
