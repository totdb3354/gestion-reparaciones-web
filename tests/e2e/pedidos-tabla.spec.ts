import { expect, test, type Page } from '@playwright/test'
import { credenciales } from './credenciales.ts'

// pedidos-tabla.spec.ts (0.9.32, spec «Pedidos como la hoja»): el técnico no tiene «Pedidos» en Teléfonos (ni en la columna, ni por
// URL, ni por la API) y el supertécnico ve la hoja con sus siete columnas y puede poner un IMEI recomendado en una fila viva sin IMEI.
// Desde la spec 2026-11-25 el IMEI se pone en la propia celda (no hay diálogo «Poner el IMEI»): la prueba abre la celda, despliega
// «Ver recomendados», elige uno y, al final, lo quita con Enter sobre el campo vacío.
// Esa prueba ESCRIBE un IMEI y lo QUITA al terminar (también si falla a mitad o se pasa de tiempo): la limpieza está en un
// `afterEach` (que corre incluso tras un timeout), va por la API con el token de la sesión y un contexto de peticiones propio
// (sin depender de la página ni de los fixtures de la prueba) y se comprueba que respondió 2xx. No apunta ningún IMEI,
// pedido ni cliente en el código: todo se lee de la pantalla.
// Como todas las E2E, solo contra PREPRODUCCIÓN: se niega a seguir sin el letrero.
const LETRERO_PRE = 'PREPRODUCCIÓN · datos de prueba'
const COLUMNAS = ['Fecha', 'Plataforma', 'SKU', 'IMEI', 'Pedido', 'Enviado', 'Fecha compra']

async function entrar(page: Page, usuario: string, clave: string) {
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(usuario)
  await page.getByPlaceholder('Contraseña').fill(clave)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page.getByText('FSGR:')).toBeVisible()
  expect(await page.getByText(LETRERO_PRE).isVisible(), `solo corre contra PREPRODUCCIÓN (letrero «${LETRERO_PRE}»)`).toBe(true)
}

/** Llamada a la API con el token de la sesión de la página (misma origin que la app; patrón de roles-stock.spec.ts). */
async function llamar(page: Page, metodo: string, ruta: string, cuerpo?: unknown): Promise<number> {
  return page.evaluate(async ([m, r, c]) => {
    const sesion = JSON.parse(localStorage.getItem('fsgr.sesion') ?? '{}') as { token?: string }
    const cabeceras: Record<string, string> = { Authorization: `Bearer ${sesion.token}` }
    if (c) cabeceras['Content-Type'] = 'application/json'
    return (await fetch(r as string, { method: m as string, headers: cabeceras, body: (c as string | undefined) ?? undefined })).status
  }, [metodo, ruta, cuerpo === undefined ? undefined : JSON.stringify(cuerpo)] as const)
}

/** La página no se desplaza a los lados (solo lectura): con el panel abierto, además, «Cerrar» (del panel) y la cabecera «Fecha» (la
 *  primera columna) están enteros dentro de la ventana. Dice qué se sale y por cuántos píxeles. */
