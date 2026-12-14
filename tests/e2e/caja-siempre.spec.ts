import { expect, test, type Locator, type Page } from '@playwright/test'
import { credenciales } from './credenciales.ts'

/** 1.5.4 (la caja sale siempre en la celda del IMEI): solo contra PREPROD, con sus datos (copia de producción). Solo lee: no
 *  escribe nada. Mide en un navegador de verdad lo que jsdom no puede: que la caja salga también con aviso y que, con poco sitio,
 *  ceda ella entera antes de que el aviso pierda una letra. */

async function entrar(page: Page) {
  const { usuario, clave } = credenciales('E2E_USER', 'E2E_PASS')
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(usuario)
  await page.getByPlaceholder('Contraseña').fill(clave)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page.getByText('FSGR:')).toBeVisible()
}

type Medida = { imei: string; caja: string; aviso: string; avisoCortado: boolean; anchoCaja: number; ultimaTitulo: string }

/** Lo que se usa de un elemento del navegador (las E2E compilan sin los tipos del DOM). */
type Nodo = {
  textContent: string | null; scrollWidth: number; clientWidth: number
  hasAttribute(n: string): boolean; getAttribute(n: string): string | null; getBoundingClientRect(): { width: number }
  querySelector(s: string): Nodo | null; querySelectorAll(s: string): ArrayLike<Nodo>
}

/** Las celdas con aviso y caja a la vez (lo que antes no se veía): su texto, si el aviso está cortado y el ancho de la caja. */
async function medir(tabla: Locator): Promise<Medida[]> {
  return tabla.locator('td[data-imei]').evaluateAll((celdas) =>
    (celdas as unknown as Nodo[]).flatMap((td) => {
      const caja = td.querySelector('[data-caja]')
      // El aviso es el span en negrita de las piezas (font-bold, no el «validado» ni el IMEI).
      const aviso = Array.from(td.querySelectorAll('span.font-bold')).find((s) => !s.hasAttribute('data-validado'))
      if (!caja || !aviso) return []
      const conTitulo = td.querySelector('[title]')
      return [{
        imei: (td.textContent ?? '').slice(0, 15),
        caja: caja.textContent ?? '',
        aviso: aviso.textContent ?? '',
        avisoCortado: aviso.scrollWidth > aviso.clientWidth + 1,
        anchoCaja: caja.getBoundingClientRect().width,
        ultimaTitulo: (conTitulo?.getAttribute('title') ?? '').split('\n').at(-1) ?? '',
      }]
    }))
}

for (const vista of ['Pedidos', 'Simulador'] as const) {
  test.describe(`1.5.4: la caja en la celda del IMEI (${vista}, preprod)`, () => {
    test('pantalla ancha: la caja sale también con aviso y es la última línea del title', async ({ page }) => {
      await page.setViewportSize({ width: 1600, height: 900 })
      await entrar(page)
      await page.goto('/telefonos/pedidos')
      // La 1.5.4 o una posterior (la E2E se sigue usando como regresión en las versiones siguientes).
      await expect(page.getByText(/V\.1\.(5\.([4-9]|\d{2,})|([6-9]|\d{2,})\.\d+)/)).toBeVisible()
      if (vista === 'Simulador') await page.getByRole('button', { name: /^Simulador/ }).click()
      const tabla = page.getByRole('region', { name: 'Tabla de pedidos' })
      await expect(tabla.locator('td[data-imei]').first()).toBeVisible({ timeout: 15_000 })
      const m = await medir(tabla)
      console.log(`${vista}: ${m.length} celdas con aviso y caja; ej.: ${m.slice(0, 3).map((x) => `«${x.aviso} | ${x.caja}»`).join(' ')}`)
      test.skip(m.length === 0, `${vista}: ninguna fila del periodo tiene aviso y caja a la vez; mirar a mano`)
      for (const x of m) expect(x.ultimaTitulo, `title de …${x.imei.slice(-4)}`).toBe(x.caja)
      expect(m.filter((x) => x.anchoCaja > 1).length, 'con 1600 px alguna caja debería verse').toBeGreaterThan(0)
    })

    test('pantalla estrecha: si el aviso no cabe, la caja ya ha cedido entera', async ({ page }) => {
      await page.setViewportSize({ width: 1000, height: 800 })
      await entrar(page)
      await page.goto('/telefonos/pedidos')
      if (vista === 'Simulador') await page.getByRole('button', { name: /^Simulador/ }).click()
      const tabla = page.getByRole('region', { name: 'Tabla de pedidos' })
      await expect(tabla.locator('td[data-imei]').first()).toBeVisible({ timeout: 15_000 })
      const m = await medir(tabla)
      const cortados = m.filter((x) => x.avisoCortado)
      console.log(`${vista} a 1000 px: ${m.length} celdas con aviso y caja; ${cortados.length} con el aviso cortado; ${m.filter((x) => x.anchoCaja > 1).length} con la caja visible`)
      test.skip(m.length === 0, `${vista}: ninguna fila del periodo tiene aviso y caja a la vez; mirar a mano`)
      for (const x of cortados) expect(x.anchoCaja, `…${x.imei.slice(-4)}: aviso «${x.aviso}» cortado con la caja «${x.caja}» aún visible`).toBeLessThanOrEqual(1)
    })
  })
}
