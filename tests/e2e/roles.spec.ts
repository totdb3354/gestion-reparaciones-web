import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { credenciales } from './credenciales.ts'

// 1.4.0, roles que se suman (spec 2026-12-03). ESCRIBE en el entorno de destino: con ADMIN_USER da de alta por la API dos
// personas sintéticas —«e2e-log-<marca>» (solo Logística) y «e2e-teclog-<marca>» (Técnico + Logística)—, entra con cada
// una y mira su menú, su pantalla de entrada y un permiso que tiene y otro que no. Después, con la sesión de la de solo
// Logística abierta, el admin le añade Técnico desde «Usuarios» y esa sesión vuelve al login con «Tus permisos han cambiado;
// vuelve a entrar.». afterAll borra las dos por la API (no tienen historial). Nunca contra producción.
//
// El entorno limita los inicios de sesión (5 por minuto, ráfaga de 3): entre uno y otro se esperan 12 s.

type UsuarioApi = { idUsu: number; nombre: string; nombreUsuario: string; roles: string[]; activo: boolean; idTec: number | null }

const marca = Date.now()
const PERSONAS = {
  log: { nombre: `e2e-log-${marca}`, nombreUsuario: `e2e-log-${marca}`, roles: ['LOGISTICA'] },
  teclog: { nombre: `e2e-teclog-${marca}`, nombreUsuario: `e2e-teclog-${marca}`, roles: ['TECNICO', 'LOGISTICA'] },
} as const
const CLAVE = `girasol templado ${marca} brujula`
const creados: number[] = []
let tokenAdmin = ''

const pausa = () => new Promise((r) => setTimeout(r, 12_000))

async function login(api: APIRequestContext, usuario: string, password: string) {
  const r = await api.post('/api/auth/login', { data: { usuario, password } })
  expect(r.status(), `POST /api/auth/login (${usuario})`).toBe(200)
  return (await r.json()) as { token: string; roles?: string[]; passwordTemporal: boolean }
}

async function entrar(page: Page, usuario: string, clave: string, destino: RegExp) {
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(usuario)
  await page.getByPlaceholder('Contraseña').fill(clave)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page.getByText('FSGR:')).toBeVisible()
  await expect(page).toHaveURL(destino)
}

const columna = (page: Page) => page.getByRole('navigation', { name: 'Sub-navegación' })
/** Textos de los enlaces de la columna, sin el contador que llevan Asignaciones y Pendientes («Asignaciones65»). */
const enlaces = async (page: Page) => (await columna(page).getByRole('link').allTextContents()).map((t) => t.trim().replace(/\d+\+?$/, ''))

/** GET con el token de la sesión de la página: el código de respuesta. */
async function estadoGet(page: Page, ruta: string): Promise<number> {
  return page.evaluate(async (r) => {
    const sesion = JSON.parse(localStorage.getItem('fsgr.sesion') ?? '{}') as { token?: string }
    return (await fetch(r, { headers: { Authorization: `Bearer ${sesion.token}` } })).status
  }, ruta)
}

test.describe.configure({ mode: 'serial' })

test.beforeAll(async ({ playwright }, testInfo) => {
  // Dos altas con un cambio de contraseña cada una y pausas de 12 s entre inicios de sesión: más que los 30 s por defecto.
  test.setTimeout(120_000)
  const usuario = process.env.ADMIN_USER
  const clave = process.env.ADMIN_PASS
  if (!usuario || !clave) return
  const api = await playwright.request.newContext({ baseURL: testInfo.project.use.baseURL })
  try {
    tokenAdmin = (await login(api, usuario, clave)).token
    const headers = { Authorization: `Bearer ${tokenAdmin}` }
    for (const p of Object.values(PERSONAS)) {
      const alta = await api.post('/api/usuarios', { headers, data: { nombre: p.nombre, nombreUsuario: p.nombreUsuario, roles: p.roles } })
      expect(alta.status(), `POST /api/usuarios (${p.nombreUsuario})`).toBe(201)
      const temporal = ((await alta.json()) as { value: string }).value
      const lista = (await (await api.get('/api/usuarios', { headers })).json()) as UsuarioApi[]
      const u = lista.find((x) => x.nombreUsuario === p.nombreUsuario)
      expect(u, `${p.nombreUsuario} en la lista`).toBeTruthy()
      creados.push(u!.idUsu)
      // La contraseña del alta es temporal: se cambia por la API para entrar luego directo en la aplicación.
      await pausa()
      const sesion = await login(api, p.nombreUsuario, temporal)
      expect(sesion.passwordTemporal).toBe(true)
      expect(sesion.roles, `roles efectivos de ${p.nombreUsuario}`).toEqual(p.roles)
      const cambio = await api.patch('/api/auth/cambiar-password', {
        headers: { Authorization: `Bearer ${sesion.token}` }, data: { passwordActual: temporal, passwordNueva: CLAVE },
      })
      expect(cambio.status(), `PATCH /api/auth/cambiar-password (${p.nombreUsuario})`).toBe(204)
      await pausa()
    }
  } finally {
    await api.dispose()
  }
})