async function sinDesbordar(page: Page, donde: string, conPanel = false) {
  // Como texto: el tsconfig de las E2E no trae los tipos del DOM.
  const m = await page.evaluate(`(() => {
    const caja = (el) => { const b = el && el.getBoundingClientRect(); return b ? { x: b.x, r: b.right } : null }
    const panel = document.querySelector('[aria-label="Detalle del pedido"]')
    const fecha = [...document.querySelectorAll('thead th')].find((t) => t.textContent.trim().startsWith('Fecha') && !t.textContent.trim().startsWith('Fecha compra'))
    const cerrar = [...(panel ? panel.querySelectorAll('button') : [])].find((b) => b.textContent.trim() === 'Cerrar')
    return { sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, ancho: window.innerWidth, fecha: caja(fecha), cerrar: caja(cerrar) }
  })()`) as { sh: number; ch: number; sw: number; cw: number; ancho: number; fecha: { x: number; r: number } | null; cerrar: { x: number; r: number } | null }
  expect(m.sw, `${donde}: la página se desplaza a los lados, sobran ${m.sw - m.cw} px (scrollWidth ${m.sw}, clientWidth ${m.cw})`).toBeLessThanOrEqual(m.cw + 1)
  // Tampoco hacia abajo: solo se desplaza la tabla. (Un texto oculto dentro de la tabla llego a alargar el documento 69.000 px.)
  expect(m.sh, `${donde}: la página se desplaza hacia abajo, sobran ${m.sh - m.ch} px (scrollHeight ${m.sh}, clientHeight ${m.ch})`).toBeLessThanOrEqual(m.ch + 1)
  if (!conPanel) return
  for (const [nombre, c] of [['la cabecera «Fecha»', m.fecha], ['el botón «Cerrar» del panel', m.cerrar]] as const) {
    expect(c, `${donde}: no se encuentra ${nombre}`).not.toBeNull()
    expect(c!.x, `${donde}: ${nombre} se sale por la izquierda ${Math.round(-c!.x)} px`).toBeGreaterThanOrEqual(0)
    expect(c!.r, `${donde}: ${nombre} se sale por la derecha ${Math.round(c!.r - m.ancho)} px`).toBeLessThanOrEqual(m.ancho)
  }
}

test('el técnico no tiene Pedidos en Teléfonos: ni en la columna, ni por URL, ni por la API', async ({ page }) => {
  const { usuario, clave } = credenciales('TEC_USER', 'TEC_PASS')
  await entrar(page, usuario, clave)
  const columna = page.getByRole('navigation', { name: 'Sub-navegación' })
  await expect(columna.getByRole('link', { name: 'Pedidos', exact: true })).toHaveCount(0)
  await page.goto('/telefonos/pedidos')
  await expect(page.getByRole('dialog', { name: 'Error' })).toContainText('No tienes permisos para realizar esta acción.')
  await expect(page).not.toHaveURL(/\/telefonos\/pedidos/)
  expect(await llamar(page, 'GET', '/api/pedidos/filas')).toBe(403)
})

// La fila que la prueba ha tocado y el token con que limpiarla; los pone la prueba y los vacía el `afterEach`.
let pendiente: { token: string; id: string } | null = null

test.afterEach(async ({ playwright, baseURL }) => {
  if (!pendiente) return
  const { token, id } = pendiente
  pendiente = null
  // Contexto propio: el fixture `request` de la prueba puede estar ya desmontado si la prueba se pasó de tiempo.
  const contexto = await playwright.request.newContext({ baseURL })
  try {
    const r = await contexto.put(`/api/pedidos/filas/${id}/imei`, { headers: { Authorization: `Bearer ${token}` }, data: { imei: null } })
    if (!r.ok()) throw new Error(`No se pudo quitar el IMEI de la fila ${id} (HTTP ${r.status()}): hay que limpiarla a mano`)
  } finally {
    await contexto.dispose()
  }
})

