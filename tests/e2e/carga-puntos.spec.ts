import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { credenciales } from './credenciales.ts'

/**
 * Carga por puntos (spec 2026-12-17-carga-por-puntos §14.5). Solo contra PREPRODUCCIÓN (letrero): nunca contra producción.
 * ESCRIBE, con datos creados por la API y borrados al acabar:
 *  - marca que E2E_TEC_PRUEBA no viene hoy y comprueba que sale «Ausente» y que la marca se quita al registrarle una
 *    reparación desde su asignación;
 *  - asigna a E2E_TEC_PRUEBA un teléfono de prueba (IMEI sintético con Luhn), le guarda una batería (consume una unidad de
 *    un SKU con stock, que vuelve al borrar la reparación) y cierra la asignación;
 *  - fija a mano el valor de «pantalla» y lo quita (cada cambio rehace el nivel del mes).
 * El técnico de prueba guarda con su propia sesión: TEC_USER tiene que ser el usuario de E2E_TEC_PRUEBA.
 * afterAll quita la marca si quedó, borra reparaciones, asignaciones y teléfonos de prueba y quita «pantalla» a mano si quedó.
 * No toca lo que no es suyo: se salta si el técnico ya está marcado hoy, si ya registró trabajo hoy o si «pantalla» ya está a mano.
 */
test.describe.configure({ mode: 'serial' })

const LETRERO_PRE = 'PREPRODUCCIÓN · datos de prueba'

type Sesion = { ctx: APIRequestContext; headers: Record<string, string>; idTec: number | null }
type FilaCarga = {
  idTec: number
  nombre: string
  pctHecho: number
  pctPendiente: number
  sinJornada: boolean
  ausente: boolean
  puntosHecho: number | null
  puntosPendiente: number | null
  puntosCien: number | null
  objetivoDia: number | null
  usaMediana: boolean | null
}
type FilaPuntos = { clave: string; puntos: number; puntosErp: number | null; aMano: boolean; igualado: string | null }
type Calendario = { ausencias: string[]; trabajados: { fecha: string; primera: string }[]; festivos: string[]; sinHorario: string[] }
type Tecnico = { idTec: number; idUsu: number; nombre: string }

let tec: Sesion | null = null
let sup: Sesion | null = null
let adm: Sesion | null = null
/** Lo que hay que deshacer en afterAll. */
let marcada: { idUsu: number; dia: string } | null = null
/** Cada teléfono sintético con los ID que conocemos (la asignación y las reparaciones guardadas): afterAll los borra aunque
 *  la lectura por IMEI falle. */
const telefonos: { imei: string; idAsignacion: string | null; reparaciones: string[] }[] = []
let pantallaAMano = false

const hoyMadrid = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
/** «2026-12-18» → «18/12», como el Log. */
const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

/** IMEI sintético de 15 dígitos con su dígito de control Luhn, distinto en cada llamada. */
let contadorImei = 0
function imeiSintetico(): string {
  const cuerpo = `000000${String(Date.now() + contadorImei++).slice(-8)}`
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

async function sesion(
  playwright: { request: { newContext: (o: { baseURL: string }) => Promise<APIRequestContext> } },
  baseURL: string,
  usuario: string,
  password: string,
): Promise<Sesion> {
  const ctx = await playwright.request.newContext({ baseURL })
  const login = await ctx.post('/api/auth/login', { data: { usuario, password } })
  expect(login.status(), `POST /api/auth/login (${usuario})`).toBe(200)
  const { token, idTec } = (await login.json()) as { token: string; idTec: number | null }
  return { ctx, headers: { Authorization: `Bearer ${token}` }, idTec }
}

/** El nginx deja 4 logins seguidos y después uno cada 12 s (deploy/nginx/default.conf: 5r/m, burst 3); el beforeAll ya
 *  gasta 4, así que el login de la vista choca con el límite: si sale el aviso, espera y vuelve a pulsar. */
async function entrar(page: Page, usuario: string, clave: string) {
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(usuario)
  await page.getByPlaceholder('Contraseña').fill(clave)
  const limite = page.getByText('Demasiados intentos de inicio de sesión')   // MSG_LIMITE_LOGIN de src/shared/api/errors.ts
  for (let intento = 0; intento < 5; intento++) {
    await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
    await expect(page.getByText('FSGR:').or(limite).first()).toBeVisible()
    if (!(await limite.isVisible())) break
    await page.waitForTimeout(13_000)
  }
  await expect(page.getByText('FSGR:')).toBeVisible()
}

test.beforeAll(async ({ playwright, browser }, testInfo) => {
  const baseURL = testInfo.project.use.baseURL as string
  // Antes de escribir NADA: el letrero de PREPRODUCCIÓN, con el login del administrador (como horario-tecnico.spec.ts).
  if (process.env.ADMIN_USER && process.env.ADMIN_PASS) {
    const ctxNav = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } })
    try {
      const pag = await ctxNav.newPage()
      await entrar(pag, process.env.ADMIN_USER, process.env.ADMIN_PASS)
      expect(await pag.getByText(LETRERO_PRE).isVisible(), `solo corre contra PREPRODUCCIÓN (letrero «${LETRERO_PRE}»)`).toBe(true)
    } finally {
      await ctxNav.close()
    }
    adm = await sesion(playwright, baseURL, process.env.ADMIN_USER, process.env.ADMIN_PASS)
  }
  if (process.env.TEC_USER && process.env.TEC_PASS) tec = await sesion(playwright, baseURL, process.env.TEC_USER, process.env.TEC_PASS)
  if (process.env.E2E_USER && process.env.E2E_PASS) sup = await sesion(playwright, baseURL, process.env.E2E_USER, process.env.E2E_PASS)
})

