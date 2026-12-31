import { expect, test, type APIRequestContext, type APIResponse, type Page } from '@playwright/test'
import { credenciales } from './credenciales.ts'
import { entrar } from './entrar.ts'

/**
 * Progreso de los técnicos (1.21.0, spec 2026-12-29-progreso-tecnicos §11). Solo contra PREPRODUCCIÓN (letrero): nunca contra producción.
 * ESCRIBE, con datos creados por la API y borrados al acabar:
 *  - asigna a E2E_TEC_PRUEBA un teléfono de prueba (IMEI sintético) y le guarda una batería (consume una unidad de un SKU con stock, que
 *    vuelve al borrar la reparación): la barra del técnico y el panel dan lo mismo;
 *  - marca que hoy sale más tarde y lo quita: las dos bajan y vuelven.
 * TEC_USER tiene que ser el usuario de E2E_TEC_PRUEBA. Se salta lo que no se puede probar (hoy no trabaja, es del Apoyo, ya tiene salidas
 * marcadas, TEC_USER tiene LOGISTICA) y no toca lo que no es suyo. afterAll quita la salida y borra reparaciones, asignación y teléfono.
 * Que la foto de ayer cuadra con lo que ponía el panel se mira a mano al día siguiente.
 */
test.describe.configure({ mode: 'serial' })

const LETRERO_PRE = 'PREPRODUCCIÓN · datos de prueba'
const SIN_PERMISOS = 'No tienes permisos para realizar esta acción.'

type Sesion = { ctx: APIRequestContext; headers: Record<string, string>; idTec: number | null; roles: string[] }
type FilaCarga = { idTec: number; pctHecho: number; sinJornada: boolean; ausente: boolean }
type MiProgreso = {
  fecha: string; visible: boolean; mide: boolean; pct: number | null; terminado: boolean; conObjetivo: boolean
  racha: number; mejor: number; esRecord: boolean; dias: { fecha: string; resultado: string }[]
}
type Salidas = { hoy: string; dias: { fecha: string; entrada: string; salidaNormal: string }[]; marcadas: { fecha: string }[] }

let tec: Sesion | null = null
let adm: Sesion | null = null
/** Lo que hay que deshacer en afterAll. */
let telefono: { imei: string; idAsignacion: string | null; reparaciones: string[] } | null = null
let salidaMarcada: { idTec: number; dia: string } | null = null

/** IMEI sintético de 15 dígitos con su dígito de control Luhn. */
function imeiSintetico(): string {
  const cuerpo = `000000${String(Date.now()).slice(-8)}`
  let suma = 0
  for (let i = 0; i < cuerpo.length; i++) {
    let d = Number(cuerpo[cuerpo.length - 1 - i])
    if (i % 2 === 0) {
      d *= 2
      if (d > 9) d -= 9
    }
    suma += d
  }
  return `${cuerpo}${(10 - (suma % 10)) % 10}`
}

/** Login por la API. El nginx limita los inicios de sesión (503 o 429): espera y repite. */
async function sesion(ctx: APIRequestContext, usuario: string, password: string): Promise<Sesion> {
  let login: APIResponse
  for (let intento = 0; ; intento++) {
    login = await ctx.post('/api/auth/login', { data: { usuario, password } })
    if (![429, 503].includes(login.status()) || intento === 4) break
    await new Promise((r) => setTimeout(r, 13_000))
  }
  expect(login.status(), `POST /api/auth/login (${usuario})`).toBe(200)
  const { token, idTec, roles } = (await login.json()) as { token: string; idTec: number | null; roles?: string[] }
  return { ctx, headers: { Authorization: `Bearer ${token}` }, idTec, roles: roles ?? [] }
}

async function leer<T>(s: Sesion, ruta: string): Promise<T> {
  const r = await s.ctx.get(ruta, { headers: s.headers })
  expect(r.status(), `GET ${ruta}`).toBe(200)
  return (await r.json()) as T
}
const estado = async (s: Sesion, ruta: string) => (await s.ctx.get(ruta, { headers: s.headers })).status()

