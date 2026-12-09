import { expect, test, type Page, type Response } from '@playwright/test'
import { credenciales } from './credenciales.ts'

/** Forma de GET /api/usuarios (schema.d.ts: UsuarioVista, 1.4.0). Se repite a mano porque el e2e no importa código de la app. */
type UsuarioApi = { idUsu: number; nombre: string; nombreUsuario: string; roles: string[]; activo: boolean; idTec: number | null }

/** Usuario de prueba que puede seguir vivo si el test falla antes del borrado por la interfaz; afterAll lo borra por la API. */
let pendiente: { nombreUsuario: string } | null = null

const escaparRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const esRespuesta = (ruta: string, metodo: string) => (r: Response) => new URL(r.url()).pathname === ruta && r.request().method() === metodo

/** Fecha civil de hoy en Madrid ('yyyy-MM-dd'), el formato de los <input type="date"> de RangoFechas. */
const hoyMadrid = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

async function entrarCon(page: Page, usuario: string, clave: string) {
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(usuario)
  await page.getByPlaceholder('Contraseña').fill(clave)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page.getByText('FSGR:')).toBeVisible()
  // La barra se pinta antes de que `<Navigate>` lleve de /reparaciones a /historial (ADMIN), /asignaciones (LOGISTICA) o
  // /pendientes (TECNICO): se espera la URL final porque la `ruta` de `cambiarPassword` lee `page.url()` después.
  await expect(page).toHaveURL(/\/reparaciones\/(historial|pendientes|asignaciones)$/)
}

/**
 * Primer inicio de sesión de un usuario recién dado de alta: el alta deja su contraseña como temporal, así que en vez de
 * la aplicación llega la pantalla "Cambia tu contraseña", sin barra ni navegación. Se cambia ahí por `nueva` y se entra.
 */
async function entrarConTemporal(page: Page, usuario: string, temporal: string, nueva: string) {
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(usuario)
  await page.getByPlaceholder('Contraseña').fill(temporal)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page).toHaveURL(/\/cuenta\/cambiar-obligatorio$/)
  await expect(page.getByRole('heading', { name: 'Cambia tu contraseña' })).toBeVisible()
  await expect(page.getByText('FSGR:')).toBeHidden()
  await page.getByLabel('Contraseña actual', { exact: true }).fill(temporal)
  await page.getByLabel('Nueva contraseña', { exact: true }).fill(nueva)
  await page.getByLabel('Confirmar nueva contraseña', { exact: true }).fill(nueva)
  await expect(page.getByRole('meter', { name: 'Seguridad de la contraseña' })).toHaveAttribute('aria-valuenow', /^[34]$/)
  await expect(page.getByRole('button', { name: 'Guardar' })).toBeEnabled()
  const respuesta = page.waitForResponse(esRespuesta('/api/auth/cambiar-password', 'PATCH'))
  await page.getByRole('button', { name: 'Guardar' }).click()
  expect((await respuesta).status(), 'PATCH /api/auth/cambiar-password').toBe(204)
  await expect(page.getByText('FSGR:')).toBeVisible()
  await expect(page).toHaveURL(/\/reparaciones\/(historial|pendientes|asignaciones)$/)
}

async function menuUsuario(page: Page, item: string) {
  await page.getByRole('button', { name: /Hola,/ }).click()
  await page.getByRole('menuitem', { name: item, exact: true }).click()
}

/** Usuarios (antes Técnicos) y Logs están en el grupo «Gestión» de la columna lateral (0.9.14; 1.4.0: «Usuarios»). */
async function irAGestion(page: Page, pestana: 'Usuarios' | 'Logs') {
  await page.getByRole('navigation', { name: 'Sub-navegación' }).getByRole('link', { name: pestana, exact: true }).click()
}

async function cerrarSesion(page: Page) {
  await menuUsuario(page, 'Cerrar Sesión')
  await expect(page).toHaveURL(/\/login$/)
}

/** GET /api/usuarios con el token de la sesión de la página (misma origin que la app; patrón de pedidos.spec.ts). */
async function listaUsuarios(page: Page): Promise<UsuarioApi[]> {
  return page.evaluate(async () => {
    const sesion = JSON.parse(localStorage.getItem('fsgr.sesion') ?? '{}') as { token?: string }
    const r = await fetch('/api/usuarios', { headers: { Authorization: `Bearer ${sesion.token}` } })
    if (!r.ok) throw new Error(`GET /api/usuarios: ${r.status}`)
    return (await r.json()) as UsuarioApi[]
  })
}