test.afterAll(async () => {
  try {
    if (!adm) return
    const h = adm.headers
    if (marcada) {
      const r = await adm.ctx.put(`/api/usuarios/${marcada.idUsu}/ausencias`, { headers: h, data: { marcar: [], quitar: [marcada.dia] } })
      expect.soft(r.status(), 'limpieza: quitar la marca de hoy').toBe(204)
    }
    const motivo = { motivo: 'Limpieza del smoke e2e' }
    const filasDe = async (imei: string): Promise<string[] | null> => {
      const r = await adm!.ctx.get(`/api/reparaciones/imei/${imei}`, { headers: h })
      return r.ok() ? ((await r.json()) as { idRep: string }[]).map((x) => x.idRep) : null
    }
    // Las A…/AG… (abiertas o cerradas: el servidor las borra contra la tabla) van por su ruta; lo demás por la de reparaciones.
    const esAsignacion = (id: string) => id.startsWith('A') && !id.startsWith('AP')
    for (const t of telefonos) {
      // Lo que hay en la tabla para este IMEI (todas las filas, de cualquier tipo) más lo que ya sabíamos, por si la lectura
      // falla. Primero las reparaciones (devuelven su unidad al stock), después la asignación y por último el teléfono.
      const leidas = await filasDe(t.imei)
      const ids = [...new Set([...(leidas ?? []), ...t.reparaciones, ...(t.idAsignacion ? [t.idAsignacion] : [])])]
      for (const idRep of ids.filter((id) => !esAsignacion(id))) {
        const r = await adm.ctx.delete(`/api/reparaciones/${idRep}`, { headers: h, data: motivo })
        expect.soft([204, 404], `limpieza DELETE /api/reparaciones/${idRep}`).toContain(r.status())
      }
      for (const idRep of ids.filter(esAsignacion)) {
        const r = await adm.ctx.delete(`/api/reparaciones/asignaciones/${idRep}`, { headers: h, data: motivo })
        expect.soft([204, 404], `limpieza DELETE de la asignación ${idRep}`).toContain(r.status())
      }
      const quedan = await filasDe(t.imei)
      expect.soft(quedan, `limpieza: no queda ninguna fila del IMEI ${t.imei} (si queda, se borra a mano y se repone la unidad)`).toEqual([])
      const tel = await adm.ctx.delete(`/api/telefonos/${t.imei}`, { headers: h })
      expect.soft([204, 404], `limpieza DELETE /api/telefonos/${t.imei}`).toContain(tel.status())
    }
    if (pantallaAMano) {
      const r = await adm.ctx.put('/api/rendimiento/puntos-fila', { headers: h, data: [{ clave: 'pantalla', puntos: null }] })
      expect.soft(r.status(), 'limpieza: quitar «pantalla» a mano').toBe(204)
    }
  } finally {
    await tec?.ctx.dispose()
    await sup?.ctx.dispose()
    await adm?.ctx.dispose()
  }
})