const cargaDe = async (idTec: number): Promise<FilaCarga> => {
  const fila = (await leer<{ total: FilaCarga[] }>(adm!, '/api/reparaciones/carga-tecnicos')).total.find((f) => f.idTec === idTec)
  if (!fila) throw new Error(`El técnico ${idTec} no sale en la carga`)
  return fila
}

/** Lo que ve el técnico y lo que ve quien reparte, cuando ya coinciden. Se reintenta: entre una lectura y otra puede escribir alguien. */
async function lasDos(idTec: number): Promise<{ mio: MiProgreso; panel: FilaCarga }> {
  let par: { mio: MiProgreso; panel: FilaCarga } | null = null
  await expect(async () => {
    const panel = await cargaDe(idTec)
    const mio = await leer<MiProgreso>(tec!, '/api/mi-progreso')
    par = { mio, panel }
    if (mio.visible) expect(mio.pct, 'la barra del técnico = el «% hecho» del panel').toBe(panel.ausente || panel.sinJornada ? null : Math.round(panel.pctHecho))
  }).toPass({ timeout: 30_000, intervals: [500, 2_000, 5_000] })
  return par!
}

const progresoDe = (page: Page) => page.locator('header').first().getByRole('button', { name: /^Tu progreso de hoy/ })

test.beforeAll(async ({ playwright, browser }, testInfo) => {
  test.setTimeout(180_000)
  if (!process.env.ADMIN_USER || !process.env.ADMIN_PASS || !process.env.TEC_USER || !process.env.TEC_PASS) return // los tests se saltan con credenciales()
  const baseURL = testInfo.project.use.baseURL as string
  // Antes de escribir NADA: el letrero de PREPRODUCCIÓN, con el login del administrador.
  const nav = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } })
  try {
    const pag = await nav.newPage()
    await entrar(pag, process.env.ADMIN_USER, process.env.ADMIN_PASS)
    expect(await pag.getByText(LETRERO_PRE).isVisible(), `solo corre contra PREPRODUCCIÓN (letrero «${LETRERO_PRE}»)`).toBe(true)
    // El ADMIN no es técnico: en su cabecera no hay progreso.
    await expect(progresoDe(pag)).toHaveCount(0)
  } finally {
    await nav.close()
  }
  adm = await sesion(await playwright.request.newContext({ baseURL }), process.env.ADMIN_USER, process.env.ADMIN_PASS)
  tec = await sesion(await playwright.request.newContext({ baseURL }), process.env.TEC_USER, process.env.TEC_PASS)
})

/** Un paso de la limpieza: si falla (red o tiempo), se apunta y se sigue con el siguiente. */
async function limpiar(paso: string, hacer: () => Promise<void>) {
  try {
    await hacer()
  } catch (e) {
    expect.soft(String(e), `limpieza: ${paso}`).toBe('')
  }
}

