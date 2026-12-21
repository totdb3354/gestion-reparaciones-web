import { expect, test, type APIRequestContext } from '@playwright/test'
import { credenciales } from './credenciales.ts'

/**
 * Estadísticas › Rendimiento (1.15.0, spec 2026-12-15-estadisticas-base). Solo contra PREPRODUCCIÓN (letrero).
 * ESCRIBE y lo deja como estaba (afterAll):
 * - con ADMIN_USER sube 0,25 el valor del pulido y comprueba que las estadísticas se recalculan al momento;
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
let pulidoTocado = false // se pone antes del PUT: el afterAll lo devuelve al valor del ERP (y quita la marca A_MANO)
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
      await pag.goto('/login')
      await pag.getByPlaceholder('Usuario').fill(process.env.ADMIN_USER)
      await pag.getByPlaceholder('Contraseña').fill(process.env.ADMIN_PASS)
      await pag.getByRole('button', { name: 'Iniciar Sesión' }).click()
      await expect(pag.getByText('FSGR:')).toBeVisible()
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
    if (adm && pulidoTocado) {
      // PUT /api/valores-dificultad deja las claves que calcula el ERP «a mano»: se quita la marca (vuelve el valor del ERP).
      const r = await adm.ctx.put('/api/rendimiento/puntos-fila', { headers: adm.headers, data: [{ clave: 'pulido', puntos: null }] })
      expect.soft(r.status(), 'limpieza: quitar «pulido» a mano').toBe(204)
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
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(admin.usuario)
  await page.getByPlaceholder('Contraseña').fill(admin.clave)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page.getByText('FSGR:')).toBeVisible()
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
  test.skip(fila.aMano || fila.puntosErp == null, '«pulido» ya está a mano o sin valor del ERP: no se toca lo que no es suyo')
  const actual = fila.puntos
  // Las barras de «De dónde salen los puntos»; la categoría del pulido se llama «Pulido».
  const pulidos = async () => ((await (await adm!.ctx.get('/api/estadisticas/productividad?periodo=ult6m', { headers: adm!.headers })).json()) as
    { composicion: Barra[] }).composicion.map((b) => b.porCategoria['Pulido'] ?? 0)
  const antes = await pulidos()
  test.skip(!antes.some((p) => p > 0), 'No hay pulidos en los últimos 6 meses de preprod: nada que recalcular')
  pulidoTocado = true
  expect((await adm!.ctx.put('/api/valores-dificultad', { headers: adm!.headers, data: [{ clave: 'pulido', puntos: actual + 0.25 }] })).status()).toBe(200)
  const despues = await pulidos()
  expect(despues).not.toEqual(antes)
})

test('un solo equipo: «Taller», sin «Línea de cristal»', async ({ page }) => {
  // Solo lee. Desde la entrega de la carga por puntos, la 1.15.0 tiene un único grupo (Taller) y el apoyo aparte.
  credenciales('ADMIN_USER', 'ADMIN_PASS')
  const e = (await (await adm!.ctx.get('/api/estadisticas/equipo?periodo=ult7&agrupacion=semana', { headers: adm!.headers })).json()) as
    { grupos: { id: string; nombre: string; tecnicos: { papel: string }[] }[]; apoyo: { papel: string }[] }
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
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(admin.usuario)
  await page.getByPlaceholder('Contraseña').fill(admin.clave)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page.getByText('FSGR:')).toBeVisible()
  await page.goto('/estadisticas/equipo')
  await expect(page.getByRole('table', { name: 'Cada técnico, frente a su objetivo' })).toBeVisible()
  await expect(page.getByText('Taller', { exact: true }).first()).toBeVisible()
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