/** Abre "Cambiar contraseña" desde el menú, comprueba que no navega y cambia `actual` por `nueva`. */
async function cambiarPassword(page: Page, actual: string, nueva: string) {
  const ruta = new URL(page.url()).pathname
  await menuUsuario(page, 'Cambiar contraseña')
  const dlg = page.getByRole('dialog', { name: 'Cambiar contraseña' })
  await expect(dlg).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`${escaparRegex(ruta)}$`))
  await dlg.getByPlaceholder('Contraseña actual', { exact: true }).fill(actual)
  await dlg.getByPlaceholder('Nueva contraseña', { exact: true }).fill(nueva)
  await dlg.getByPlaceholder('Confirmar contraseña', { exact: true }).fill(nueva)
  await expect(dlg.getByRole('meter', { name: 'Seguridad de la contraseña' })).toHaveAttribute('aria-valuenow', /^[34]$/)
  await expect(dlg.getByRole('button', { name: 'Guardar' })).toBeEnabled()
  const respuesta = page.waitForResponse(esRespuesta('/api/auth/cambiar-password', 'PATCH'))
  await dlg.getByRole('button', { name: 'Guardar' }).click()
  expect((await respuesta).status(), 'PATCH /api/auth/cambiar-password').toBe(204)
  await expect(dlg).toBeHidden()
  const aviso = page.getByRole('dialog', { name: 'Mensaje' })
  await expect(aviso.getByText('Contraseña cambiada correctamente.')).toBeVisible()
  await aviso.getByRole('button', { name: 'Aceptar' }).click()
  await expect(page).toHaveURL(new RegExp(`${escaparRegex(ruta)}$`))
}

/**
 * ESCRIBE en el entorno de destino: con ADMIN_USER da de alta en «Usuarios» (1.4.0) a `e2e-persona-<marca>` (usuario
 * `e2e-usuario-<marca>`, rol Técnico, contraseña temporal generada por el servidor), lo desactiva y lo activa, busca su
 * CREAR_USUARIO en el visor de logs, entra con él (cambia la temporal en la pantalla obligatoria y otra vez por el diálogo
 * del menú), vuelve a entrar ya directo, y por último lo borra como ADMIN desde la papelera. Solo toca ese usuario: las
 * escrituras de /api/usuarios/{id} a otro id se abortan.
 */