test.afterAll(async () => {
  test.setTimeout(120_000)
  if (adm) {
    const { ctx, headers } = adm
    const salida = salidaMarcada
    if (salida) {
      await limpiar('quitar la salida de hoy', async () => {
        const r = await ctx.put(`/api/tecnicos/${salida.idTec}/salidas`, { headers, data: { quitar: [salida.dia] } })
        expect.soft(r.status(), 'limpieza: quitar la salida de hoy').toBe(200)
      })
    }
    if (telefono) {
      const { imei, idAsignacion, reparaciones } = telefono
      const motivo = { motivo: 'Limpieza del smoke e2e' }
      // Lo que haya del IMEI en la tabla más lo que ya sabíamos, por si la lectura falla. Primero las reparaciones (devuelven su unidad).
      const ids = new Set([...reparaciones, ...(idAsignacion ? [idAsignacion] : [])])
      await limpiar('leer lo que cuelga del teléfono', async () => {
        const r = await ctx.get(`/api/reparaciones/imei/${imei}`, { headers })
        expect.soft(r.status(), 'limpieza: leer lo que cuelga del teléfono').toBe(200)
        if (r.ok()) for (const x of (await r.json()) as { idRep: string }[]) ids.add(x.idRep)
      })
      const esAsignacion = (id: string) => id.startsWith('A') && !id.startsWith('AP')
      for (const id of [...[...ids].filter((x) => !esAsignacion(x)), ...[...ids].filter(esAsignacion)]) {
        const ruta = esAsignacion(id) ? `/api/reparaciones/asignaciones/${id}` : `/api/reparaciones/${id}`
        await limpiar(`DELETE ${ruta}`, async () => {
          expect.soft([204, 404], `limpieza DELETE ${ruta}`).toContain((await ctx.delete(ruta, { headers, data: motivo })).status())
        })
      }
      await limpiar('DELETE del teléfono', async () => {
        expect.soft([204, 404], 'limpieza DELETE del teléfono').toContain((await ctx.delete(`/api/telefonos/${imei}`, { headers })).status())
      })
    }
  }
  await limpiar('cerrar la sesión del técnico', async () => { await tec?.ctx.dispose() })
  await limpiar('cerrar la sesión del administrador', async () => { await adm?.ctx.dispose() })
})

/** El id del técnico de prueba, después de comprobar que TEC_USER es él. */
async function tecnicoDePrueba(): Promise<number> {
  credenciales('ADMIN_USER', 'ADMIN_PASS')
  credenciales('TEC_USER', 'TEC_PASS')
  const nombre = process.env.E2E_TEC_PRUEBA
  test.skip(!nombre, 'Falta E2E_TEC_PRUEBA')
  const idTec = (await leer<{ idTec: number; nombre: string }[]>(adm!, '/api/tecnicos/activos')).find((t) => t.nombre === nombre)?.idTec
  if (!idTec) throw new Error(`No hay un técnico activo llamado «${nombre}» (E2E_TEC_PRUEBA)`)
  test.skip(tec!.idTec !== idTec, `TEC_USER no es el usuario de E2E_TEC_PRUEBA («${nombre}»)`)
  return idTec
}

test('guardar un trabajo: la barra del técnico y el panel dan lo mismo, y la cabecera se pone al día sola', async ({ page }) => {
  test.setTimeout(180_000)
  const idTec = await tecnicoDePrueba()
  const antes = await lasDos(idTec)
  test.skip(!antes.mio.visible, 'El técnico de prueba es del Apoyo: no tiene progreso')
  test.skip(!antes.mio.mide, 'Hoy no trabaja o está marcado como que no viene')
  // Nada más que lo del contrato: ni puntos ni objetivo.
  expect(Object.keys(antes.mio).sort()).toEqual(['conObjetivo', 'dias', 'esRecord', 'fecha', 'mejor', 'mide', 'pct', 'racha', 'terminado', 'visible'])
  expect(antes.mio.dias).toHaveLength(9)

  const agrupados = await leer<Record<string, { idCom: number; stock: number; activo: boolean; idComMaster: number | null }[]>>(adm!, '/api/componentes/agrupados')
  const sku = Object.entries(agrupados).filter(([prefijo]) => prefijo.toLowerCase().startsWith('bat')).flatMap(([, skus]) => skus)
    .find((c) => c.activo && c.stock >= 1 && c.idComMaster === null)
  test.skip(!sku, 'No hay ningún SKU de batería activo con stock')

  const { usuario, clave } = credenciales('TEC_USER', 'TEC_PASS')
  await entrar(page, usuario, clave)
  await expect(progresoDe(page)).toHaveAccessibleName(new RegExp(`^Tu progreso de hoy\\. ${antes.mio.pct}\\s%`))

  const imei = imeiSintetico()
  telefono = { imei, idAsignacion: null, reparaciones: [] } // desde ya: si algo cae, afterAll borra por IMEI
  const lote = await adm!.ctx.post('/api/asignaciones/lote', {
    headers: { ...adm!.headers, 'Idempotency-Key': `e2e-progreso-${imei}` },
    data: {
      telefonos: [{ imei, modelo: '13', idCli: null, clienteExplicito: false }],
      asignaciones: [{ imei, categoria: 'R', idTec, comentario: 'e2e progreso', esChasis: false }],
    },
  })
  expect(lote.status(), 'POST /api/asignaciones/lote').toBe(200)
  const creada = ((await lote.json()) as { creadas: { idRep: string; imei: string }[] }).creadas.find((c) => c.imei === imei)
  if (!creada) throw new Error('El lote no creó la asignación')
  telefono.idAsignacion = creada.idRep

  const fila = { idCom: sku!.idCom, cantidad: 1, reutilizado: false, observacion: null, prefijo: null, esSolicitud: false, descripcionSolicitud: null, estadoSolicitud: null, enCamino: false }
  const guardar = await tec!.ctx.post(`/api/reparaciones/${creada.idRep}/filas`, {
    headers: { ...tec!.headers, 'Idempotency-Key': `e2e-progreso-fila-${imei}` },
    data: { filas: [fila], imei, idTec, idRepAnterior: null },
  })
  expect(guardar.status(), 'POST de la fila').toBe(201)
  const { value } = (await guardar.json()) as { value: string | null }
  if (value) telefono.reparaciones.push(value)

  const despues = await lasDos(idTec)
  expect(despues.panel.pctHecho, 'una batería sube el panel').toBeGreaterThan(antes.panel.pctHecho)
  expect(despues.mio.pct!).toBeGreaterThanOrEqual(antes.mio.pct!)
  // Sin recargar: con el aviso en directo, al momento; de respaldo, cada 30 s.
  await expect(progresoDe(page)).toHaveAccessibleName(new RegExp(`^Tu progreso de hoy\\. ${despues.mio.pct}\\s%`), { timeout: 45_000 })
})