/** El técnico de prueba (E2E_TEC_PRUEBA), su usuario, y la comprobación de que TEC_USER es él (guarda con su sesión). */
async function tecnicoDePrueba(): Promise<Tecnico> {
  credenciales('ADMIN_USER', 'ADMIN_PASS')
  credenciales('TEC_USER', 'TEC_PASS')
  const nombre = process.env.E2E_TEC_PRUEBA
  test.skip(!nombre, 'Falta E2E_TEC_PRUEBA')
  const activos = (await (await adm!.ctx.get('/api/tecnicos/activos', { headers: adm!.headers })).json()) as { idTec: number; nombre: string }[]
  const idTec = activos.find((t) => t.nombre === nombre)?.idTec
  if (!idTec) throw new Error(`No hay un técnico activo llamado «${nombre}»`)
  test.skip(tec!.idTec !== idTec, `TEC_USER no es el usuario de E2E_TEC_PRUEBA («${nombre}»): guardar con su asignación exige su sesión`)
  const usuarios = (await (await adm!.ctx.get('/api/usuarios', { headers: adm!.headers })).json()) as { idUsu: number; idTec: number | null }[]
  const idUsu = usuarios.find((u) => u.idTec === idTec)?.idUsu
  if (!idUsu) throw new Error(`El técnico ${idTec} no tiene usuario`)
  return { idTec, idUsu, nombre: nombre! }
}

async function cargaDe(s: Sesion, idTec: number): Promise<FilaCarga> {
  const r = await s.ctx.get('/api/reparaciones/carga-tecnicos', { headers: s.headers })
  expect(r.status(), 'GET /api/reparaciones/carga-tecnicos').toBe(200)
  const fila = ((await r.json()) as { total: FilaCarga[] }).total.find((f) => f.idTec === idTec)
  if (!fila) throw new Error(`El técnico ${idTec} no sale en la carga`)
  return fila
}

async function calendarioDeHoy(idUsu: number, hoy: string): Promise<Calendario> {
  const r = await adm!.ctx.get(`/api/usuarios/${idUsu}/ausencias`, { headers: adm!.headers, params: { desde: hoy, hasta: hoy } })
  expect(r.status(), 'GET de los días que no viene').toBe(200)
  return (await r.json()) as Calendario
}

/** Un SKU de batería activo, con stock y sin master (la fila que se guarda gasta una unidad; vuelve al borrar). */
async function bateriaConStock(): Promise<number> {
  const agrupados = (await (await adm!.ctx.get('/api/componentes/agrupados', { headers: adm!.headers })).json()) as Record<
    string,
    { idCom: number; stock: number; activo: boolean; idComMaster: number | null }[]
  >
  const sku = Object.entries(agrupados)
    .filter(([prefijo]) => prefijo.toLowerCase().startsWith('bat'))
    .flatMap(([, skus]) => skus)
    .find((c) => c.activo && c.stock >= 1 && c.idComMaster === null)
  test.skip(!sku, 'No hay ningún SKU de batería activo con stock')
  return sku!.idCom
}

/** Una asignación de Reparación normal de un teléfono de prueba nuevo para el técnico (la crea el admin, que tiene LOGISTICA). */
async function asignar(idTec: number, motivo: string): Promise<{ imei: string; idAsignacion: string }> {
  const imei = imeiSintetico()
  const t: (typeof telefonos)[number] = { imei, idAsignacion: null, reparaciones: [] }
  telefonos.push(t) // desde ya: si el lote responde pero la fila no aparece, afterAll borra por IMEI
  const lote = await adm!.ctx.post('/api/asignaciones/lote', {
    headers: { ...adm!.headers, 'Idempotency-Key': `e2e-carga-puntos-${imei}` },
    data: {
      telefonos: [{ imei, modelo: '13', idCli: null, clienteExplicito: false }],
      asignaciones: [{ imei, categoria: 'R', idTec, comentario: `e2e carga por puntos: ${motivo}`, esChasis: false }],
    },
  })
  expect(lote.status(), 'POST /api/asignaciones/lote').toBe(200)
  const creada = ((await lote.json()) as { creadas: { idRep: string; imei: string }[] }).creadas.find((c) => c.imei === imei)
  if (!creada) throw new Error('El lote no creó la asignación')
  t.idAsignacion = creada.idRep
  return { imei, idAsignacion: creada.idRep }
}

