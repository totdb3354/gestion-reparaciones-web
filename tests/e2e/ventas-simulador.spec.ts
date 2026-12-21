import { expect, test, type Page } from '@playwright/test'
import { credenciales } from './credenciales.ts'

// ventas-simulador.spec.ts (Simulador fase 2, entrega 1): la vista de bloques por pedido de venta y el volcado a la hoja, contra
// PREPRODUCCIÓN apuntada a una COPIA del Simulador. Usa los pedidos de prueba PRUEBA-ERP-1/2/3 añadidos a mano en la copia (el 3 es
// del cliente de reventa, excluido). Como todas las E2E, solo contra preprod: se niega a seguir sin el letrero.
const LETRERO_PRE = 'PREPRODUCCIÓN · datos de prueba'

type Fila = { idFila: number; sku: string | null; imei: string | null; imeiReservado: string | null; pedido: string | null; marca: string | null }
type Linea = { fila: Fila; nota: string | null; ok: boolean; pendiente: boolean; intentos: number; ultimoError: string | null;
  conflictoColumna: string | null; conflictoHoja: string | null; conflictoErp: string | null; errorVolcado: boolean }
type Pedido = { orderId: string; cliente: string; origen: string; facturado: boolean; enEspera: boolean; lineas: Linea[];
  complementos: { sku: string }[] }
type Lista = { estado: { escribir: boolean; ultimaLectura: string | null; ultimaPasadaBuena: string | null; ultimoError: string | null;
  pendientes: number }; pedidos: Pedido[] }

async function llamar<T>(page: Page, metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  return page.evaluate(async ([m, r, c]) => {
    const sesion = JSON.parse(localStorage.getItem('fsgr.sesion') ?? '{}') as { token?: string }
    const headers: Record<string, string> = { Authorization: `Bearer ${sesion.token}` }
    if (c !== undefined) { headers['Content-Type'] = 'application/json'; headers['Idempotency-Key'] = crypto.randomUUID() }
    const res = await fetch(r as string, { method: m as string, headers, body: c === undefined ? undefined : JSON.stringify(c) })
    const texto = await res.text()
    if (!res.ok) throw new Error(`${m} ${r} respondió ${res.status}: ${texto.slice(0, 300)}`)
    return texto ? JSON.parse(texto) : null
  }, [metodo, ruta, cuerpo] as const) as Promise<T>
}

const lista = (page: Page) => llamar<Lista>(page, 'GET', '/api/ventas/simulador/pedidos?cerrados=false')

function resumen(p: Pedido) {
  return `${p.orderId} [${p.origen}${p.enEspera ? ', EN ESPERA' : ''}] ` + p.lineas.map((l) =>
    `#${l.fila.idFila} ${l.fila.sku} imei=${l.fila.imei ?? '-'} res=${l.fila.imeiReservado ?? '-'} nota=${l.nota ?? '-'} ok=${l.ok}` +
    ` pend=${l.pendiente} int=${l.intentos}${l.ultimoError ? ` err=${l.ultimoError}` : ''}` +
    `${l.conflictoColumna ? ` CONFLICTO ${l.conflictoColumna} hoja=${l.conflictoHoja} erp=${l.conflictoErp}` : ''}`).join(' | ') +
    ` · compl=${p.complementos.map((c) => c.sku).join(',')}`
}

async function entrar(page: Page) {
  const { usuario, clave } = credenciales('E2E_USER', 'E2E_PASS')
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(usuario)
  await page.getByPlaceholder('Contraseña').fill(clave)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page.getByText('FSGR:')).toBeVisible()
  expect(await page.getByText(LETRERO_PRE).isVisible(), `solo corre contra PREPRODUCCIÓN (letrero «${LETRERO_PRE}»)`).toBe(true)
}

function linea(l: Lista, orderId: string, sku: string, n = 0): Linea {
  const p = l.pedidos.find((x) => x.orderId === orderId)
  const ls = p?.lineas.filter((x) => x.fila.sku === sku) ?? []
  if (!ls[n]) throw new Error(`No está la línea ${n + 1} de ${sku} en ${orderId}`)
  return ls[n]
}

