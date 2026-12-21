import { expect, test, type Page } from '@playwright/test'
import { esperarCarga, prepararApiFalsa } from './apiFalsa'
import { ASIGNACION_FORMULARIO, FORMULARIO, RUTA_FORMULARIO } from './formularioFalso'
import { PENDIENTES } from './pendientesFalsos'

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

/** Lo que sobra de lado en el diálogo y en el cuerpo del formulario (0 = no se desborda). */
async function desborde(page: Page) {
  return page.evaluate(() => {
    const medir = (el: Element | null) => (el ? el.scrollWidth - el.clientWidth : -1)
    return { dialogo: medir(document.querySelector('[role="dialog"]')), cuerpo: medir(document.querySelector('[data-testid="formulario-cuerpo"]')) }
  })
}

test.describe('Formulario de reparación en el móvil', () => {
  test.beforeEach(async ({ page }) => {
    await prepararApiFalsa(page, { sesion: 'tecnico', pendientes: PENDIENTES, formulario: FORMULARIO })
  })

  test('desde Pendientes, «Añadir reparación» abre la vista del móvil sin desbordar', async ({ page }) => {
    await page.goto('/reparaciones/pendientes')
    await esperarCarga(page)
    await page.getByRole('article', { name: `Asignación ${ASIGNACION_FORMULARIO.idRep}` }).getByRole('button', { name: 'Añadir reparación' }).click()
    await expect(page.getByTestId('formulario-movil')).toBeVisible()
    await expect(page.getByTestId('formulario-marco')).toHaveCount(0)
    await expect(page.getByTestId('linea-bat')).toBeVisible()
    expect(await desborde(page)).toEqual({ dialogo: 0, cuerpo: 0 })
  })

  test('abrir la batería, «+ Nueva», «+» y «✓ Guardar fila» + «✓ Confirmar» manda la fila; sale «Terminar asignación»', async ({ page }) => {
    await page.goto(RUTA_FORMULARIO)
    await page.getByTestId('alternar-bat').click()
    await page.getByRole('button', { name: 'Nueva Batería' }).click()
    await page.getByRole('button', { name: 'Sumar Batería' }).click()
    await expect(page.getByTestId('contador-bat')).toHaveText('2')
    await page.screenshot({ path: process.env.CAPTURA_MOVIL_FORMULARIO ?? 'test-results/formulario-movil-real.png' })
    const peticion = page.waitForRequest((r) => r.method() === 'POST' && /\/api\/reparaciones\/[^/]+\/filas$/.test(new URL(r.url()).pathname))
    await page.getByTestId('boton-derecho-bat').click()
    await expect(page.getByTestId('boton-derecho-bat')).toHaveText('✓ Confirmar')
    await page.getByTestId('boton-derecho-bat').click()
    await peticion
    await expect(page.getByTestId('estado-bat')).toContainText('✓ Guardada')
    await expect(page.getByTestId('zona-guardar').getByRole('button', { name: 'Terminar asignación' })).toBeVisible()
    expect(await desborde(page)).toEqual({ dialogo: 0, cuerpo: 0 })
  })

  test('los botones miden al menos 44 px y los campos de texto van a 16 px (sin zoom en el iPhone)', async ({ page }) => {
    await page.goto(RUTA_FORMULARIO)
    await page.getByTestId('alternar-bat').click()
    for (const nombre of ['Nueva Batería', 'Reutilizada Batería']) {
      const caja = await page.getByRole('button', { name: nombre }).boundingBox()
      expect(caja!.height).toBeGreaterThanOrEqual(44)
    }
    expect((await page.getByRole('combobox', { name: 'Filtrar por modelo' }).boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await page.getByRole('button', { name: '+ Añadir acción' }).click()
    const accion = page.getByRole('textbox', { name: 'Descripción de la acción 1' })
    expect(await accion.evaluate((el) => getComputedStyle(el).fontSize)).toBe('16px')
    await page.getByRole('button', { name: /Añadir observación/ }).first().click()
    const obs = page.getByRole('dialog').last().getByRole('textbox')
    expect(await obs.evaluate((el) => getComputedStyle(el).fontSize)).toBe('16px')
  })

  test('la ✕ vuelve a Pendientes', async ({ page }) => {
    await page.goto(RUTA_FORMULARIO)
    await page.getByRole('button', { name: 'Cerrar formulario' }).click()
    await expect(page).toHaveURL(/\/reparaciones\/pendientes$/)
    await expect(page.getByTestId('formulario-movil')).toHaveCount(0)
  })
})