/** «✓ Guardar fila» del técnico en su asignación: una fila de la pieza idCom. */
async function guardarFila(idTec: number, imei: string, idAsignacion: string, idCom: number) {
  const fila = { idCom, cantidad: 1, reutilizado: false, observacion: null, prefijo: null, esSolicitud: false, descripcionSolicitud: null, estadoSolicitud: null, enCamino: false }
  const r = await tec!.ctx.post(`/api/reparaciones/${idAsignacion}/filas`, {
    headers: { ...tec!.headers, 'Idempotency-Key': `e2e-carga-puntos-fila-${imei}` },
    data: { filas: [fila], imei, idTec, idRepAnterior: null },
  })
  expect(r.status(), `POST /api/reparaciones/${idAsignacion}/filas`).toBe(201)
  const { value } = (await r.json()) as { value: string | null }
  if (value) telefonos.find((t) => t.imei === imei)?.reparaciones.push(value) // afterAll la borra por su ID si hace falta
}

test('un día que no viene: sale Ausente y se quita al registrar una reparación', async () => {
  const t = await tecnicoDePrueba()
  const hoy = hoyMadrid()
  const antes = await calendarioDeHoy(t.idUsu, hoy)
  test.skip(antes.ausencias.includes(hoy), 'El técnico de prueba ya está marcado hoy: no se toca lo que no es suyo')
  test.skip(antes.festivos.includes(hoy) || antes.sinHorario.includes(hoy), 'Hoy no trabaja según su horario (festivo, fin de semana o sin franja)')
  test.skip(antes.trabajados.some((d) => d.fecha === hoy), 'El técnico de prueba ya registró trabajo hoy: el PUT daría 422 («ese día sí vino»)')
  const idCom = await bateriaConStock()

  marcada = { idUsu: t.idUsu, dia: hoy } // antes del PUT: quitar una marca que no está también da 204
  const put = await adm!.ctx.put(`/api/usuarios/${t.idUsu}/ausencias`, { headers: adm!.headers, data: { marcar: [hoy], quitar: [] } })
  if (put.status() === 422) test.skip(true, `El servidor no deja marcar hoy: ${await put.text()}`)
  expect(put.status(), 'PUT de los días que no viene (marcar hoy)').toBe(204)

  const ausente = await cargaDe(adm!, t.idTec)
  expect(ausente.ausente).toBe(true)
  expect(ausente.pctHecho).toBe(0)
  expect(ausente.pctPendiente).toBe(0)
  expect(ausente.puntosHecho, 'el ausente no lleva puntos').toBeNull()

  const { imei, idAsignacion } = await asignar(t.idTec, 'día que no viene')
  await guardarFila(t.idTec, imei, idAsignacion, idCom)

  const despues = await calendarioDeHoy(t.idUsu, hoy)
  expect(despues.ausencias, 'la marca de hoy se quita sola al registrar').not.toContain(hoy)
  expect(despues.trabajados.map((d) => d.fecha)).toContain(hoy)
  expect((await cargaDe(adm!, t.idTec)).ausente).toBe(false)

  const logs = await adm!.ctx.get('/api/logs', { headers: adm!.headers, params: { accion: 'AUSENCIA', desde: hoy, hasta: hoy } })
  expect(logs.status(), 'GET /api/logs?accion=AUSENCIA').toBe(200)
  const detalles = ((await logs.json()) as { detalle: string | null }[]).map((l) => l.detalle ?? '')
  expect(detalles.some((d) => d.startsWith(`quitó que ${t.nombre} no viene el ${diaMes(hoy)}: ha registrado una reparación a las `))).toBe(true)
})

