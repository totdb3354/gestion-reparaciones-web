import { expect, test, type Page } from '@playwright/test'
import { credenciales } from './credenciales.ts'

/** 1.5.5 (un C sin reparar de otro color dice también el color): solo contra PREPROD, con sus datos (copia de producción). Solo lee:
 *  no escribe nada. Busca por la API las filas cuyo aviso trae `detalle.color` y mira que su celda diga «grado: C · color: X». Si
 *  el periodo no trae ninguna, se salta con el motivo (P3 del guion lo mira a mano). Con `E2E_IMEI_C_COLOR` busca ese IMEI. */

async function entrar(page: Page) {
  const { usuario, clave } = credenciales('E2E_USER', 'E2E_PASS')
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(usuario)
  await page.getByPlaceholder('Contraseña').fill(clave)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page.getByText('FSGR:')).toBeVisible()
}

type Fila = { idFila: number; imei: string | null; imeiReservado: string | null; motivo: string | null; detalle: { dato: string | null; color?: string | null } | null }

async function filas(page: Page, query: string): Promise<Fila[]> {
  return page.evaluate(async (query) => {
    const sesion = JSON.parse(localStorage.getItem('fsgr.sesion') ?? '{}') as { token?: string }
    const r = await fetch(`/api/pedidos/filas?${query}`, { headers: { Authorization: `Bearer ${sesion.token}` } })
    if (!r.ok) throw new Error(`filas: ${r.status}`)
    return ((await r.json()) as { filas: Fila[] }).filas
  }, query)
}

for (const vista of ['Pedidos', 'Simulador'] as const) {
  test(`1.5.5: un C de otro color dice «grado: C · color: …» (${vista}, preprod)`, async ({ page }) => {
    await entrar(page)
    await page.goto('/telefonos/pedidos')
    await expect(page.getByText('V.1.5.5')).toBeVisible()
    const imei = process.env.E2E_IMEI_C_COLOR
    const q = new URLSearchParams(imei ? { buscar: imei } : {})
    if (vista === 'Simulador') q.set('vista', 'simulador')
    const conColor = (await filas(page, q.toString())).filter((f) => f.motivo === 'GRADO' && f.detalle?.color)
    console.log(`${vista}: ${conColor.length} filas con «grado: C» de otro color${conColor.length ? `; ej.: …${(conColor[0].imei ?? conColor[0].imeiReservado ?? '').slice(-4)} color ${conColor[0].detalle?.color}` : ''}`)
    test.skip(conColor.length === 0, `${vista}: ninguna fila del periodo es un C sin reparar de otro color; mirar a mano (P3)`)
    if (vista === 'Simulador') await page.getByRole('button', { name: /^Simulador/ }).click()
    for (const f of conColor.slice(0, 5)) {
      const numero = (f.imei ?? f.imeiReservado)!
      await page.getByPlaceholder(/Buscar en todo el historial/).fill(numero)
      const celda = page.getByRole('row').filter({ hasText: numero }).first().locator('td[data-imei]')
      await expect(celda).toContainText(`grado: C · color: ${f.detalle!.color}`, { timeout: 15_000 })
      await expect(celda.locator('[title]').first()).toHaveAttribute('title', new RegExp(`otro color \\(${f.detalle!.color}\\)`))
    }
  })
}