test('marcar que sale más tarde baja las dos, y quitarlo las devuelve', async () => {
  test.setTimeout(120_000)
  const idTec = await tecnicoDePrueba()
  const antes = await lasDos(idTec)
  test.skip(!antes.mio.visible || !antes.mio.mide, 'Es del Apoyo o hoy no trabaja')
  test.skip(antes.panel.pctHecho === 0, 'Hoy no ha guardado nada: no hay de dónde bajar')
  const v = await leer<Salidas>(adm!, `/api/tecnicos/${idTec}/salidas`)
  const hoy = v.dias.find((d) => d.fecha === v.hoy)
  test.skip(!hoy, 'Hoy no se puede marcar la salida')
  test.skip(v.marcadas.length > 0, 'Ya tiene salidas marcadas: no se tocan')
  const salida = ['20:45', '20:15', '19:45'].find((s) => s > hoy!.salidaNormal)
  test.skip(!salida, 'Su horario de hoy no deja sitio a una salida más tarde')

  salidaMarcada = { idTec, dia: v.hoy } // antes del PUT: quitar un día sin marcar no hace nada
  const poner = await adm!.ctx.put(`/api/tecnicos/${idTec}/salidas`, { headers: adm!.headers, data: { salida } })
  expect(poner.status(), 'PUT de la salida').toBe(200)
  const conSalida = await lasDos(idTec)
  expect(conSalida.panel.pctHecho, 'con más horas, el panel baja').toBeLessThan(antes.panel.pctHecho)
  expect(conSalida.mio.pct!).toBeLessThanOrEqual(antes.mio.pct!)

  const quitar = await adm!.ctx.put(`/api/tecnicos/${idTec}/salidas`, { headers: adm!.headers, data: { quitar: [v.hoy] } })
  expect(quitar.status(), 'PUT de quitarla').toBe(200)
  salidaMarcada = null
  const final = await lasDos(idTec)
  expect(final.panel.pctHecho).toBeCloseTo(antes.panel.pctHecho, 5)
  expect(final.mio.pct).toBe(antes.mio.pct)
})