/** Espera a que el escritor confirme la línea (pendiente false tras haberla releído en la hoja). */
async function esperarVolcada(page: Page, idFila: number, que: (l: Linea) => boolean, segundos = 150): Promise<Linea> {
  const fin = Date.now() + segundos * 1000
  let ultima: Linea | undefined
  while (Date.now() < fin) {
    const l = await lista(page)
    ultima = l.pedidos.flatMap((p) => p.lineas).find((x) => x.fila.idFila === idFila)
    if (ultima && !ultima.pendiente && que(ultima)) return ultima
    await page.waitForTimeout(5_000)
  }
  throw new Error(`La fila ${idFila} no quedó volcada en ${segundos} s: ${JSON.stringify(ultima)}`)
}

test('Sonda: solo lectura, estado del volcado y de los pedidos abiertos', async ({ page }) => {
  await entrar(page)
  const l = await lista(page)
  console.log(`Sonda estado ${JSON.stringify(l.estado)}`)
  for (const p of l.pedidos) console.log(`Sonda ${resumen(p)}`)
})

test('R8: con ventas.simulador.escribir apagado, vista de la 1.5.5 y sin escrituras (escribir ya en false en el compose)', async ({ page }) => {
  test.setTimeout(180_000)
  await entrar(page)
  const l = await lista(page)
  console.log(`R8 estado ${JSON.stringify(l.estado)}`)
  expect(l.estado.escribir).toBe(false)
  const libre = linea(l, 'PRUEBA-ERP-2', 'i16256BlancoA')
  await expect(llamar(page, 'PUT', `/api/ventas/simulador/lineas/${libre.fila.idFila}/nota`, { nota: 'no debe' })).rejects.toThrow(/409/)
  await page.goto('/telefonos/pedidos')
  await page.getByRole('group', { name: 'Vista' }).getByRole('button', { name: /^Simulador/ }).click({ timeout: 60_000 })
  await page.waitForTimeout(3_000)
  await expect(page.getByText(/cola de volcado/)).toHaveCount(0)
  await expect(page.getByText('Ver cerrados')).toHaveCount(0)
  await page.screenshot({ path: 'test-results/ventas-r8-apagado.png', fullPage: true })
})

test('Limpieza: R8b (vuelven los bloques) y se quitan los IMEIs picados en los pedidos de prueba', async ({ page }) => {
  test.setTimeout(400_000)
  await entrar(page)
  const l = await lista(page)
  expect(l.estado.escribir).toBe(true)
  await page.goto('/telefonos/pedidos')
  await page.getByRole('group', { name: 'Vista' }).getByRole('button', { name: /^Simulador/ }).click({ timeout: 60_000 })
  await expect(page.getByText(/cola de volcado/).first()).toBeVisible({ timeout: 60_000 })
  console.log('R8b OK: vuelven los bloques')
  const abierta = linea(l, 'PRUEBA-ERP-2', 'i15Proesim256AzulA')
  const cerrados = await llamar<Lista>(page, 'GET', '/api/ventas/simulador/pedidos?cerrados=true')
  const cerrada = linea(cerrados, 'PRUEBA-ERP-1', 'i15Proesim256AzulA')
  const imeis = [abierta.fila.imei, cerrada.fila.imei].filter((x): x is string => !!x)
  if (abierta.fila.imei) {
    await llamar(page, 'PUT', `/api/pedidos/filas/${abierta.fila.idFila}/imei`, { imei: null, imeiAnterior: abierta.fila.imei })
    const fin = await esperarVolcada(page, abierta.fila.idFila, (y) => y.fila.imei === null, 150)
    console.log(`Limpieza #${abierta.fila.idFila}: imei=${fin.fila.imei} pend=${fin.pendiente} err=${fin.ultimoError}`)
  }
  if (cerrada.fila.imei) {
    try {
      await llamar(page, 'PUT', `/api/pedidos/filas/${cerrada.fila.idFila}/imei`, { imei: null, imeiAnterior: cerrada.fila.imei })
      console.log(`Limpieza #${cerrada.fila.idFila} (facturado): IMEI quitado`)
    } catch (e) {
      console.log(`Limpieza #${cerrada.fila.idFila} (facturado): rechazado: ${(e as Error).message.slice(0, 200)}`)
    }
  }
  await page.waitForTimeout(30_000)
  for (const i of imeis) console.log(`Limpieza stock ${i}: ${JSON.stringify(await llamar(page, 'GET', `/api/stock-telefonos/buscar?imei=${i}`)).slice(0, 300)}`)
  const despues = await lista(page)
  console.log(`Limpieza estado ${JSON.stringify(despues.estado)}`)
  for (const p of despues.pedidos) console.log(`Limpieza ${resumen(p)}`)
  const c2 = await llamar<Lista>(page, 'GET', '/api/ventas/simulador/pedidos?cerrados=true')
  for (const p of c2.pedidos.filter((x) => x.orderId.startsWith('PRUEBA'))) console.log(`Limpieza cerrado ${resumen(p)}`)
})

