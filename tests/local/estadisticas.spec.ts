import { expect, test, type Page } from '@playwright/test'
import { esperarCarga, prepararApiFalsa } from './apiFalsa'
import { prepararEstadisticasFalsas } from './estadisticasFalsas'

// Estadísticas › Rendimiento (1.14.0) en Chromium con la API falsa (datos inventados): las cuatro pestañas a 1280 y a 390 px,
// sin desbordar de lado, y el menú según el rol. Las capturas van a CAPTURAS_ESTADISTICAS (fuera del repo); sin ella no se guardan.
// Solo local: `npx playwright test -c playwright.local.config.ts estadisticas`.

const PESTANAS = [
  { ruta: 'dia', nombre: 'Hoy / Ayer', visible: (p: Page) => p.getByRole('table', { name: 'Quién hizo qué ese día' }) },
  { ruta: 'equipo', nombre: 'Equipo', visible: (p: Page) => p.getByRole('table', { name: 'Cada técnico, frente a su objetivo' }) },
  { ruta: 'productividad', nombre: 'Productividad', visible: (p: Page) => p.getByRole('heading', { name: 'De dónde salen los puntos de cada técnico' }) },
  { ruta: 'metodo', nombre: 'Datos y método', visible: (p: Page) => p.getByRole('table', { name: 'Calibración de los puntos' }) },
] as const

const CARPETA = process.env.CAPTURAS_ESTADISTICAS

for (const ancho of [1280, 390] as const) {
  test.describe(`a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: 900 }, hasTouch: ancho < 768 })

    for (const p of PESTANAS) {
      test(`${p.nombre}: carga, sin desborde de lado y con su maquetación`, async ({ page }) => {
        await prepararApiFalsa(page)
        await prepararEstadisticasFalsas(page)
        await page.goto(`/estadisticas/${p.ruta}`)
        await esperarCarga(page)
        await expect(page.getByRole('heading', { name: 'Rendimiento del taller' })).toBeVisible()
        await expect(p.visible(page)).toBeVisible()
        await expect(page.getByRole('alert')).toHaveCount(0)

        const { ancho: scroll, visible } = await page.evaluate(() => ({ ancho: document.documentElement.scrollWidth, visible: document.documentElement.clientWidth }))
        expect(scroll, 'la página no se desplaza de lado').toBeLessThanOrEqual(visible)

        const pestanas = page.getByRole('navigation', { name: 'Pestañas de Estadísticas' })
        const desplegable = page.getByRole('combobox', { name: 'Pestaña' })
        if (ancho < 768) {
          await expect(pestanas).toBeHidden()
          await expect(desplegable).toBeVisible()
          await expect(desplegable).toHaveValue(p.ruta)
          // Las tarjetas, una debajo de otra.
          const tarjetas = page.locator('section[aria-label^="Teléfonos"], section[aria-label^="Puntos"]')
          const n = await tarjetas.count()
          if (n > 1) {
            const cajas = await Promise.all(Array.from({ length: n }, (_, i) => tarjetas.nth(i).boundingBox()))
            for (let i = 1; i < n; i++) expect(cajas[i]!.y, 'tarjetas apiladas').toBeGreaterThan(cajas[i - 1]!.y)
            expect(new Set(cajas.map((c) => Math.round(c!.x))).size, 'tarjetas a la misma columna').toBe(1)
          }
          // Las tablas se desplazan dentro de su marco: ninguna sobresale de la pantalla.
          for (const marco of await page.locator('table').locator('xpath=..').all()) {
            const caja = await marco.boundingBox()
            if (caja) expect(caja.x + caja.width, 'marco de tabla dentro de la pantalla').toBeLessThanOrEqual(visible + 1)
          }
        } else {
          await expect(pestanas).toBeVisible()
          await expect(desplegable).toBeHidden()
          await expect(pestanas.getByRole('link', { name: p.nombre })).toHaveAttribute('aria-current', 'page')
        }
        if (CARPETA) await page.screenshot({ path: `${CARPETA}/${p.ruta}-${ancho}.png`, fullPage: true })
      })
    }
  })
}

test.describe('el menú según el rol', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test('el administrador ve «Estadísticas» en la columna', async ({ page }) => {
    await prepararApiFalsa(page, { sesion: 'admin' })
    await prepararEstadisticasFalsas(page)
    await page.goto('/stock')
    await esperarCarga(page)
    const columna = page.getByRole('navigation', { name: 'Sub-navegación' })
    await expect(columna.getByText('Estadísticas', { exact: true })).toBeVisible()
    await columna.getByRole('link', { name: 'Rendimiento' }).click()
    await expect(page).toHaveURL(/\/estadisticas\/dia$/)
  })

  for (const sesion of ['tecnico', 'super'] as const) {
    test(`${sesion}: no ve «Estadísticas» y, por la dirección, vuelve a Reparaciones`, async ({ page }) => {
      await prepararApiFalsa(page, { sesion })
      await prepararEstadisticasFalsas(page)
      await page.goto('/stock')
      await esperarCarga(page)
      await expect(page.getByRole('navigation', { name: 'Sub-navegación' })).toBeVisible()
      await expect(page.getByText('Estadísticas', { exact: true })).toHaveCount(0)
      await expect(page.getByRole('link', { name: 'Rendimiento' })).toHaveCount(0)
      await page.goto('/estadisticas/equipo')
      await expect(page).toHaveURL(/\/reparaciones/)
    })
  }

  for (const [sesion, ve] of [['admin', true], ['tecnico', false]] as const) {
    test(`en el móvil, el menú ☰ de ${sesion} ${ve ? 'lleva' : 'no lleva'} a Estadísticas`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await prepararApiFalsa(page, { sesion })
      await page.goto('/stock')
      await esperarCarga(page)
      await page.getByRole('button', { name: 'Abrir el menú' }).click()
      const menu = page.getByRole('navigation', { name: 'Menú' })
      await expect(menu).toBeVisible()
      await expect(menu.getByRole('link', { name: 'Rendimiento' })).toHaveCount(ve ? 1 : 0)
    })
  }
})
