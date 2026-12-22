import { expect, test, type Page } from '@playwright/test'
import { credenciales } from './credenciales.ts'

// ventas-simulador.spec.ts (Simulador fase 2, entrega 1): la vista de bloques por pedido de venta y el volcado a la hoja, contra
// PREPRODUCCIÓN apuntada a una COPIA del Simulador. Usa los pedidos de prueba PRUEBA-ERP-1/2/3 añadidos a mano en la copia (el 3 es
// del cliente de reventa, excluido). Como todas las E2E, solo contra preprod: se niega a seguir sin el letrero.
// Al final, los casos de la entrega 2 (crear y editar pedidos del ERP), con sus datos por entorno.
const LETRERO_PRE = 'PREPRODUCCIÓN · datos de prueba'

type Fila = { idFila: number; sku: string | null; imei: string | null; imeiReservado: string | null; pedido: string | null; marca: string | null }
// idVFila, porCrear y porBorrar (entrega 2): solo en los pedidos creados en el ERP.
type Linea = { fila: Fila; nota: string | null; ok: boolean; pendiente: boolean; intentos: number; ultimoError: string | null;
  conflictoColumna: string | null; conflictoHoja: string | null; conflictoErp: string | null; errorVolcado: boolean;
  idVFila?: number | null; porCrear?: boolean; porBorrar?: boolean }
type Complemento = { sku: string; cantidad?: number | null; idVFila?: number | null; porCrear?: boolean }
type Pedido = { orderId: string; cliente: string; origen: string; facturado: boolean; enEspera: boolean; lineas: Linea[];
  complementos: Complemento[]; nota?: string | null; editable?: boolean; numeroCambiadoDe?: string | null }
type Lista = { estado: { escribir: boolean; ultimaLectura: string | null; ultimaPasadaBuena: string | null; ultimoError: string | null;
  pendientes: number }; pedidos: Pedido[] }