test('solo Logística: lo del supertécnico salvo «Pendientes», entra en Asignaciones, sin Gestión', async ({ page }) => {
  credenciales('ADMIN_USER', 'ADMIN_PASS')
  await entrar(page, PERSONAS.log.nombreUsuario, CLAVE, /\/reparaciones\/asignaciones$/)
  const visibles = await enlaces(page)
  for (const e of ['Asignaciones', 'Historial', 'IMEIs', 'Stock actual', 'Compras', 'Proveedores']) expect(visibles).toContain(e)
  expect(visibles).not.toContain('Pendientes')
  expect(visibles).not.toContain('Usuarios')
  expect(await estadoGet(page, '/api/compras')).toBe(200)
  expect(await estadoGet(page, '/api/usuarios')).toBe(403)
  await pausa()
})

test('Técnico + Logística: como el supertécnico de antes (Asignaciones y Pendientes)', async ({ page }) => {
  credenciales('ADMIN_USER', 'ADMIN_PASS')
  await entrar(page, PERSONAS.teclog.nombreUsuario, CLAVE, /\/reparaciones\/asignaciones$/)
  const visibles = await enlaces(page)
  for (const e of ['Asignaciones', 'Pendientes', 'Historial', 'IMEIs', 'Compras']) expect(visibles).toContain(e)
  expect(visibles).not.toContain('Usuarios')
  expect(await estadoGet(page, '/api/reparaciones/pendientes/contadores')).toBe(200)
  expect(await estadoGet(page, '/api/usuarios')).toBe(403)
  await pausa()
})

test('el admin le añade Técnico a quien tiene la sesión abierta: en su siguiente acción vuelve al login con el aviso', async ({ browser }) => {
  test.setTimeout(150_000)
  const admin = credenciales('ADMIN_USER', 'ADMIN_PASS')
  const ctxLog = await browser.newContext()
  const ctxAdmin = await browser.newContext()
  try {
    const log = await ctxLog.newPage()
    await entrar(log, PERSONAS.log.nombreUsuario, CLAVE, /\/reparaciones\/asignaciones$/)
    await pausa()

    const adm = await ctxAdmin.newPage()
    await entrar(adm, admin.usuario, admin.clave, /\/reparaciones\/historial$/)
    await columna(adm).getByRole('link', { name: 'Usuarios', exact: true }).click()
    await expect(adm).toHaveURL(/\/gestion\/usuarios$/)
    const fila = adm.getByRole('row').filter({ hasText: PERSONAS.log.nombreUsuario })
    await expect(fila.locator('[data-columna="roles"]')).toHaveText('Logística')
    await fila.getByRole('button', { name: 'Cambiar roles' }).click()
    const dlg = adm.getByRole('dialog', { name: 'Cambiar roles' })
    await dlg.getByRole('checkbox', { name: 'Técnico' }).check()
    await expect(dlg.getByTestId('roles-despues')).toHaveText('TécnicoLogística')
    const put = adm.waitForResponse((r) => new URL(r.url()).pathname.endsWith('/roles') && r.request().method() === 'PUT')
    await dlg.getByRole('button', { name: 'Guardar' }).click()
    expect((await put).status(), 'PUT /api/usuarios/{id}/roles').toBe(204)
    await expect(dlg).toBeHidden()
    await expect(fila.locator('[data-columna="roles"]')).toHaveText('TécnicoLogística')

    // La sesión de antes lleva los roles viejos: en su siguiente petición, al login con el aviso.
    await log.getByRole('navigation', { name: 'Sub-navegación' }).getByRole('link', { name: 'Historial', exact: true }).click()
    await expect(log).toHaveURL(/\/login/)
    await expect(log.getByText('Tus permisos han cambiado; vuelve a entrar.')).toBeVisible()
  } finally {
    await ctxLog.close()
    await ctxAdmin.close()
  }
})

/** Borra las dos personas por la API (no tienen historial). Los fallos van con expect.soft, sin tapar el fallo original. */
test.afterAll(async ({ playwright }, testInfo) => {
  if (!tokenAdmin || creados.length === 0) return
  const api = await playwright.request.newContext({ baseURL: testInfo.project.use.baseURL })
  try {
    for (const id of creados) {
      const r = await api.delete(`/api/usuarios/${id}`, { headers: { Authorization: `Bearer ${tokenAdmin}` } })
      expect.soft(r.status(), `limpieza DELETE /api/usuarios/${id}`).toBe(204)
    }
  } finally {
    await api.dispose()
  }
})