test('el supertécnico ve la hoja de Pedidos y pone y quita un IMEI recomendado (la fila queda como estaba)', async ({ page }) => {
  pendiente = null
  test.setTimeout(90_000)
  const { usuario, clave } = credenciales('E2E_USER', 'E2E_PASS')
  await entrar(page, usuario, clave)
  // El token se lee ahora, con la página viva: la limpieza del `afterEach` ya no la necesita.
  const token = await page.evaluate(() => (JSON.parse(localStorage.getItem('fsgr.sesion') ?? '{}') as { token?: string }).token ?? '')
  expect(token, 'hay sesión').not.toBe('')

  // Para dejarlo todo como estaba aunque falle una comprobación: la fila que se toca se lee de la petición PUT de la propia web.
  page.on('request', (r) => {
    const m = r.method() === 'PUT' ? /\/api\/pedidos\/filas\/(\d+)\/imei$/.exec(r.url()) : null
    if (m) pendiente = { token, id: m[1] }
  })

  await page.getByRole('navigation', { name: 'Sub-navegación' }).getByRole('link', { name: 'Pedidos', exact: true }).click()
  await expect(page).toHaveURL(/\/telefonos\/pedidos$/)
  await expect(page.getByRole('heading', { name: 'Pedidos', exact: true })).toBeVisible()
  const hoja = page.getByRole('region', { name: 'Tabla de pedidos' })
  const sinPedidos = page.getByText('No hay pedidos en este periodo.')
  // Con ~2.000 filas en el último mes la primera carga de preprod puede pasar de 5 s.
  await expect(hoja.or(sinPedidos)).toBeVisible({ timeout: 30_000 })
  test.skip(await sinPedidos.isVisible(), 'no hay pedidos en el periodo por defecto: no se puede probar la hoja')
  const cabeceras = hoja.getByRole('columnheader')
  await expect(cabeceras).toHaveCount(COLUMNAS.length)
  const textos = (await cabeceras.allTextContents()).map((t) => t.trim())
  COLUMNAS.forEach((c, i) => expect(textos[i], `cabecera ${i + 1}`).toBe(c))
  await sinDesbordar(page, 'con la tabla cargada y el panel cerrado')

  // El filtro de «Enviado» distingue la etiqueta generada (el móvil sigue en el almacén) de lo enviado (etiqueta impresa).
  await page.getByRole('button', { name: /^Filtrar Enviado/ }).click()
  for (const n of ['Pendientes', 'Sale hoy', 'Con retraso', 'Falta por enviar', 'Etiqueta generada', 'Enviados', 'Ya no están en ShippyPro', 'Cancelado', 'Histórico de la hoja']) await expect(page.getByRole('checkbox', { name: new RegExp('^' + n) })).toBeVisible()
  await page.keyboard.press('Escape')

  // Las filas pendientes (la web marca cada fila con `data-estado`) con el IMEI pulsable y sin poner: así la prueba nunca
  // escribe en una fila ya enviada.
  const filas = hoja.locator('tbody tr')
  // Sin marca (ni «Cancelado»): una fila marcada no espera IMEI. Las reservadas ya no dicen «pulsa para poner…» (enseñan su reserva).
  const sinImei = hoja.locator('tbody tr[data-estado="PENDIENTE"]')
    .filter({ has: page.locator('td[data-imei] button:not([disabled])', { hasText: 'pulsa para poner el IMEI…' }) })
    .filter({ hasNot: page.locator('[data-marca]') })
    .filter({ hasNotText: 'Cancelado' })
  const cuantas = await sinImei.count()
  test.skip(cuantas === 0, 'no hay ninguna fila viva pendiente sin IMEI en Pedidos en el último mes: no se puede probar el IMEI recomendado')
  // Las filas se recuerdan por el texto de su «Pedido» (solo en variables) y su orden entre las filas con ese mismo pedido, no por
  // su posición en la tabla: si llegan o se quitan filas, se vuelven a localizar igual.
  const candidatas = await sinImei.evaluateAll((trs) => trs.slice(0, 8).map((tr) => {
    const t = tr as unknown as { cells: ArrayLike<{ textContent: string | null }>; parentElement: { children: ArrayLike<unknown> } }
    const texto = (x: unknown) => ((x as typeof t).cells[4]?.textContent ?? '').trim()
    const mismas = Array.from(t.parentElement.children).filter((x) => texto(x) === texto(tr))
    return [texto(tr), mismas.indexOf(tr)] as [string, number]
  }))
  const escapar = (c: string) => c.replace(/[.*+?^$|()[\]{}\\]/g, '\\$&')
  const celdaPedido = (c: string) => new RegExp('^\\s*' + escapar(c) + '\\s*$')
  let [pedido, orden] = candidatas[0]
  const localizarCelda = () => filas.filter({ has: page.locator('td:nth-child(5)', { hasText: celdaPedido(pedido) }) }).nth(orden).getByRole('cell').nth(3)

  // Desde la spec 2026-11-25 §1 ya no hay diálogo «Poner el IMEI»: al pulsar la celda, la propia celda es el campo («IMEI») con el ▾
  // «Ver recomendados», que abre la lista «Recomendados». No todas las filas tienen un móvil recomendado en stock (un SKU sin
  // existencias no lo tiene): se prueba con las primeras hasta dar con una que sí. Se elige uno que no sea «reservado para este pedido»
  // (las candidatas no tienen reserva, pero así quitarlo al final nunca suelta una reserva).
  const campo = hoja.getByRole('textbox', { name: 'IMEI' })
  const lista = page.getByRole('dialog', { name: 'Recomendados' })
  const recomendado = lista.getByRole('button').filter({ hasText: /\d{15}/ }).filter({ hasNot: page.locator('[data-reservado]') }).first()
  const sinRecomendados = lista.getByText(/No hay ningún móvil|No se pudieron cargar/)
  let hay = false
  for (const candidata of candidatas) {
    [pedido, orden] = candidata
    await localizarCelda().getByRole('button').click()
    await expect(campo).toBeVisible()
    await localizarCelda().getByRole('button', { name: 'Ver recomendados' }).click()
    await expect(lista).toBeVisible()
    await expect(recomendado.or(sinRecomendados).first()).toBeVisible({ timeout: 15_000 })
    hay = await recomendado.isVisible()
    if (hay) break
    // El primer Escape cierra la lista (y no la celda); el segundo, la celda.
    await page.keyboard.press('Escape')
    await expect(lista).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(campo).toBeHidden()
  }
  test.skip(!hay, `ninguna de las ${candidatas.length} primeras filas vivas sin IMEI tiene móviles recomendados en stock`)
  const imei = (await recomendado.getByText(/^\d{15}$/).textContent())?.trim() ?? ''
  expect(imei).toMatch(/^\d{15}$/)
  await recomendado.click()
  // Elegir un recomendado lo guarda y cierra la celda.
  await expect(lista).toBeHidden()
  await expect(campo).toBeHidden()
  await expect(localizarCelda()).toContainText(imei)
  expect(pendiente, 'la web puso el IMEI con un PUT').not.toBeNull()
  console.log(`fila ${(pendiente as { id: string } | null)?.id}: puesto el recomendado …${imei.slice(-4)}`)

  // El panel de la fila (al pulsar la celda «Pedido») enseña el cambio recién hecho; se cierra antes de quitar el IMEI.
  await filas.filter({ has: page.locator('td:nth-child(5)', { hasText: celdaPedido(pedido) }) }).nth(orden).getByRole('cell').nth(4).click()
  const detalle = page.getByRole('region', { name: 'Detalle del pedido' })
  await expect(detalle).toBeVisible()
  await expect(detalle).toContainText(`puso ${imei}`)
  await sinDesbordar(page, 'con el panel «Detalle del pedido» abierto', true)
  await detalle.getByRole('button', { name: 'Cerrar' }).click()
  await expect(detalle).toBeHidden()
  await sinDesbordar(page, 'al cerrar el panel')

  // Lo quita desde la propia pantalla: el campo se abre vacío y Enter con el campo vacío quita el IMEI (ya no hay botón «Quitar el IMEI»).
  await localizarCelda().getByRole('button').click()
  await expect(campo).toBeVisible()
  await expect(campo).toHaveValue('')
  await campo.press('Enter')
  await expect(campo).toBeHidden()
  await expect(localizarCelda()).toContainText('pulsa para poner el IMEI…')
  await expect(localizarCelda()).not.toContainText(imei)
  pendiente = null
})