async function llamar<T>(page: Page, metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  return page.evaluate(async ([m, r, c]) => {
    const sesion = JSON.parse(localStorage.getItem('fsgr.sesion') ?? '{}') as { token?: string }
    const headers: Record<string, string> = { Authorization: `Bearer ${sesion.token}` }
    // Toda escritura lleva su clave de idempotencia, también las que no tienen cuerpo (quitar una línea, cancelar).
    if (m !== 'GET') headers['Idempotency-Key'] = crypto.randomUUID()
    if (c !== undefined) headers['Content-Type'] = 'application/json'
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
    `${l.conflictoColumna ? ` CONFLICTO ${l.conflictoColumna} hoja=${l.conflictoHoja} erp=${l.conflictoErp}` : ''}` +
    `${l.idVFila ? ` v${l.idVFila}` : ''}${l.porCrear ? ' POR-CREAR' : ''}${l.porBorrar ? ' POR-BORRAR' : ''}`).join(' | ') +
    ` · compl=${p.complementos.map((c) => `${c.sku}${c.cantidad != null ? `×${c.cantidad}` : ''}${c.idVFila ? ` v${c.idVFila}` : ''}` +
      `${c.porCrear ? ' POR-CREAR' : ''}`).join(',')}` +
    `${p.numeroCambiadoDe ? ` · número cambiado de ${p.numeroCambiadoDe}` : ''}`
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

// ------------------------------------------------------------------------------------------------ entrega 2: pedidos del ERP
//
// Casos E1, E3, E4, E5, E7 y E8 del guion privado de la entrega 2 (crear y editar). E2, E6 y la medida de la marca heredada se
// hacen a mano en la copia. Mismo entorno que los de arriba: PREPRODUCCIÓN apuntada a la COPIA del Simulador, con
// ventas.simulador.escribir encendido (salvo E8). Nada de la empresa en el repo: los datos salen del entorno.
//   VENTAS_E2_CLIENTE     cliente de prueba tal como está en la F de la copia (no el de reventa)
//   VENTAS_E2_SKU_MOVIL   SKU de móvil que el maestro conoce para el Simulador, con stock en preprod (E1 pide dos)
//   VENTAS_E2_SKU_MOVIL2  otro SKU de móvil que el maestro conoce (E3 lo añade; puede no tener stock)
//   VENTAS_E2_IMEI        (opcional) IMEI a picar en E7 si la línea no tiene reserva: en stock en preprod, del modelo de
//                         VENTAS_E2_SKU_MOVIL y en ninguna fila de la copia
// El pedido de prueba se reconoce por su nota del pedido (solo vive en el ERP, no va a la hoja): así se encuentra aunque la hoja
// le cambie el número. Cada caso se corre por separado (-g "E1:"…) en el orden del guion; «Limpieza E2» lo deshace.
const MARCA_E2 = 'E2E entrega 2'
const GLS24 = 'GLS24'
const GLS72 = 'GLS72'

type Catalogo = { moviles: string[]; complementos: string[]; clientes: string[] }
type LineaFormulario = { idVFila: number | null; sku: string; cantidad: number }
type CambioFila = { tipo: string; imeiAnterior: string | null; imeiNuevo: string | null; detalle: string | null; fecha: string }

function datosE2() {
  const cliente = process.env.VENTAS_E2_CLIENTE ?? ''
  const movil = process.env.VENTAS_E2_SKU_MOVIL ?? ''
  const movil2 = process.env.VENTAS_E2_SKU_MOVIL2 ?? ''
  test.skip(!cliente || !movil || !movil2, 'Faltan VENTAS_E2_CLIENTE, VENTAS_E2_SKU_MOVIL o VENTAS_E2_SKU_MOVIL2 en el entorno')
  return { cliente, movil, movil2 }
}

const seg = (t0: number) => Math.round((Date.now() - t0) / 1000)
const deE2 = (l: Lista) => l.pedidos.filter((p) => p.origen === 'ERP' && p.nota === MARCA_E2)
/** La hoja ya tiene lo que pide el ERP: nada por crear ni por borrar. */
const escrito = (p: Pedido) => p.lineas.every((l) => !l.porCrear && !l.porBorrar) && p.complementos.every((c) => !c.porCrear)
const vivas = (p: Pedido) => p.lineas.filter((l) => !l.porBorrar)
const delErp = (p: Pedido) => p.complementos.filter((c) => c.idVFila != null)

async function pedidoE2(page: Page): Promise<Pedido> {
  const ps = deE2(await lista(page))
  expect(ps.map((p) => p.orderId), `tiene que haber un solo pedido abierto con la nota «${MARCA_E2}» (pasar antes E1)`).toHaveLength(1)
  return ps[0]
}

/** Espera a que el pedido de prueba cumpla `que` (lo busca por su nota en cada vuelta: el número puede cambiar). */
async function esperarE2(page: Page, que: (p: Pedido) => boolean, segundos: number, caso: string): Promise<Pedido> {
  const fin = Date.now() + segundos * 1000
  let ultimo: Pedido | undefined
  while (Date.now() < fin) {
    ultimo = deE2(await lista(page))[0]
    if (ultimo && que(ultimo)) return ultimo
    await page.waitForTimeout(10_000)
  }
  throw new Error(`${caso}: no se cumplió en ${segundos} s: ${ultimo ? resumen(ultimo) : 'sin pedido de prueba'}`)
}

/** Espera a que la lectura del Simulador (cada 5 min) pase `n` veces más. */
async function lecturasNuevas(page: Page, n: number, minutos = 12): Promise<void> {
  let ultima = (await lista(page)).estado.ultimaLectura
  let vistas = 0
  const t0 = Date.now()
  while (vistas < n && Date.now() - t0 < minutos * 60_000) {
    await page.waitForTimeout(30_000)
    const e = (await lista(page)).estado.ultimaLectura
    if (e !== ultima) { vistas++; ultima = e; console.log(`lectura nueva ${e}`) }
  }
  expect(vistas, `${n} lectura(s) nuevas del Simulador en ${minutos} min`).toBe(n)
}

/** Las líneas del formulario tal como está el pedido: móviles (cantidad 1) y complementos del ERP, sin las que se están quitando. */
function formulario(p: Pedido): LineaFormulario[] {
  return [
    ...vivas(p).filter((l) => l.idVFila != null).map((l) => ({ idVFila: l.idVFila!, sku: l.fila.sku ?? '', cantidad: 1 })),
    ...delErp(p).map((c) => ({ idVFila: c.idVFila!, sku: c.sku, cantidad: c.cantidad ?? 1 })),
  ]
}

async function abrirSimulador(page: Page) {
  await page.goto('/telefonos/pedidos')
  await page.getByRole('group', { name: 'Vista' }).getByRole('button', { name: /^Simulador/ }).click({ timeout: 60_000 })
}

test('Sonda E2: solo lectura, pedidos del ERP abiertos', async ({ page }) => {
  await entrar(page)
  const l = await lista(page)
  console.log(`Sonda E2 estado ${JSON.stringify(l.estado)}`)
  for (const p of l.pedidos.filter((x) => x.origen === 'ERP')) console.log(`Sonda E2 ${p.nota === MARCA_E2 ? '[prueba] ' : ''}${resumen(p)}`)
})

test('E1: nuevo pedido (móvil × 2 y GLS24 × 1): filas escritas en la copia, sin conflictos tras la lectura y con reservas', async ({ page }) => {
  test.setTimeout(1_500_000)
  await entrar(page)
  const { cliente, movil } = datosE2()
  const l0 = await lista(page)
  expect(l0.estado.escribir).toBe(true)
  expect(deE2(l0).map((p) => p.orderId), 'ya hay un pedido de prueba abierto: pasar antes «Limpieza E2»').toEqual([])
  const cat = await llamar<Catalogo>(page, 'GET', '/api/ventas/simulador/catalogo')
  console.log(`E1 catálogo: ${cat.moviles.length} móviles (el de prueba ${cat.moviles.includes(movil) ? 'está' : 'NO está'}), ` +
    `complementos ${cat.complementos.join(',')}, ${cat.clientes.length} clientes (el de prueba ${cat.clientes.includes(cliente) ? 'está' : 'NO está'})`)
  expect(cat.complementos).toContain(GLS24)

  const t0 = Date.now()
  const creado = await llamar<Pedido>(page, 'POST', '/api/ventas/simulador/pedidos',
    { cliente, lineas: [{ idVFila: null, sku: movil, cantidad: 2 }, { idVFila: null, sku: GLS24, cantidad: 1 }] })
  // El número, antes de marcarlo: si la marca falla, queda en el log para cancelarlo a mano.
  console.log(`E1 creado el pedido ${creado.orderId} (aún sin la marca de prueba)`)
  // La marca del pedido de prueba, justo después: sin ella, «Limpieza E2» no lo encuentra.
  await llamar(page, 'PUT', `/api/ventas/simulador/pedidos/${creado.orderId}/nota`, { nota: MARCA_E2 })
  console.log(`E1 creado ${resumen(creado)}`)
  expect(creado.origen).toBe('ERP')
  expect(creado.editable).toBe(true)
  expect(creado.lineas.filter((l) => l.fila.sku === movil)).toHaveLength(2)
  expect(creado.complementos.filter((c) => c.sku === GLS24 && c.cantidad === 1 && c.idVFila != null)).toHaveLength(1)

  // Estructura: el volcador (cada 20 s) inserta las 3 filas con su marca, relee y las da por escritas.
  const enHoja = await esperarE2(page, escrito, 300, 'E1 filas escritas')
  console.log(`E1 filas escritas y confirmadas a los ${seg(t0)} s: ${resumen(enHoja)}`)
  if (enHoja.numeroCambiadoDe) console.log(`E1 OJO: número cambiado de ${enHoja.numeroCambiadoDe} a ${enHoja.orderId} (sin choque provocado)`)

  // Reservas: las pone la pasada de reservas, no el alta (≤ 10 min). Dependen del stock de preprod: si no hay, se anota y se sigue.
  const t1 = Date.now()
  let p = enHoja
  while (p.lineas.some((l) => !l.fila.imeiReservado) && Date.now() - t1 < 12 * 60_000) { await page.waitForTimeout(20_000); p = await pedidoE2(page) }
  console.log(`E1 reservas tras ${seg(t1)} s: ${p.lineas.map((l) => `#${l.fila.idFila}=${l.fila.imeiReservado ?? 'sin reserva'}`).join(', ')}`)
  expect.soft(p.lineas.filter((l) => l.fila.imeiReservado), 'las dos líneas reservan (si preprod tiene stock de ese SKU)').toHaveLength(2)

  // Tras una lectura nueva: las mismas líneas, emparejadas por su marca, sin «Cambiada en el Simulador» ni complementos de más.
  await lecturasNuevas(page, 1)
  const leido = await pedidoE2(page)
  console.log(`E1 tras la lectura: ${resumen(leido)} · B=${JSON.stringify((leido as unknown as { lineaFact: string | null }).lineaFact)}` +
    ` C=${JSON.stringify((leido as unknown as { formaPago: string | null }).formaPago)}`)
  expect(leido.lineas.map((l) => l.fila.idFila).sort()).toEqual(creado.lineas.map((l) => l.fila.idFila).sort())
  expect(leido.lineas.filter((l) => l.conflictoColumna)).toEqual([])
  expect(leido.complementos.map((c) => `${c.sku}×${c.cantidad}`)).toEqual([`${GLS24}×1`])

  await abrirSimulador(page)
  await expect(page.getByRole('button', { name: '+ Nuevo pedido' })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('region', { name: `Pedido ${leido.orderId}` })).toBeVisible({ timeout: 30_000 })
  await page.screenshot({ path: 'test-results/ventas-e1-nuevo.png', fullPage: true })
})

test('E3: editar, añadir otro móvil × 1: fila nueva escrita en la copia (antes de la GLS del pedido)', async ({ page }) => {
  test.setTimeout(600_000)
  await entrar(page)
  const { movil2 } = datosE2()
  const p0 = await pedidoE2(page)
  expect(escrito(p0), `E1 tiene que estar escrito: ${resumen(p0)}`).toBe(true)
  const antes = new Set(p0.lineas.map((l) => l.fila.idFila))
  const t0 = Date.now()
  const editado = await llamar<Pedido>(page, 'PUT', `/api/ventas/simulador/pedidos/${p0.orderId}/lineas`,
    { cliente: null, lineas: [...formulario(p0), { idVFila: null, sku: movil2, cantidad: 1 }] })
  console.log(`E3 editado ${resumen(editado)}`)
  const nueva = editado.lineas.find((l) => !antes.has(l.fila.idFila))
  expect(nueva?.fila.sku).toBe(movil2)
  const fin = await esperarE2(page, escrito, 300, 'E3 fila nueva escrita')
  console.log(`E3 escrita a los ${seg(t0)} s: ${resumen(fin)} (en la copia: la fila nueva va justo antes de la ${GLS24} del pedido)`)
  expect(fin.lineas.some((l) => l.fila.idFila === nueva!.fila.idFila)).toBe(true)
})

test('E4: quitar una línea sin OK (✕): fila borrada de la copia, la línea se va y su reserva se suelta', async ({ page }) => {
  test.setTimeout(1_200_000)
  await entrar(page)
  const { movil } = datosE2()
  const p0 = await pedidoE2(page)
  const quitar = vivas(p0).filter((l) => l.fila.sku === movil)[1]
  expect(quitar, `falta la 2.ª línea de ${movil}: ${resumen(p0)}`).toBeTruthy()
  const reservado = quitar.fila.imeiReservado
  console.log(`E4 se quita #${quitar.fila.idFila} v${quitar.idVFila} (reserva ${reservado ?? 'ninguna'})`)
  const t0 = Date.now()
  const r = await llamar<Pedido>(page, 'DELETE', `/api/ventas/simulador/pedidos/${p0.orderId}/lineas/${quitar.idVFila}`)
  console.log(`E4 respuesta ${resumen(r)}`)
  expect(r.lineas.find((l) => l.fila.idFila === quitar.fila.idFila)?.porBorrar ?? true).toBe(true)
  // El volcador borra la fila de la hoja, la da por BORRADA y cierra su Pedido_fila: la línea deja de salir.
  const fin = await esperarE2(page, (p) => escrito(p) && !p.lineas.some((l) => l.fila.idFila === quitar.fila.idFila), 300, 'E4 fila borrada')
  console.log(`E4 borrada a los ${seg(t0)} s: ${resumen(fin)}`)
  if (!reservado) {
    console.log('E4 la línea no tenía reserva: la suelta no se puede comprobar aquí')
    return
  }
  // La reserva la suelta la pasada de reservas (fila del Simulador cerrada sin IMEI → CANCELADA).
  const t1 = Date.now()
  let suelta: CambioFila | undefined
  while (!suelta && Date.now() - t1 < 12 * 60_000) {
    const cambios = await llamar<CambioFila[]>(page, 'GET', `/api/pedidos/filas/${quitar.fila.idFila}/cambios`)
    suelta = cambios.find((c) => c.tipo === 'RESERVA_QUITADA' && c.imeiAnterior === reservado)
    if (!suelta) await page.waitForTimeout(20_000)
  }
  console.log(`E4 reserva suelta tras ${seg(t1)} s: ${JSON.stringify(suelta)}`)
  expect(suelta?.detalle).toBe('CANCELADA')
})

test('E5: cambiar la GLS24 × 1 por GLS72 × 2 (y un móvil no cambia de SKU: 400)', async ({ page }) => {
  test.setTimeout(1_200_000)
  await entrar(page)
  const { movil2 } = datosE2()
  const p0 = await pedidoE2(page)
  const form = formulario(p0)
  const gls = delErp(p0).find((c) => c.sku === GLS24)
  expect(gls, `falta la ${GLS24} del pedido: ${resumen(p0)}`).toBeTruthy()
  // Un móvil ya creado no cambia de SKU (se quita y se añade otro): 400 antes de tocar nada.
  const primerMovil = form.findIndex((x) => x.idVFila === vivas(p0)[0].idVFila)
  const conMovilCambiado = form.map((x, i) => (i === primerMovil ? { ...x, sku: movil2 } : x))
  await expect(llamar(page, 'PUT', `/api/ventas/simulador/pedidos/${p0.orderId}/lineas`, { cliente: null, lineas: conMovilCambiado }))
    .rejects.toThrow(/400[\s\S]*quítalo y añade otro/)
  const t0 = Date.now()
  const editado = await llamar<Pedido>(page, 'PUT', `/api/ventas/simulador/pedidos/${p0.orderId}/lineas`,
    { cliente: null, lineas: form.map((x) => (x.idVFila === gls!.idVFila ? { ...x, sku: GLS72, cantidad: 2 } : x)) })
  console.log(`E5 editado ${resumen(editado)}`)
  expect(delErp(editado).map((c) => `${c.sku}×${c.cantidad} v${c.idVFila}`)).toEqual([`${GLS72}×2 v${gls!.idVFila}`])
  // La API no distingue «G/H ya escritas» de «por escribir» (la vista enseña lo que quiere el ERP): se mira en la copia
  // (Claude web) y en Venta_fila (SKU_HOJA, CANTIDAD_HOJA, PENDIENTE_DESDE nulo) con el bloque de medidas del guion.
  // Aquí: tras dos lecturas, el complemento sigue siendo uno (sin una GLS24 suelta leída de la hoja) y sin conflictos.
  await lecturasNuevas(page, 2)
  const fin = await pedidoE2(page)
  console.log(`E5 tras dos lecturas (${seg(t0)} s): ${resumen(fin)}`)
  expect(fin.complementos.map((c) => `${c.sku}×${c.cantidad}`)).toEqual([`${GLS72}×2`])
  expect(fin.lineas.filter((l) => l.conflictoColumna)).toEqual([])
})

test('E7: cancelar con una línea con OK: se quitan las demás, la del OK se queda y el pedido sigue', async ({ page }) => {
  test.setTimeout(1_500_000)
  await entrar(page)
  const { movil } = datosE2()
  const p0 = await pedidoE2(page)
  const conOk = vivas(p0).find((l) => l.fila.sku === movil)
  expect(conOk, `falta una línea de ${movil}: ${resumen(p0)}`).toBeTruthy()
  const otras = vivas(p0).filter((l) => l.fila.idFila !== conOk!.fila.idFila)
  // Para quitar o cancelar solo cuenta un IMEI de 15 cifras en la L (servidor 557f7c16): una nota (la del E9) no la retiene y la
  // línea se quita con las demás.
  console.log(`E7 otras líneas: ${otras.map((l) => `#${l.fila.idFila}${l.nota ? ' con nota' : ''}`).join(', ') || 'ninguna'}`)
  const id = conOk!.fila.idFila
  const imei = conOk!.fila.imei ?? process.env.VENTAS_E2_IMEI ?? conOk!.fila.imeiReservado
  test.skip(!imei, 'La línea no tiene reserva ni hay VENTAS_E2_IMEI en el entorno')
  if (conOk!.fila.imei !== imei) await llamar(page, 'PUT', `/api/pedidos/filas/${id}/imei`, { imei, imeiAnterior: conOk!.fila.imei ?? '' })
  await esperarVolcada(page, id, (l) => l.fila.imei === imei)
  // Con IMEI (y sin OK) no se quita; con el OK, tampoco.
  await expect(llamar(page, 'DELETE', `/api/ventas/simulador/pedidos/${p0.orderId}/lineas/${conOk!.idVFila}`))
    .rejects.toThrow(/409[\s\S]*Quita antes el IMEI de la línea/)
  await llamar(page, 'PUT', `/api/ventas/simulador/lineas/${id}/ok`, { ok: true })
  await esperarVolcada(page, id, (l) => l.ok && l.fila.imei === imei)
  await expect(llamar(page, 'DELETE', `/api/ventas/simulador/pedidos/${p0.orderId}/lineas/${conOk!.idVFila}`))
    .rejects.toThrow(/409[\s\S]*Esa línea ya tiene el OK: no se quita/)

  // Cancelar desde el menú ⋮ de la vista de bloques (escritorio).
  await abrirSimulador(page)
  await page.getByRole('button', { name: `Acciones del pedido ${p0.orderId}` }).click({ timeout: 30_000 })
  await page.getByRole('menuitem', { name: 'Cancelar pedido…' }).click()
  const dialogo = page.getByRole('dialog', { name: `Cancelar el pedido ${p0.orderId}` })
  await expect(dialogo.getByText('Se quitan de la hoja las líneas sin OK ni IMEI. Las que tienen OK o IMEI se quedan.')).toBeVisible()
  const t0 = Date.now()
  await dialogo.getByRole('button', { name: 'Cancelar pedido' }).click()
  await expect(page.getByTestId('aviso-breve')).toHaveText('No se canceló del todo: queda 1 línea con OK o IMEI', { timeout: 30_000 })
  await page.screenshot({ path: 'test-results/ventas-e7-cancelar.png', fullPage: true })

  const fin = await esperarE2(page, (p) => escrito(p) && p.lineas.length === 1 && delErp(p).length === 0, 300, 'E7 filas borradas')
  console.log(`E7 a los ${seg(t0)} s: ${resumen(fin)}`)
  expect(fin.lineas.map((l) => l.fila.idFila)).toEqual([id])
  expect(fin.lineas[0].ok).toBe(true)
  expect(fin.editable).toBe(true)
})

test('Limpieza E2: quita OK, IMEI y nota de los pedidos de prueba y los cancela del todo', async ({ page }) => {
  // Deja la copia como estaba: el volcador borra de la hoja todas las filas de los pedidos de prueba (con ellas se van sus
  // marcas ocultas). No se puede deshacer solo: (1) en la base de preprod se quedan Venta_pedido (con CANCELADO_EN), sus
  // Venta_fila (BORRADA), Venta_linea y las Pedido_fila cerradas, con su historial de reservas y de IMEI; se van con la próxima
  // copia de producción. (2) Los números de pedido usados no se reutilizan (Venta_pedido los guarda). (3) Las filas puestas a
  // mano en la copia en E2, E6 y E9 (y las que E2 movió) las quita o devuelve Claude web. (4) Si el pedido no queda cancelado
  // del todo (p. ej. una L cambiada en la hoja), el guion dice cómo seguir a mano. Picar en preprod no saca el móvil del
  // stock (lo hace NSYS): no hay stock que devolver.
  test.setTimeout(1_800_000)
  await entrar(page)
  const l0 = await lista(page)
  expect(l0.estado.escribir).toBe(true)
  const pedidos = deE2(l0)
  console.log(`Limpieza E2: ${pedidos.length} pedido(s) de prueba abiertos`)
  const imeis: string[] = []
  for (const p of pedidos) {
    console.log(`Limpieza E2 antes ${resumen(p)}`)
    for (const l of vivas(p)) {
      const id = l.fila.idFila
      if (l.ok) {
        await llamar(page, 'PUT', `/api/ventas/simulador/lineas/${id}/ok`, { ok: false })
        await esperarVolcada(page, id, (y) => !y.ok)
      }
      if (l.fila.imei) {
        imeis.push(l.fila.imei)
        await llamar(page, 'PUT', `/api/pedidos/filas/${id}/imei`, { imei: null, imeiAnterior: l.fila.imei })
        await esperarVolcada(page, id, (y) => y.fila.imei === null)
      }
      if (l.nota) {
        await llamar(page, 'PUT', `/api/ventas/simulador/lineas/${id}/nota`, { nota: '' })
        await esperarVolcada(page, id, (y) => y.nota === null)
      }
    }
    const r = await llamar<Pedido | null>(page, 'POST', `/api/ventas/simulador/pedidos/${p.orderId}/cancelar`)
    console.log(`Limpieza E2 cancelar ${p.orderId}: ${r ? `NO del todo: ${resumen(r)}` : 'cancelado (204)'}`)
    // Blando: un pedido que no se cancela del todo no corta la limpieza de los siguientes; la prueba falla igual al final.
    expect.soft(r, `el pedido de prueba ${p.orderId} queda cancelado del todo (204)`).toBeNull()
  }
  // El borrado de las filas en la hoja lo hace el volcador (cada 20 s); el pedido ya no sale, así que se espera un rato y se
  // comprueba con el bloque de medidas (Venta_fila sin CREAR ni BORRAR) y en la copia.
  await page.waitForTimeout(90_000)
  const despues = await lista(page)
  console.log(`Limpieza E2 estado ${JSON.stringify(despues.estado)}`)
  expect(deE2(despues)).toEqual([])
  for (const i of imeis) console.log(`Limpieza E2 stock ${i}: ${JSON.stringify(await llamar(page, 'GET', `/api/stock-telefonos/buscar?imei=${i}`)).slice(0, 300)}`)
})

test('E8: con ventas.simulador.escribir apagado, sin «+ Nuevo pedido» ni menú de edición y todo lo nuevo da 409 (escribir ya en false)', async ({ page }) => {
  // Después de «Limpieza E2»: apagado, la lectura vuelve a un solo cliente y no debe quedar ningún pedido del ERP abierto.
  test.setTimeout(180_000)
  await entrar(page)
  const l = await lista(page)
  console.log(`E8 estado ${JSON.stringify(l.estado)}`)
  expect(l.estado.escribir).toBe(false)
  const orderId = l.pedidos.find((p) => p.origen === 'ERP')?.orderId ?? '0'
  const linea = { idVFila: null, sku: GLS24, cantidad: 1 }
  // Con la fase 2 apagada, el servidor dice 409 antes de mirar nada: no se crea ni cambia nada aunque el pedido no exista.
  const llamadas: [string, string, unknown?][] = [
    ['GET', '/api/ventas/simulador/catalogo'],
    ['POST', '/api/ventas/simulador/pedidos', { cliente: 'no debe', lineas: [linea] }],
    ['PUT', `/api/ventas/simulador/pedidos/${orderId}/lineas`, { cliente: null, lineas: [linea] }],
    ['DELETE', `/api/ventas/simulador/pedidos/${orderId}/lineas/0`],
    ['POST', `/api/ventas/simulador/pedidos/${orderId}/cancelar`],
  ]
  for (const [m, r, c] of llamadas) await expect(llamar(page, m, r, c), `${m} ${r}`).rejects.toThrow(/409[\s\S]*está apagada/)
  await abrirSimulador(page)
  await page.waitForTimeout(3_000)
  await expect(page.getByRole('button', { name: '+ Nuevo pedido' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Acciones del pedido/ })).toHaveCount(0)
  await page.screenshot({ path: 'test-results/ventas-e8-apagado.png', fullPage: true })
})
