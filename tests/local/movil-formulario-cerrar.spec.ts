import { expect, test, type Locator, type Page } from '@playwright/test'
import { prepararApiFalsa } from './apiFalsa'
import { FORMULARIO, RUTA_FORMULARIO } from './formularioFalso'
import { PENDIENTES } from './pendientesFalsos'

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

// Copia de los datos falsos con la batería del modelo «13» sin stock, para que salga «Solicitar pieza».
const BATERIA_SIN_STOCK = {
  ...FORMULARIO,
  agrupados: { ...FORMULARIO.agrupados, bat: FORMULARIO.agrupados.bat.map((s) => (s.tipo === 'bati13' ? { ...s, stock: 0 } : s)) },
}

const caja = async (l: Locator) => (await l.boundingBox())!
type Caja = Awaited<ReturnType<typeof caja>>
const sePisan = (a: Caja, b: Caja) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

async function abrirDescripcion(page: Page) {
  await page.goto(RUTA_FORMULARIO)
  await page.getByTestId('alternar-bat').click()
  await page.getByRole('button', { name: /^Solicitar pieza/ }).click()
  await page.getByRole('button', { name: 'Confirmar: solicitar pieza' }).click()
  await page.getByRole('button', { name: 'Editar descripción de solicitud de Batería' }).click()
  const ventana = page.getByRole('dialog', { name: 'Editar descripción de solicitud' })
  // La ventana entra con animación: medir a medias da tamaños escalados (43,7 px en vez de 44).
  await ventana.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  return ventana
}

test.describe('La ✕ del formulario y de sus ventanas en el móvil (1.20.2)', () => {
  test('«Editar descripción de solicitud»: título y ✕ de 44 px, foco en el cuadro de texto y la ✕ solo cierra esa ventana', async ({ page }) => {
    await prepararApiFalsa(page, { sesion: 'tecnico', pendientes: PENDIENTES, formulario: BATERIA_SIN_STOCK })
    const ventana = await abrirDescripcion(page)
    const cerrar = ventana.getByRole('button', { name: 'Cerrar', exact: true })
    const titulo = ventana.getByText('Descripción de la solicitud', { exact: true })
    const texto = ventana.getByRole('textbox')
    await expect(titulo).toBeVisible()
    await expect(texto).toBeFocused()
    const [x, t, a] = [await caja(cerrar), await caja(titulo), await caja(texto)]
    expect(x.width).toBeGreaterThanOrEqual(44)
    expect(x.height).toBeGreaterThanOrEqual(44)
    expect(x.x + x.width).toBeLessThanOrEqual(390)
    expect(sePisan(x, t)).toBe(false)
    expect(sePisan(x, a)).toBe(false)
    expect(await ventana.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
    await page.screenshot({ path: process.env.CAPTURA_MOVIL_DESCRIPCION ?? 'test-results/descripcion-solicitud.png' })
    await cerrar.tap()
    await expect(ventana).toHaveCount(0)
    await expect(page.getByTestId('formulario-movil')).toBeVisible()
  })

  test('con poca altura la cabecera de la descripción sigue arriba al desplazar y el cuadro de texto no se aplasta', async ({ page }) => {
    await prepararApiFalsa(page, { sesion: 'tecnico', pendientes: PENDIENTES, formulario: BATERIA_SIN_STOCK })
    const ventana = await abrirDescripcion(page)
    await page.setViewportSize({ width: 390, height: 220 })
    // El alto en dvh no cambia en el mismo instante que la ventana del navegador.
    await expect.poll(() => ventana.evaluate((el) => el.clientHeight)).toBe(220)
    expect((await caja(ventana.getByRole('textbox'))).height).toBeGreaterThanOrEqual(100)
    expect(await ventana.evaluate((el) => { el.scrollTop = el.scrollHeight; return el.scrollTop })).toBeGreaterThan(0)
    expect((await caja(ventana.getByRole('button', { name: 'Cerrar', exact: true }))).y).toBeLessThan(8)
  })

  test('en el formulario, «Cerrar formulario» sigue arriba y mide 44×44 tras desplazar hasta el final', async ({ page }) => {
    await prepararApiFalsa(page, { sesion: 'tecnico', pendientes: PENDIENTES, formulario: FORMULARIO })
    await page.goto(RUTA_FORMULARIO)
    for (const prefijo of ['bat', 'cha', 'lcd', 'cam']) await page.getByTestId(`alternar-${prefijo}`).click()
    const desplazado = await page.getByTestId('formulario-cuerpo').evaluate((el) => { el.scrollTop = el.scrollHeight; return el.scrollTop })
    expect(desplazado).toBeGreaterThan(0)
    const x = await caja(page.getByRole('button', { name: 'Cerrar formulario' }))
    expect(x.y).toBeLessThan(60)
    expect([x.width, x.height]).toEqual([44, 44])
  })
})