test('R2 y R3: picar un IMEI y poner una nota se vuelcan a la copia', async ({ page }) => {
  test.setTimeout(400_000)
  await entrar(page)
  const antes = await lista(page)
  const picar = linea(antes, 'PRUEBA-ERP-1', 'i15Proesim256AzulA')
  const conNota = linea(antes, 'PRUEBA-ERP-1', 'i16256BlancoA', 0)
  const imei = picar.fila.imeiReservado
  test.skip(!imei, 'La línea de i15Proesim256AzulA de PRUEBA-ERP-1 no tiene IMEI reservado')
  const t0 = Date.now()
  await llamar(page, 'PUT', `/api/pedidos/filas/${picar.fila.idFila}/imei`, { imei, imeiAnterior: picar.fila.imei ?? '' })
  await llamar(page, 'PUT', `/api/ventas/simulador/lineas/${conNota.fila.idFila}/nota`, { nota: 'Llega 29' })
  const r2 = await esperarVolcada(page, picar.fila.idFila, (l) => l.fila.imei === imei)
  console.log(`R2 volcada en ${Math.round((Date.now() - t0) / 1000)} s: ${JSON.stringify(r2)}`)
  const r3 = await esperarVolcada(page, conNota.fila.idFila, (l) => l.nota === 'Llega 29')
  console.log(`R3 volcada en ${Math.round((Date.now() - t0) / 1000)} s: ${JSON.stringify(r3)}`)
  expect(r3.fila.imei).toBeNull()
  const l = await lista(page)
  console.log(`ESTADO ${JSON.stringify(l.estado)}`)
  for (const p of l.pedidos.filter((x) => x.orderId.startsWith('PRUEBA-ERP-'))) console.log(`PEDIDO ${resumen(p)}`)
  await page.goto('/telefonos/pedidos')
  await page.getByRole('group', { name: 'Vista' }).getByRole('button', { name: /^Simulador/ }).click({ timeout: 60_000 })
  await expect(page.getByText('Llega 29')).toBeVisible({ timeout: 30_000 })
  await page.screenshot({ path: 'test-results/ventas-r2-r3.png', fullPage: true })
})

test('R4 y R11: el OK se vuelca; quitar el IMEI quita también el OK; se deja picado y con OK otra vez', async ({ page }) => {
  test.setTimeout(600_000)
  await entrar(page)
  const l0 = linea(await lista(page), 'PRUEBA-ERP-1', 'i15Proesim256AzulA')
  const imei = l0.fila.imei
  test.skip(!imei, 'La línea de i15Proesim256AzulA de PRUEBA-ERP-1 no tiene IMEI (pasar antes R2)')
  const id = l0.fila.idFila
  await llamar(page, 'PUT', `/api/ventas/simulador/lineas/${id}/ok`, { ok: true })
  const r4 = await esperarVolcada(page, id, (l) => l.ok)
  console.log(`R4 OK volcado: ok=${r4.ok} okEn=${JSON.stringify((r4 as unknown as { okEn: string }).okEn)} err=${r4.ultimoError}`)
  // R11: quitar el IMEI
  await llamar(page, 'PUT', `/api/pedidos/filas/${id}/imei`, { imei: null, imeiAnterior: imei })
  const r11 = await esperarVolcada(page, id, (l) => l.fila.imei === null)
  console.log(`R11 sin IMEI: ok=${r11.ok} nota=${r11.nota} err=${r11.ultimoError}`)
  expect(r11.ok).toBe(false)
  // Se deja como estaba tras R4 (picado y con OK) para los casos a mano.
  await llamar(page, 'PUT', `/api/pedidos/filas/${id}/imei`, { imei, imeiAnterior: '' })
  await esperarVolcada(page, id, (l) => l.fila.imei === imei)
  await llamar(page, 'PUT', `/api/ventas/simulador/lineas/${id}/ok`, { ok: true })
  const fin = await esperarVolcada(page, id, (l) => l.ok && l.fila.imei === imei)
  console.log(`FIN picado y con OK: ${fin.fila.imei} ok=${fin.ok} conflicto=${fin.conflictoColumna}`)
})