test('admin: usuario de prueba registrado con rol, bloqueado y desbloqueado, visto en el log, con contraseña cambiada y borrado', async ({ page }) => {
  test.setTimeout(180_000)
  const admin = credenciales('ADMIN_USER', 'ADMIN_PASS')
  const marca = Date.now()
  const nombre = `e2e-persona-${marca}`
  const nombreUsuario = `e2e-usuario-${marca}`
  // Contraseñas del usuario de prueba: frases de palabras sueltas, para que la barra las dé por «Segura» o más.
  const clave = `tortuga violeta ${marca} lampara`
  const claveNueva = `nube marina ${marca} cuaderno`

  await entrarCon(page, admin.usuario, admin.clave) // inicio de sesión 1/4

  let idUsu = 0
  let temporal = ''
  await test.step('alta desde «Usuarios» con el rol Técnico', async () => {
    const lista = page.waitForResponse(esRespuesta('/api/usuarios', 'GET'))
    await irAGestion(page, 'Usuarios')
    await expect(page).toHaveURL(/\/gestion\/usuarios$/)
    await expect(page.getByText('Gestión de usuarios', { exact: true })).toBeVisible()
    expect((await lista).ok()).toBe(true)
    // Los administradores no salen en la lista (D9): tampoco el de esta sesión.
    expect((await listaUsuarios(page)).some((u) => u.nombreUsuario === admin.usuario)).toBe(false)

    await page.getByPlaceholder('Nombre visible en el ERP').fill(nombre)
    await page.getByPlaceholder('Credencial de login').fill(nombreUsuario)
    const casillas = page.getByRole('group', { name: 'Roles del nuevo usuario' })
    await expect(page.getByRole('button', { name: 'Registrar usuario' })).toBeDisabled()
    await casillas.getByRole('checkbox', { name: 'Técnico' }).check()

    // Se registra ANTES del clic: si el alta llega a escribir y el test cae después, afterAll sabe qué borrar.
    pendiente = { nombreUsuario }
    test.info().annotations.push({ type: 'e2e-creado', description: `persona ${nombre} / usuario ${nombreUsuario}` })
    const alta = page.waitForResponse(esRespuesta('/api/usuarios', 'POST'))
    await page.getByRole('button', { name: 'Registrar usuario' }).click()
    const respuesta = await alta
    expect(respuesta.status(), 'POST /api/usuarios').toBe(201)
    expect(respuesta.request().postDataJSON()).toEqual({ nombre, nombreUsuario, roles: ['TECNICO'] })
    temporal = ((await respuesta.json()) as { value: string }).value
    expect(temporal).toMatch(/^[A-Za-z0-9]{10}$/)
    const ventana = page.getByRole('dialog', { name: 'Contraseña temporal' })
    await expect(ventana.getByLabel('Contraseña temporal')).toHaveValue(temporal)
    await page.keyboard.press('Escape')
    await expect(ventana).toBeHidden()
    // Sin mensaje de éxito (calco): el formulario se vacía.
    await expect(page.getByPlaceholder('Nombre visible en el ERP')).toHaveValue('')

    const creados = (await listaUsuarios(page)).filter((u) => u.nombreUsuario === nombreUsuario)
    expect(creados).toHaveLength(1)
    expect(creados[0]).toMatchObject({ nombre, roles: ['TECNICO'], activo: true })
    expect(creados[0].idTec, 'con Técnico se le crea su ficha').not.toBeNull()
    idUsu = creados[0].idUsu
  })

  // A partir de aquí solo se deja escribir sobre el usuario de prueba (patrón soloBorrar de pedidos.spec.ts).
  const propias = new Set([`/api/usuarios/${idUsu}`, `/api/usuarios/${idUsu}/activar`, `/api/usuarios/${idUsu}/desactivar`])
  await page.route('**/api/usuarios/**', (route) => {
    const req = route.request()
    if (req.method() !== 'GET' && !propias.has(new URL(req.url()).pathname)) return route.abort()
    return route.continue()
  })
  const fila = page.getByRole('row').filter({ hasText: nombre })

  await test.step('fila nueva con su etiqueta, desactivar y activar con el candado', async () => {
    await expect(fila).toHaveCount(1)
    await expect(fila).toContainText(nombreUsuario)
    await expect(fila.locator('[data-columna="roles"]')).toHaveText('Técnico')
    await expect(fila.getByText('Activo', { exact: true })).toBeVisible()

    const desactivar = page.waitForResponse(esRespuesta(`/api/usuarios/${idUsu}/desactivar`, 'PATCH'))
    await fila.getByRole('button', { name: 'Desactivar acceso' }).click()
    expect((await desactivar).status(), `PATCH /api/usuarios/${idUsu}/desactivar`).toBe(204)
    await expect(fila.getByText('Inactivo', { exact: true })).toBeVisible()

    const activar = page.waitForResponse(esRespuesta(`/api/usuarios/${idUsu}/activar`, 'PATCH'))
    await fila.getByRole('button', { name: 'Activar acceso' }).click()
    expect((await activar).status(), `PATCH /api/usuarios/${idUsu}/activar`).toBe(204)
    await expect(fila.getByText('Activo', { exact: true })).toBeVisible()
    await expect(fila.getByRole('button', { name: 'Desactivar acceso' })).toBeVisible()
  })

  await test.step('CREAR_USUARIO en «Logs» filtrando por acción y por el día de hoy', async () => {
    const hoy = hoyMadrid()
    await irAGestion(page, 'Logs')
    await expect(page).toHaveURL(/\/gestion\/logs$/)
    await expect(page.getByText('Log de actividad', { exact: true })).toBeVisible()
    await page.getByLabel('Desde:').fill(hoy)
    await page.getByLabel('Hasta:').fill(hoy)

    // La espera se registra ANTES de elegir la acción y exige los tres filtros y el tope de 1.000 en la query.
    const filtrada = page.waitForResponse((r) => {
      const u = new URL(r.url())
      return u.pathname === '/api/logs' && r.request().method() === 'GET' && u.searchParams.get('accion') === 'CREAR_USUARIO'
        && u.searchParams.get('desde') === hoy && u.searchParams.get('hasta') === hoy && u.searchParams.get('limite') === '1000'
    })
    await page.getByPlaceholder('Acción...').fill('CREAR_USUARIO')
    await page.getByRole('option', { name: 'CREAR_USUARIO', exact: true }).click()
    expect((await filtrada).ok(), 'GET /api/logs?accion=CREAR_USUARIO').toBe(true)

    // El autor (el admin, que no sale en el filtro de usuarios) se comprueba en la celda Usuario.
    const detalle = `NOMBRE_USUARIO: ${nombreUsuario}, NOMBRE: ${nombre}, ROLES: [TECNICO]`
    const filaLog = page.getByRole('row').filter({ hasText: detalle })
    await expect(filaLog).toHaveCount(1)
    await expect(filaLog.getByRole('cell').nth(1)).toHaveText(admin.usuario)
    await expect(filaLog).toContainText('CREAR_USUARIO')

    // Buscador en memoria (sin volver al servidor) y detalle por doble clic.
    await page.getByPlaceholder('Buscar...').fill(nombreUsuario)
    await expect(filaLog).toHaveCount(1)
    await filaLog.dblclick()
    const popup = page.getByRole('dialog', { name: 'Detalle del log' })
    await expect(popup).toContainText(detalle)
    await page.keyboard.press('Escape')
    await expect(popup).toBeHidden()
  })

  await test.step('el usuario de prueba cambia la contraseña del alta al entrar, luego desde el menú, y vuelve a entrar', async () => {
    await cerrarSesion(page)
    // La contraseña del alta es temporal: el primer inicio de sesión lleva a la pantalla de cambio obligatorio.
    await entrarConTemporal(page, nombreUsuario, temporal, clave) // inicio de sesión 2/4
    await cambiarPassword(page, clave, claveNueva)
    await cerrarSesion(page)
    // Ya con una contraseña propia, entra directo en la aplicación: la marca de temporal se retiró al cambiarla.
    await entrarCon(page, nombreUsuario, claveNueva) // inicio de sesión 3/4
    await cerrarSesion(page)
  })

  await test.step('el ADMIN lo borra desde la papelera', async () => {
    await entrarCon(page, admin.usuario, admin.clave) // inicio de sesión 4/4
    await irAGestion(page, 'Usuarios')
    await expect(fila).toHaveCount(1)
    const comprobacion = page.waitForResponse(esRespuesta(`/api/usuarios/${idUsu}/tiene-historial`, 'GET'))
    await fila.locator('button:has(img[src="/borrar.png"])').click()
    const tiene = await comprobacion
    expect(tiene.ok()).toBe(true)
    expect(await tiene.json()).toEqual({ value: false })

    const confirmar = page.getByRole('dialog', { name: 'Eliminar usuario' })
    await expect(confirmar).toContainText(`¿Eliminar a "${nombre}" definitivamente?`)
    const borrado = page.waitForResponse(esRespuesta(`/api/usuarios/${idUsu}`, 'DELETE'))
    await confirmar.getByRole('button', { name: 'Eliminar', exact: true }).click()
    expect((await borrado).status(), `DELETE /api/usuarios/${idUsu}`).toBe(204)
    pendiente = null
    await expect(fila).toHaveCount(0)
  })
})