test('roles: el técnico no recibe la carga; logística sin puntos; el admin con puntos', async () => {
  credenciales('TEC_USER', 'TEC_PASS')
  credenciales('E2E_USER', 'E2E_PASS')
  credenciales('ADMIN_USER', 'ADMIN_PASS')

  expect((await tec!.ctx.get('/api/reparaciones/carga-tecnicos', { headers: tec!.headers })).status(), 'técnico: carga').toBe(403)
  expect((await tec!.ctx.get('/api/rendimiento/tecnicos', { headers: tec!.headers })).status(), 'técnico: rendimiento').toBe(403)

  const deLogistica = await sup!.ctx.get('/api/reparaciones/carga-tecnicos', { headers: sup!.headers })
  expect(deLogistica.status(), 'logística: carga').toBe(200)
  const filasLog = ((await deLogistica.json()) as { pedidos: FilaCarga[]; total: FilaCarga[] })
  for (const f of [...filasLog.pedidos, ...filasLog.total]) {
    expect(f.puntosHecho, `logística sin puntos (${f.nombre})`).toBeNull()
    expect(f.puntosPendiente).toBeNull()
    expect(f.puntosCien).toBeNull()
    expect(f.objetivoDia).toBeNull()
    expect(f.usaMediana).toBeNull()
  }
  expect((await sup!.ctx.get('/api/rendimiento/tecnicos', { headers: sup!.headers })).status(), 'logística: rendimiento').toBe(403)

  const delAdmin = await adm!.ctx.get('/api/reparaciones/carga-tecnicos', { headers: adm!.headers })
  expect(delAdmin.status(), 'admin: carga').toBe(200)
  const conJornada = ((await delAdmin.json()) as { total: FilaCarga[] }).total.filter((f) => !f.sinJornada && !f.ausente)
  test.skip(conJornada.length === 0, 'Hoy nadie tiene jornada (fin de semana o festivo)')
  for (const f of conJornada)
    expect(typeof f.puntosCien, `admin con puntos (${f.nombre}); sin ellos, ¿ha hecho ya la tarea de cada hora los niveles del mes? Mirar el Log`).toBe('number')
  expect((await adm!.ctx.get('/api/rendimiento/tecnicos', { headers: adm!.headers })).status(), 'admin: rendimiento').toBe(200)
})

test('al guardar una fila, sube la verde del técnico', async () => {
  const t = await tecnicoDePrueba()
  const idCom = await bateriaConStock()
  const tabla = (await (await adm!.ctx.get('/api/rendimiento/puntos-fila', { headers: adm!.headers })).json()) as { filas: FilaPuntos[] }
  const bateria = tabla.filas.find((f) => f.clave === 'bateria')!.puntos
  const estimacion = (await (await adm!.ctx.get('/api/rendimiento/estimacion', { headers: adm!.headers })).json()) as { tipo: string; puntos: number }[]
  const normal = estimacion.find((e) => e.tipo === 'NORMAL')!.puntos

  const f0 = await cargaDe(adm!, t.idTec)
  test.skip(f0.ausente, 'El técnico de prueba no viene hoy')
  expect(f0.puntosHecho, 'el admin recibe los puntos; sin ellos, mirar el Log de la tarea de cada hora').not.toBeNull()
  const hecho0 = f0.puntosHecho!
  const pendiente0 = f0.puntosPendiente!

  const { imei, idAsignacion } = await asignar(t.idTec, 'la verde')
  const f1 = await cargaDe(adm!, t.idTec)
  expect(f1.puntosPendiente!, 'asignada: la de arriba sube la estimación de una normal').toBeCloseTo(pendiente0 + normal, 2)
  expect(f1.puntosHecho!).toBeCloseTo(hecho0, 2)

  await guardarFila(t.idTec, imei, idAsignacion, idCom)
  const f2 = await cargaDe(adm!, t.idTec)
  expect(f2.puntosHecho!, 'la verde sube lo que vale la batería').toBeCloseTo(hecho0 + bateria, 2)
  expect(f2.puntosPendiente!, 'lo que queda: la estimación menos lo hecho, nunca negativo').toBeCloseTo(pendiente0 + Math.max(normal - bateria, 0), 2)
  expect(f2.puntosHecho! + f2.puntosPendiente!, 'la de arriba nunca baja de lo hecho').toBeGreaterThanOrEqual(hecho0 + pendiente0 + bateria - 0.005)

  // «Terminar asignación» sin filas nuevas: cierra la asignación.
  const cerrar = await tec!.ctx.post('/api/reparaciones/completa', {
    headers: { ...tec!.headers, 'Idempotency-Key': `e2e-carga-puntos-cerrar-${imei}` },
    data: { filas: [], imei, idTec: t.idTec, idRepAnterior: null, idAsignacion, categoria: null },
  })
  expect(cerrar.status(), 'POST /api/reparaciones/completa (cerrar)').toBe(201)
  const f3 = await cargaDe(adm!, t.idTec)
  expect(f3.puntosPendiente!, 'cerrada: solo cuenta lo hecho').toBeCloseTo(pendiente0, 2)
  expect(f3.puntosHecho!).toBeCloseTo(hecho0 + bateria, 2)
})