test('R7: en espera suelta las reservas y al quitarla se vuelve a poder reservar', async ({ page }) => {
  // La espera marca las líneas sin IMEI (ESPERA_STOCK); la reserva la suelta la siguiente pasada de reservas (~10 min).
  test.setTimeout(1_800_000)
  await entrar(page)
  const pedido = async () => (await lista(page)).pedidos.find((p) => p.orderId === 'PRUEBA-ERP-2')!
  const antes = await pedido()
  console.log(`ANTES ${resumen(antes)}`)
  const conEspera = antes.enEspera ? antes
    : await llamar<Pedido>(page, 'PUT', '/api/ventas/simulador/pedidos/PRUEBA-ERP-2/espera', { espera: true })
  expect(conEspera.enEspera).toBe(true)
  const marcas = (p: Pedido) => p.lineas.map((x) => `${x.fila.idFila}:${x.fila.marca}`).join(',')
  console.log(`EN ESPERA ${resumen(conEspera)} · marcas ${marcas(conEspera)}`)
  const t0 = Date.now()
  let p = conEspera
  while (p.lineas.some((x) => x.fila.imeiReservado) && Date.now() - t0 < 12 * 60_000) { await page.waitForTimeout(20_000); p = await pedido() }
  console.log(`RESERVAS SUELTAS tras ${Math.round((Date.now() - t0) / 1000)} s: ${resumen(p)}`)
  expect(p.lineas.every((x) => !x.fila.imeiReservado)).toBe(true)
  await page.goto('/telefonos/pedidos')
  await page.getByRole('group', { name: 'Vista' }).getByRole('button', { name: /^Simulador/ }).click({ timeout: 60_000 })
  await expect(page.getByText('PRUEBA-ERP-2').first()).toBeVisible({ timeout: 30_000 })
  await page.screenshot({ path: 'test-results/ventas-r7-espera.png', fullPage: true })
  const sinEspera = await llamar<Pedido>(page, 'PUT', '/api/ventas/simulador/pedidos/PRUEBA-ERP-2/espera', { espera: false })
  console.log(`SIN ESPERA ${resumen(sinEspera)} · marcas ${marcas(sinEspera)}`)
  expect(sinEspera.enEspera).toBe(false)
  const t1 = Date.now()
  p = sinEspera
  while (!p.lineas.some((x) => x.fila.imeiReservado) && Date.now() - t1 < 12 * 60_000) { await page.waitForTimeout(20_000); p = await pedido() }
  console.log(`TRAS QUITAR LA ESPERA (${Math.round((Date.now() - t1) / 1000)} s): ${resumen(p)}`)
})

