import { expect, test, type APIRequestContext } from '@playwright/test'
import { credenciales } from './credenciales.ts'
import { entrar } from './entrar.ts'

/**
 * Estadísticas › Rendimiento (1.15.0, spec 2026-12-15-estadisticas-base). Solo contra PREPRODUCCIÓN (letrero).
 * ESCRIBE y lo deja como estaba (afterAll):
 * - con ADMIN_USER sube 0,25 el valor del pulido y comprueba que las estadísticas se recalculan al momento (el afterAll
 *   le devuelve su valor: si lo calculaba el ERP (desde la 1.18.2 la calibración por días mezclados vuelve a calcular el
 *   pulido), lo devuelve al ERP como «↺ ERP»; si ya estaba a mano, le pone su valor exacto);
 * - pone a E2E_TEC_PRUEBA en el grupo Apoyo y comprueba que sale del equipo (Taller) y entra en el apoyo.
 * Con E2E_USER comprueba que un técnico recibe 403.
 */
test.describe.configure({ mode: 'serial' })
test.use({ storageState: { cookies: [], origins: [] } })

const LETRERO_PRE = 'PREPRODUCCIÓN · datos de prueba'
type Sesion = { ctx: APIRequestContext; headers: Record<string, string> }
type Barra = { ambitoId: string; media: boolean; porCategoria: Record<string, number> }
type Grupo = { tecnicos: { idTec: number; nombre: string }[] }
let tec: Sesion | null = null
let adm: Sesion | null = null
let pulidoAntes: number | null = null // se pone antes del PUT: el afterAll le devuelve este valor exacto
let pulidoAMano = true // si lo calculaba el ERP (false), el afterAll lo devuelve al ERP en vez de dejarlo a mano
let papelAntes: { idUsu: number; papel: string } | null = null

async function sesion(playwright: { request: { newContext: (o: { baseURL: string }) => Promise<APIRequestContext> } }, baseURL: string, usuario: string, password: string): Promise<Sesion> {
  const ctx = await playwright.request.newContext({ baseURL })
  const login = await ctx.post('/api/auth/login', { data: { usuario, password } })
  expect(login.status(), `POST /api/auth/login (${usuario})`).toBe(200)
  const { token } = (await login.json()) as { token: string }
  return { ctx, headers: { Authorization: `Bearer ${token}` } }
}

test.beforeAll(async ({ playwright, browser }, testInfo) => {
  const baseURL = testInfo.project.use.baseURL as string
  // Antes de escribir NADA: el letrero de PREPRODUCCIÓN (como horario-tecnico.spec.ts), con el login del administrador.
  if (process.env.ADMIN_USER && process.env.ADMIN_PASS) {
    const ctxNav = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } })
    try {
      const pag = await ctxNav.newPage()
      await entrar(pag, process.env.ADMIN_USER, process.env.ADMIN_PASS)
      expect(await pag.getByText(LETRERO_PRE).isVisible(), `solo corre contra PREPRODUCCIÓN (letrero «${LETRERO_PRE}»)`).toBe(true)
    } finally {
      await ctxNav.close()
    }
  }
  if (process.env.E2E_USER && process.env.E2E_PASS) tec = await sesion(playwright, baseURL, process.env.E2E_USER, process.env.E2E_PASS)
  if (process.env.ADMIN_USER && process.env.ADMIN_PASS) adm = await sesion(playwright, baseURL, process.env.ADMIN_USER, process.env.ADMIN_PASS)
})

test.afterAll(async () => {
  try {
    if (adm && pulidoAntes != null) {
      // Si lo calculaba el ERP, vuelve al ERP («↺ ERP»: puntos null); si estaba a mano, se le pone su valor exacto.
      const r = pulidoAMano
        ? await adm.ctx.put('/api/valores-dificultad', { headers: adm.headers, data: [{ clave: 'pulido', puntos: pulidoAntes }] })
        : await adm.ctx.put('/api/rendimiento/puntos-fila', { headers: adm.headers, data: [{ clave: 'pulido', puntos: null }] })
      expect.soft(r.status(), 'limpieza: devolver el pulido').toBe(pulidoAMano ? 200 : 204)
    }
    if (adm && papelAntes) {
      const r = await adm.ctx.put(`/api/usuarios/${papelAntes.idUsu}/papel-estadistica`, { headers: adm.headers, data: { papel: papelAntes.papel } })
      expect.soft(r.status(), 'limpieza: papel').toBe(204)
    }
  } finally {
    await tec?.ctx.dispose()
    await adm?.ctx.dispose()
  }
})