test('fijar a mano un valor y quitarlo', async () => {
  credenciales('ADMIN_USER', 'ADMIN_PASS')
  const leer = async () => {
    const r = await adm!.ctx.get('/api/rendimiento/puntos-fila', { headers: adm!.headers })
    expect(r.status(), 'GET /api/rendimiento/puntos-fila').toBe(200)
    const filas = ((await r.json()) as { filas: FilaPuntos[] }).filas
    return { pantalla: filas.find((f) => f.clave === 'pantalla')!, laser: filas.find((f) => f.clave === 'laser')! }
  }
  const antes = await leer()
  test.skip(antes.pantalla.aMano, '«pantalla» ya está puesta a mano: no se toca lo que no es suyo')
  test.skip(antes.pantalla.puntosErp == null, '«pantalla» aún no tiene valor del ERP al que volver (primera vuelta sin hacer)')

  pantallaAMano = true // antes del PUT: quitarla si ya no está a mano no cambia nada
  const fijar = await adm!.ctx.put('/api/rendimiento/puntos-fila', { headers: adm!.headers, data: [{ clave: 'pantalla', puntos: 1.234 }] })
  expect(fijar.status(), 'PUT a mano').toBe(204)
  const fijada = await leer()
  expect(fijada.pantalla.aMano).toBe(true)
  expect(fijada.pantalla.puntos).toBeCloseTo(1.234, 3)
  expect(fijada.laser, 'las demás claves no cambian').toEqual(antes.laser)

  const quitar = await adm!.ctx.put('/api/rendimiento/puntos-fila', { headers: adm!.headers, data: [{ clave: 'pantalla', puntos: null }] })
  expect(quitar.status(), 'PUT quitar a mano').toBe(204)
  pantallaAMano = false
  const quitada = await leer()
  expect(quitada.pantalla.aMano).toBe(false)
  expect(quitada.pantalla.puntos, 'vuelve el valor del ERP').toBeCloseTo(antes.pantalla.puntosErp ?? antes.pantalla.puntos, 3)
  expect(quitada.laser).toEqual(antes.laser)
})

test('la vista: cuatro pestañas', async ({ page }) => {
  const { usuario, clave } = credenciales('ADMIN_USER', 'ADMIN_PASS')
  await entrar(page, usuario, clave)
  // Desde la 1.15.0, /estadisticas es la pantalla del admin (va a /estadisticas/dia); la de la carga por puntos tiene su ruta.
  await page.goto('/estadisticas/rendimiento')
  await expect(page.getByRole('heading', { name: 'Carga por puntos', exact: true })).toBeVisible()

  await expect(page.getByRole('table', { name: 'Equipo' })).toBeVisible()
  await expect(page.getByText(/puntos al día este mes/)).toBeVisible()
  await expect(page.getByText(/^Lo que genera el taller este mes: /)).toBeVisible()

  await page.getByRole('tab', { name: 'Puntos por fila' }).click()
  const puntos = page.getByRole('table', { name: 'Puntos por fila' })
  await expect(puntos).toBeVisible()
  await expect(puntos.getByRole('row', { name: /^Glass/ }).first()).toContainText(/igualado: |se iguala el día 1/)

  await page.getByRole('tab', { name: 'Estimación por asignación' }).click()
  await expect(page.getByRole('table', { name: 'Estimación por asignación' })).toBeVisible()

  // La vista previa sale solo con un valor distinto del guardado: se cambia el peso del mejor y se descarta (no guarda nada).
  await page.getByRole('tab', { name: 'Objetivos' }).click()
  const pesoMejor = page.getByRole('textbox', { name: 'Peso del mejor (%)' })
  const pesoAntes = await pesoMejor.inputValue()
  await pesoMejor.fill(String(Number(pesoAntes) + 5))
  await expect(page.getByRole('table', { name: 'Vista previa de objetivos' })).toBeVisible()
  await page.getByRole('button', { name: 'Descartar' }).click()
  await expect(pesoMejor).toHaveValue(pesoAntes)
  await expect(page.getByRole('table', { name: 'Vista previa de objetivos' })).toHaveCount(0)

  // Con ADMIN, /estadisticas lleva a la 1.15.0 y en el menú solo «Carga por puntos» está activo en esta ruta.
  await page.goto('/estadisticas')
  await expect(page).toHaveURL(/\/estadisticas\/dia$/)
  await expect(page.getByRole('heading', { name: 'Rendimiento del taller' })).toBeVisible()
  await page.goto('/estadisticas/rendimiento')
  const menu = page.getByRole('navigation', { name: 'Sub-navegación' })
  await expect(menu.getByRole('link', { name: 'Carga por puntos' })).toHaveAttribute('aria-current', 'page')
  await expect(menu.getByRole('link', { name: 'Rendimiento', exact: true })).not.toHaveAttribute('aria-current')
})