test('R5, R12 y R10: tras cambiar la copia a mano (L de la nota, M del OK, L del IMEI borrada; IMEI en la fila de reventa)', async ({ page }) => {
  // A mano en la copia (Claude web): fila 64244 L «Llega 29» → «Llega 30»; 64246 M «OK» → vacía; 64245 L (IMEI del R9) → vacía;
  // 64250 (reventa, abierta, fuera del ERP) L = ese mismo IMEI.
  test.setTimeout(1_200_000)
  await entrar(page)
  const l0 = await lista(page)
  const nota = linea(l0, 'PRUEBA-ERP-1', 'i16256BlancoA', 0)
  const borrada = linea(l0, 'PRUEBA-ERP-1', 'i16256BlancoA', 1)
  const conOk = linea(l0, 'PRUEBA-ERP-1', 'i15Proesim256AzulA')
  const libre = linea(l0, 'PRUEBA-ERP-2', 'i16256BlancoA')
  const imeiX = borrada.fila.imei ?? borrada.conflictoErp
  expect(imeiX, 'la 2.ª i16256BlancoA de PRUEBA-ERP-1 debe tener el IMEI del R9').toMatch(/^\d{15}$/)
  const ids = [nota.fila.idFila, borrada.fila.idFila, conOk.fila.idFila]
  const t0 = Date.now()
  let l = l0
  const de = (x: Lista, id: number) => x.pedidos.flatMap((p) => p.lineas).find((y) => y.fila.idFila === id)!
  while (ids.some((id) => !de(l, id).conflictoColumna) && Date.now() - t0 < 12 * 60_000) { await page.waitForTimeout(20_000); l = await lista(page) }
  for (const id of ids) { const y = de(l, id); console.log(`CONFLICTO #${id}: col=${y.conflictoColumna} hoja=«${y.conflictoHoja}» erp=«${y.conflictoErp}»`) }
  expect(de(l, nota.fila.idFila).conflictoColumna).toBe('L')
  expect(de(l, conOk.fila.idFila).conflictoColumna).toBe('M')
  expect(de(l, borrada.fila.idFila).conflictoColumna).toBe('L')
  await page.goto('/telefonos/pedidos')
  await page.getByRole('group', { name: 'Vista' }).getByRole('button', { name: /^Simulador/ }).click({ timeout: 60_000 })
  await expect(page.getByText('Cambiada en el Simulador').first()).toBeVisible({ timeout: 30_000 })
  await page.screenshot({ path: 'test-results/ventas-r5-conflictos.png', fullPage: true })

  // R5: la nota, «Quedarme con lo de la hoja»; el OK, «Volver a escribir lo del ERP».
  await llamar(page, 'POST', `/api/ventas/simulador/lineas/${nota.fila.idFila}/conflicto`, { quedarse: 'HOJA' })
  const r5a = await esperarVolcada(page, nota.fila.idFila, (y) => !y.conflictoColumna)
  console.log(`R5 hoja: nota=${r5a.nota} imei=${r5a.fila.imei}`)
  expect(r5a.nota).toBe('Llega 30')
  await llamar(page, 'POST', `/api/ventas/simulador/lineas/${conOk.fila.idFila}/conflicto`, { quedarse: 'ERP' })
  const r5b = await esperarVolcada(page, conOk.fila.idFila, (y) => !y.conflictoColumna)
  console.log(`R5 ERP: ok=${r5b.ok} imei=${r5b.fila.imei} err=${r5b.ultimoError}`)
  expect(r5b.ok).toBe(true)
  // R12: la L borrada en la hoja, «Quedarme con lo de la hoja»: el móvil vuelve al stock y la línea queda por picar.
  await llamar(page, 'POST', `/api/ventas/simulador/lineas/${borrada.fila.idFila}/conflicto`, { quedarse: 'HOJA' })
  const r12 = await esperarVolcada(page, borrada.fila.idFila, (y) => !y.conflictoColumna)
  console.log(`R12: imei=${r12.fila.imei} nota=${r12.nota} ok=${r12.ok}`)
  expect(r12.fila.imei).toBeNull()
  const ficha = await llamar<unknown>(page, 'GET', `/api/stock-telefonos/buscar?imei=${imeiX}`)
  console.log(`R12 stock de ${imeiX}: ${JSON.stringify(ficha).slice(0, 400)}`)

  // R10: picar en PRUEBA-ERP-2 el IMEI que ahora está en la fila abierta de reventa: no se escribe.
  await llamar(page, 'PUT', `/api/pedidos/filas/${libre.fila.idFila}/imei`, { imei: imeiX, imeiAnterior: libre.fila.imei ?? '' })
  const t1 = Date.now()
  let r10 = de(await lista(page), libre.fila.idFila)
  while (!r10.ultimoError && Date.now() - t1 < 120_000) { await page.waitForTimeout(5_000); r10 = de(await lista(page), libre.fila.idFila) }
  console.log(`R10: imei=${r10.fila.imei} pend=${r10.pendiente} int=${r10.intentos} err=${r10.ultimoError}`)
  expect(r10.ultimoError).toBe('El IMEI ya está en otra fila del Simulador: no se escribe')
  await page.goto('/telefonos/pedidos')
  await page.getByRole('group', { name: 'Vista' }).getByRole('button', { name: /^Simulador/ }).click({ timeout: 60_000 })
  await expect(page.getByText('PRUEBA-ERP-2').first()).toBeVisible({ timeout: 30_000 })
  await page.screenshot({ path: 'test-results/ventas-r10-r12.png', fullPage: true })
  // Se quita el IMEI de PRUEBA-ERP-2 (no debe quedarse en la cola).
  await llamar(page, 'PUT', `/api/pedidos/filas/${libre.fila.idFila}/imei`, { imei: null, imeiAnterior: imeiX })
  const fin = await esperarVolcada(page, libre.fila.idFila, (y) => y.fila.imei === null, 120)
  console.log(`R10 limpio: imei=${fin.fila.imei} pend=${fin.pendiente} err=${fin.ultimoError}`)
})