test('un técnico no puede leer las estadísticas', async () => {
  credenciales('E2E_USER', 'E2E_PASS')
  for (const r of ['/api/estadisticas/periodos', '/api/estadisticas/dia', '/api/estadisticas/equipo?periodo=ult7', '/api/estadisticas/productividad?periodo=ult7', '/api/estadisticas/metodo'])
    expect((await tec!.ctx.get(r, { headers: tec!.headers })).status(), r).toBe(403)
})

test('el admin ve las cuatro pestañas', async ({ page }) => {
  const admin = credenciales('ADMIN_USER', 'ADMIN_PASS')
  await entrar(page, admin.usuario, admin.clave)
  await page.goto('/estadisticas')
  await expect(page.getByRole('heading', { name: 'Rendimiento del taller' })).toBeVisible()
  await expect(page.getByRole('region', { name: /^(Teléfonos reparados|Teléfonos en horas extra)$/ })).toBeVisible()
  // Por la franja de pestañas: «Datos y método» también está en el pie de las otras pestañas.
  const pestanas = page.getByRole('navigation', { name: 'Pestañas de Estadísticas' })
  await pestanas.getByRole('link', { name: 'Equipo', exact: true }).click()
  await expect(page.getByRole('table', { name: 'Cada técnico, frente a su objetivo' })).toBeVisible()
  await pestanas.getByRole('link', { name: 'Productividad', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'De dónde salen los puntos de cada técnico' })).toBeVisible()
  await pestanas.getByRole('link', { name: 'Datos y método', exact: true }).click()
  await expect(page.getByRole('table', { name: 'Calibración de los puntos' })).toBeVisible()
})

test('cambiar un valor de puntos recalcula al momento', async () => {
  credenciales('ADMIN_USER', 'ADMIN_PASS')
  const tabla = (await (await adm!.ctx.get('/api/rendimiento/puntos-fila', { headers: adm!.headers })).json()) as
    { filas: { clave: string; puntos: number; puntosErp: number | null; aMano: boolean }[] }
  const fila = tabla.filas.find((f) => f.clave === 'pulido')
  if (!fila) throw new Error('No hay fila «pulido» en /api/rendimiento/puntos-fila')
  const actual = fila.puntos
  // Las barras de «De dónde salen los puntos»; la categoría del pulido se llama «Pulido».
  const pulidos = async () => ((await (await adm!.ctx.get('/api/estadisticas/productividad?periodo=ult6m', { headers: adm!.headers })).json()) as
    { composicion: Barra[] }).composicion.map((b) => b.porCategoria['Pulido'] ?? 0)
  const antes = await pulidos()
  test.skip(!antes.some((p) => p > 0), 'No hay pulidos en los últimos 6 meses de preprod: nada que recalcular')
  pulidoAntes = actual
  pulidoAMano = fila.aMano
  expect((await adm!.ctx.put('/api/valores-dificultad', { headers: adm!.headers, data: [{ clave: 'pulido', puntos: actual + 0.25 }] })).status()).toBe(200)
  const despues = await pulidos()
  expect(despues).not.toEqual(antes)
  const cambiada = (await (await adm!.ctx.get('/api/rendimiento/puntos-fila', { headers: adm!.headers })).json()) as typeof tabla
  // Guardar aquí lo deja «a mano» (el ERP ya no lo cambia en la calibración del mes); el afterAll lo devuelve.
  expect(cambiada.filas.find((f) => f.clave === 'pulido')!.aMano, 'tras guardarlo a mano').toBe(true)
})