/**
 * Limpieza por la API si el test cayó con el usuario de prueba creado. Busca por el nombre de usuario EXACTO y borra solo
 * esa fila; los fallos se señalan con expect.soft nombrando la ruta, sin tapar el fallo original.
 */
test.afterAll(async ({ playwright }, testInfo) => {
  const restante = pendiente
  const usuario = process.env.ADMIN_USER
  const clave = process.env.ADMIN_PASS
  if (!restante || !usuario || !clave) return
  // El test ya ha gastado hasta cuatro inicios de sesión; nginx admite 5 por minuto con ráfaga de 3 (uno nuevo cada 12 s).
  await new Promise((r) => setTimeout(r, 12_000))
  const ctx = await playwright.request.newContext({ baseURL: testInfo.project.use.baseURL })
  try {
    const login = await ctx.post('/api/auth/login', { data: { usuario, password: clave } })
    expect.soft(login.status(), 'limpieza POST /api/auth/login').toBe(200)
    if (!login.ok()) return
    const { token } = (await login.json()) as { token: string }
    const headers = { Authorization: `Bearer ${token}` }
    const lista = await ctx.get('/api/usuarios', { headers })
    expect.soft(lista.status(), 'limpieza GET /api/usuarios').toBe(200)
    if (!lista.ok()) return
    const quedan = ((await lista.json()) as UsuarioApi[]).filter((u) => u.nombreUsuario === restante.nombreUsuario)
    for (const u of quedan) {
      const ruta = `/api/usuarios/${u.idUsu}`
      const r = await ctx.delete(ruta, { headers })
      expect.soft(r.status(), `limpieza DELETE ${ruta}`).toBe(204)
    }
  } finally {
    await ctx.dispose()
  }
})