test('R6a: sin permiso de Editor no escribe y lo avisa (la cuenta del ERP ya está como Lector en la copia)', async ({ page }) => {
  test.setTimeout(600_000)
  await entrar(page)
  // Un IMEI que NO esté ya en otra fila de la copia (si no, salta antes el guardián del R10 y no se llega a escribir).
  const imei = process.env.R6_IMEI ?? ''
  test.skip(!imei, 'Falta R6_IMEI: un IMEI en stock de preprod del mismo modelo que NO esté ya en ninguna fila de la copia')
  const l = linea(await lista(page), 'PRUEBA-ERP-2', 'i15Proesim256AzulA')
  console.log(`R6a antes: #${l.fila.idFila} imei=${l.fila.imei} res=${l.fila.imeiReservado} err=${l.ultimoError}`)
  console.log(`R6a stock ${imei}: ${JSON.stringify(await llamar(page, 'GET', `/api/stock-telefonos/buscar?imei=${imei}`)).slice(0, 400)}`)
  if (l.fila.imei !== imei)
    await llamar(page, 'PUT', `/api/pedidos/filas/${l.fila.idFila}/imei`, { imei, imeiAnterior: l.fila.imei ?? '' })
  const t0 = Date.now()
  let e = (await lista(page)).estado
  while (!e.ultimoError && Date.now() - t0 < 300_000) { await page.waitForTimeout(10_000); e = (await lista(page)).estado }
  console.log(`R6a ${Math.round((Date.now() - t0) / 1000)} s: ${JSON.stringify(e)}`)
  expect(e.ultimoError).toContain('no puede escribir')
  await page.goto('/telefonos/pedidos')
  await page.getByRole('group', { name: 'Vista' }).getByRole('button', { name: /^Simulador/ }).click({ timeout: 60_000 })
  await expect(page.getByText('El ERP no puede escribir en el Simulador').first()).toBeVisible({ timeout: 60_000 })
  await page.screenshot({ path: 'test-results/ventas-r6-sin-permiso.png', fullPage: true })
})

test('R6b y R4: con el permiso devuelto se vuelca sola; con la E puesta a mano PRUEBA-ERP-1 pasa a cerrados', async ({ page }) => {
  test.setTimeout(3_600_000)
  await entrar(page)
  const l = linea(await lista(page), 'PRUEBA-ERP-2', 'i15Proesim256AzulA')
  const t0 = Date.now()
  const r6 = await esperarVolcada(page, l.fila.idFila, (y) => !!y.fila.imei, 45 * 60)
  console.log(`R6b volcada a los ${Math.round((Date.now() - t0) / 1000)} s: imei=${r6.fila.imei} int=${r6.intentos} err=${r6.ultimoError}`)
  console.log(`R6b estado ${JSON.stringify((await lista(page)).estado)}`)
  const t1 = Date.now()
  let abiertos = await lista(page)
  while (abiertos.pedidos.some((p) => p.orderId === 'PRUEBA-ERP-1') && Date.now() - t1 < 12 * 60_000) { await page.waitForTimeout(20_000); abiertos = await lista(page) }
  expect(abiertos.pedidos.map((p) => p.orderId)).not.toContain('PRUEBA-ERP-1')
  const cerrados = await llamar<Lista>(page, 'GET', '/api/ventas/simulador/pedidos?cerrados=true')
  const p1 = cerrados.pedidos.find((p) => p.orderId === 'PRUEBA-ERP-1')
  console.log(`R4 en cerrados: ${p1 ? resumen(p1) : 'NO'} facturado=${p1?.facturado}`)
  expect(p1?.facturado).toBe(true)
  await expect(llamar(page, 'PUT', `/api/ventas/simulador/lineas/${p1!.lineas[0].fila.idFila}/nota`, { nota: 'no debe' })).rejects.toThrow(/409|400|facturado/)
  await page.goto('/telefonos/pedidos')
  await page.getByRole('group', { name: 'Vista' }).getByRole('button', { name: /^Simulador/ }).click({ timeout: 60_000 })
  await page.getByText('Ver cerrados').click()
  await expect(page.getByText('PRUEBA-ERP-1').first()).toBeVisible({ timeout: 30_000 })
  await page.screenshot({ path: 'test-results/ventas-r4-cerrados.png', fullPage: true })
})