test('un solo equipo: «Taller», sin «Línea de cristal»', async ({ page }) => {
  // Solo lee. Desde la entrega de la carga por puntos, la 1.15.0 tiene un único grupo (Taller) y el apoyo aparte.
  credenciales('ADMIN_USER', 'ADMIN_PASS')
  const e = (await (await adm!.ctx.get('/api/estadisticas/equipo?periodo=ult7&agrupacion=semana', { headers: adm!.headers })).json()) as
    { grupos: { id: string; nombre: string; tecnicos: { papel: string; objetivo: { objetivo: number } | null }[] }[]; apoyo: { papel: string }[] }
  expect(e.grupos.length).toBe(1)
  expect(e.grupos[0].id).toBe('grupo:taller')
  expect(e.grupos[0].nombre).toBe('Taller')
  expect(e.grupos[0].tecnicos.length, 'hay técnicos en «Taller»').toBeGreaterThan(0)
  expect(e.grupos[0].tecnicos.every((t) => t.papel === 'TALLER'), 'en «Taller», solo papel TALLER').toBe(true)
  expect(e.apoyo.every((t) => t.papel === 'APOYO'), 'en el apoyo, solo papel APOYO').toBe(true)
  const m = (await (await adm!.ctx.get('/api/estadisticas/metodo', { headers: adm!.headers })).json()) as { objetivos: { grupo: string }[] }
  expect(m.objetivos.length, 'hay objetivos').toBeGreaterThan(0)
  expect(m.objetivos.every((o) => o.grupo === 'taller'), 'todos los objetivos son del grupo taller').toBe(true)

  const admin = credenciales('ADMIN_USER', 'ADMIN_PASS')
  await entrar(page, admin.usuario, admin.clave)
  await page.goto('/estadisticas/equipo')
  await expect(page.getByRole('table', { name: 'Cada técnico, frente a su objetivo' })).toBeVisible()
  await expect(page.getByText('Taller', { exact: true }).first()).toBeVisible()
  // El objetivo del mes de Carga por puntos bajo los puntos/jornada (spec 2026-12-23-objetivo-por-racha §11). La pantalla
  // abre con el mismo periodo (ult7) que se acaba de leer por la API: si en preprod ningún técnico tiene objetivo
  // (ninguno con racha este mes), no hay «obj.» que ver y se comprueba que no sale ninguno.
  const tabla = page.getByRole('table', { name: 'Cada técnico, frente a su objetivo' })
  const conObjetivo = e.grupos[0].tecnicos.filter((t) => t.objetivo != null).length
  if (conObjetivo > 0) {
    await expect(tabla.getByText(/^obj\. \d+,\d$/)).toHaveCount(conObjetivo)
  } else {
    test.info().annotations.push({ type: 'aviso', description: 'Ningún técnico de Taller tiene objetivo en ult7: sin «obj.» que comprobar' })
    await expect(tabla.getByText(/^obj\./)).toHaveCount(0)
  }
  await expect(page.getByText(/Línea de cristal/)).toHaveCount(0)
  await expect(page.getByText(/posventa/i)).toHaveCount(0)
})

test('el grupo Apoyo saca al técnico del equipo', async () => {
  credenciales('E2E_USER', 'E2E_PASS')
  credenciales('ADMIN_USER', 'ADMIN_PASS')
  const nombreTec = process.env.E2E_TEC_PRUEBA
  test.skip(!nombreTec, 'Falta E2E_TEC_PRUEBA')
  const activos = (await (await tec!.ctx.get('/api/tecnicos/activos', { headers: tec!.headers })).json()) as { idTec: number; nombre: string }[]
  const idTec = activos.find((t) => t.nombre === nombreTec)?.idTec
  if (!idTec) throw new Error(`No hay un técnico activo llamado «${nombreTec}»`)
  const usuarios = (await (await adm!.ctx.get('/api/usuarios', { headers: adm!.headers })).json()) as { idUsu: number; idTec: number | null; papelEstadistica: string | null }[]
  const u = usuarios.find((x) => x.idTec === idTec)
  if (!u?.papelEstadistica) throw new Error(`«${nombreTec}» no tiene grupo (¿falta el rol Técnico?)`)
  // El afterAll devuelve el papel que leyó aquí (TALLER o APOYO): la prueba no lo supone.
  papelAntes = { idUsu: u.idUsu, papel: u.papelEstadistica }
  expect((await adm!.ctx.put(`/api/usuarios/${u.idUsu}/papel-estadistica`, { headers: adm!.headers, data: { papel: 'APOYO' } })).status()).toBe(204)
  const e = (await (await adm!.ctx.get('/api/estadisticas/equipo?periodo=ult6m', { headers: adm!.headers })).json()) as
    { grupos: Grupo[]; apoyo: { idTec: number }[] }
  // sale del equipo
  expect(e.grupos.flatMap((g) => g.tecnicos).some((t) => t.idTec === idTec)).toBe(false)
  expect(e.apoyo.some((t) => t.idTec === idTec)).toBe(true)
})