test('sin LOGISTICA: ni Historial ni IMEIs, en el menú, por la dirección ni por la API', async ({ page }) => {
  test.setTimeout(120_000)
  const { usuario, clave } = credenciales('TEC_USER', 'TEC_PASS')
  credenciales('ADMIN_USER', 'ADMIN_PASS')
  test.skip(tec!.roles.some((r) => r === 'LOGISTICA' || r === 'ADMIN'), 'TEC_USER tiene LOGISTICA: hace falta un técnico sin ese rol')
  const imei = imeiSintetico()
  for (const ruta of ['/api/reparaciones/historial', '/api/glass/historial', '/api/pulidos/historial', `/api/reparaciones/imei/${imei}/ya-reparados?excluir=R0`])
    expect(await estado(tec!, ruta), `técnico: ${ruta}`).toBe(403)
  // Lo que usa el formulario sigue abierto.
  expect(await estado(tec!, `/api/reparaciones/imei/${imei}/incidencia-activa`)).toBe(200)
  for (const ruta of ['/api/reparaciones/historial', '/api/glass/historial', '/api/pulidos/historial']) expect(await estado(adm!, ruta), `admin: ${ruta}`).toBe(200)

  await entrar(page, usuario, clave)
  await expect(page).toHaveURL(/\/reparaciones\/pendientes$/)
  const columna = page.getByRole('navigation', { name: 'Sub-navegación' })
  await expect(columna.getByRole('link', { name: /^Pendientes/ })).toBeVisible()
  await expect(columna.getByRole('link', { name: 'Historial', exact: true })).toHaveCount(0)
  await expect(columna.getByRole('link', { name: 'IMEIs', exact: true })).toHaveCount(0)
  for (const ruta of ['/reparaciones/historial', '/reparaciones/historial/glass', '/reparaciones/historial/pulidos', '/reparaciones/imeis', `/reparaciones/imeis/${imei}`]) {
    await page.goto(ruta)
    await expect(page.getByRole('dialog', { name: 'Error' }), ruta).toContainText(SIN_PERMISOS)
    await expect(page, `${ruta}: vuelve a su entrada`).toHaveURL(/\/reparaciones\/pendientes$/)
  }
})

test('quién puede pedir qué, y cuánto tarda (solo lee)', async () => {
  credenciales('ADMIN_USER', 'ADMIN_PASS')
  credenciales('TEC_USER', 'TEC_PASS')
  expect(await estado(adm!, '/api/mi-progreso'), 'el ADMIN no es técnico').toBe(403)
  if (!tec!.roles.includes('RENDIMIENTO')) expect(await estado(tec!, '/api/rendimiento/dias-100'), 'técnico: los días de todos').toBe(403)

  const vista = await leer<{ hoy: string; mes: string; mesActual: string; tecnicos: { nombre: string; esteMes: { al100: number; medidos: number }; dias: { fecha: string }[] }[] }>(adm!, '/api/rendimiento/dias-100')
  expect(vista.mes).toBe(vista.mesActual)
  for (const t of vista.tecnicos) {
    expect(t.esteMes.al100, `${t.nombre}: al 100 % ≤ medidos`).toBeLessThanOrEqual(t.esteMes.medidos)
    expect(t.dias.every((d) => d.fecha < vista.hoy), `${t.nombre}: hoy no entra hasta que se cierra`).toBe(true)
  }
  expect(await estado(adm!, '/api/rendimiento/dias-100?mes=2099-01'), 'un mes futuro').toBe(422)

  const ms: number[] = []
  for (let i = 0; i < 5; i++) {
    const t0 = Date.now()
    await leer(tec!, '/api/mi-progreso')
    ms.push(Date.now() - t0)
  }
  test.info().annotations.push({ type: 'mi-progreso', description: `${ms.join(', ')} ms` })
  console.log(`GET /api/mi-progreso: ${ms.join(', ')} ms`)
  expect(Math.max(...ms), 'muy por debajo del límite de 15 s').toBeLessThan(5_000)
})