test('R9: dos líneas del mismo SKU (una con nota, otra picada) no se cambian de sitio en dos lecturas', async ({ page }) => {
  // i16256BlancoA no tiene stock en preprod: se pica a mano el IMEI que el ERP tiene reservado en PRUEBA-ERP-2 (otro modelo: sale
  // con aviso de SKU, da igual para la prueba; picarlo suelta esa reserva, 1.5.2).
  test.setTimeout(1_200_000)
  await entrar(page)
  const l0 = await lista(page)
  const conNota = linea(l0, 'PRUEBA-ERP-1', 'i16256BlancoA', 0)
  const segunda = linea(l0, 'PRUEBA-ERP-1', 'i16256BlancoA', 1)
  const imei = segunda.fila.imei ?? l0.pedidos.flatMap((p) => p.lineas).map((x) => x.fila.imeiReservado).find((x) => !!x)
  test.skip(!imei, 'No hay ningún IMEI reservado en los pedidos de prueba para picar')
  if (segunda.fila.imei !== imei) {
    await llamar(page, 'PUT', `/api/pedidos/filas/${segunda.fila.idFila}/imei`, { imei, imeiAnterior: segunda.fila.imei ?? '' })
    await esperarVolcada(page, segunda.fila.idFila, (l) => l.fila.imei === imei)
  }
  const lectura0 = (await lista(page)).estado.ultimaLectura
  console.log(`R9 picado ${imei} en la 2.ª i16256BlancoA (#${segunda.fila.idFila}); lectura ${lectura0}`)
  // Dos lecturas nuevas (cada 5 min).
  let lecturas = 0
  let ultima = lectura0
  const t0 = Date.now()
  while (lecturas < 2 && Date.now() - t0 < 15 * 60_000) {
    await page.waitForTimeout(30_000)
    const e = (await lista(page)).estado.ultimaLectura
    if (e !== ultima) { lecturas++; ultima = e; console.log(`lectura nueva ${e}`) }
  }
  expect(lecturas).toBe(2)
  const l2 = await lista(page)
  const a = l2.pedidos.flatMap((p) => p.lineas).find((x) => x.fila.idFila === conNota.fila.idFila)!
  const b = l2.pedidos.flatMap((p) => p.lineas).find((x) => x.fila.idFila === segunda.fila.idFila)!
  console.log(`R9 tras 2 lecturas: ${resumen(l2.pedidos.find((p) => p.orderId === 'PRUEBA-ERP-1')!)}`)
  expect(a.nota).toBe('Llega 29')
  expect(a.fila.imei).toBeNull()
  expect(a.conflictoColumna).toBeNull()
  expect(b.fila.imei).toBe(imei)
  expect(b.conflictoColumna).toBeNull()
  expect(b.fila.marca ?? null).not.toBe('EN_REVISION')
})

test('R1: bloques de los pedidos de prueba, sin el de reventa (solo lee)', async ({ page }) => {
  test.setTimeout(120_000)
  await entrar(page)
  const l = await lista(page)
  console.log(`ESTADO ${JSON.stringify(l.estado)}`)
  const prueba = l.pedidos.filter((p) => p.orderId.startsWith('PRUEBA-ERP-'))
  for (const p of prueba) console.log(`PEDIDO ${resumen(p)}`)
  console.log(`OTROS abiertos: ${l.pedidos.length - prueba.length}`)
  expect(l.estado.escribir).toBe(true)
  expect(prueba.map((p) => p.orderId).sort()).toEqual(['PRUEBA-ERP-1', 'PRUEBA-ERP-2'])

  await page.goto('/telefonos/pedidos')
  await page.getByRole('group', { name: 'Vista' }).getByRole('button', { name: /^Simulador/ }).click({ timeout: 60_000 })
  await expect(page.getByRole('button', { name: 'Desplegar pedido PRUEBA-ERP-1' }).or(page.getByRole('button', { name: 'Plegar pedido PRUEBA-ERP-1' }))).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('PRUEBA-ERP-2').first()).toBeVisible()
  await expect(page.getByText('PRUEBA-ERP-3')).toHaveCount(0)
  await page.screenshot({ path: 'test-results/ventas-r1.png', fullPage: true })
})
