import { expect, test, type APIRequestContext } from '@playwright/test'
import { credenciales } from './credenciales.ts'

/**
 * Horario por técnico (1.11.0, spec 2026-12-15-horario-por-tecnico). Solo contra PREPRODUCCIÓN (letrero). ESCRIBE: con
 * E2E_USER crea por la API una asignación de Reparación de un IMEI sintético para E2E_TEC_PRUEBA; con ADMIN_USER le pone a
 * ese técnico un periodo de 8:30 a 14:30 TODOS los días desde hoy (así no depende del día en que se corre) y comprueba que
 * su % en la carga pasa a ir sobre 6 h, y que el diálogo de Usuarios lo enseña. afterAll borra el periodo, la asignación y
 * el teléfono. Si el técnico ya tiene un periodo con fecha de hoy, se salta (no se toca lo que no es suyo).
 */
test.describe.configure({ mode: 'serial' })
test.use({ storageState: { cookies: [], origins: [] } })

const LETRERO_PRE = 'PREPRODUCCIÓN · datos de prueba'
type Sesion = { ctx: APIRequestContext; headers: Record<string, string> }
type Fila = { idTec: number; nombre: string; pctPendiente: number; pctHecho: number; horasHoy: number; horarioPropio: boolean; sinJornada: boolean }

let tec: Sesion | null = null
let adm: Sesion | null = null
let creada: { imei: string; idRep: string | null } | null = null
let periodo: { idUsu: number; desde: string } | null = null

const hoyIso = () => {
  const f = new Date()
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`
}
const fmtFecha = (iso: string) => iso.split('-').reverse().join('/')

async function sesion(playwright: { request: { newContext: (o: { baseURL: string }) => Promise<APIRequestContext> } }, baseURL: string, usuario: string, password: string): Promise<Sesion> {
  const ctx = await playwright.request.newContext({ baseURL })
  const login = await ctx.post('/api/auth/login', { data: { usuario, password } })
  expect(login.status(), `POST /api/auth/login (${usuario})`).toBe(200)
  const { token } = (await login.json()) as { token: string }
  return { ctx, headers: { Authorization: `Bearer ${token}` } }
}

test.beforeAll(async ({ playwright, browser }, testInfo) => {
  const baseURL = testInfo.project.use.baseURL as string
  // Antes de escribir NADA: el letrero de PREPRODUCCIÓN (como panel-carga.spec.ts), con el login del administrador.
  if (process.env.E2E_USER && process.env.E2E_PASS && process.env.ADMIN_USER && process.env.ADMIN_PASS) {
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
    if (adm && periodo) {
      const r = await adm.ctx.delete(`/api/usuarios/${periodo.idUsu}/horario/${periodo.desde}`, { headers: adm.headers })
      expect.soft([204, 404], 'limpieza DELETE del periodo').toContain(r.status())
    }
    if (tec && creada) {
      if (creada.idRep) {
        const ruta = `/api/reparaciones/asignaciones/${creada.idRep}`
        if ((await tec.ctx.get(ruta, { headers: tec.headers })).ok()) {
          const r = await tec.ctx.delete(ruta, { headers: tec.headers, data: { motivo: 'Limpieza del smoke e2e' } })
          expect.soft(r.status(), `limpieza DELETE ${ruta}`).toBe(204)
        }
      }
      const t = await tec.ctx.delete(`/api/telefonos/${creada.imei}`, { headers: tec.headers })
      expect.soft([204, 404], 'limpieza DELETE del teléfono').toContain(t.status())
    }
  } finally {
    await tec?.ctx.dispose()
    await adm?.ctx.dispose()
  }
})

async function filaDe(idTec: number): Promise<Fila> {
  const r = await tec!.ctx.get('/api/reparaciones/carga-tecnicos', { headers: tec!.headers })
  expect(r.status(), 'GET /api/reparaciones/carga-tecnicos').toBe(200)
  const fila = ((await r.json()) as { total: Fila[] }).total.find((f) => f.idTec === idTec)
  if (!fila) throw new Error(`El técnico ${idTec} no sale en la carga`)
  return fila
}

test('un horario de 6 h cambia el % de la carga y sale en el diálogo de Usuarios', async ({ page }) => {
  credenciales('E2E_USER', 'E2E_PASS')
  const admin = credenciales('ADMIN_USER', 'ADMIN_PASS')
  const nombreTec = process.env.E2E_TEC_PRUEBA
  test.skip(!nombreTec, 'Falta E2E_TEC_PRUEBA')
  const hoy = hoyIso()

  // El técnico y su usuario.
  const activos = (await (await tec!.ctx.get('/api/tecnicos/activos', { headers: tec!.headers })).json()) as { idTec: number; nombre: string }[]
  const idTec = activos.find((t) => t.nombre === nombreTec)?.idTec
  if (!idTec) throw new Error(`No hay un técnico activo llamado «${nombreTec}»`)
  const usuarios = (await (await adm!.ctx.get('/api/usuarios', { headers: adm!.headers })).json()) as { idUsu: number; idTec: number | null; horarioDias: unknown[] | null }[]
  const usuario = usuarios.find((u) => u.idTec === idTec)
  const idUsu = usuario?.idUsu
  if (!idUsu) throw new Error(`El técnico ${idTec} no tiene usuario`)
  const antes = (await (await adm!.ctx.get(`/api/usuarios/${idUsu}/horario`, { headers: adm!.headers })).json()) as { desde: string }[]
  test.skip(antes.some((p) => p.desde === hoy), 'El técnico ya tiene un periodo con fecha de hoy: no se toca')
  test.skip(!!usuario?.horarioDias, 'El técnico de prueba ya tiene un horario propio vigente (un periodo anterior): este test necesita uno sin horario propio y no toca lo que no es suyo')

  // Una asignación para que tenga carga.
  const imei = `000000${String(Date.now()).slice(-9)}`
  creada = { imei, idRep: null } // desde ya: si el lote responde pero la fila no aparece, afterAll borra por IMEI
  const lote = await tec!.ctx.post('/api/asignaciones/lote', {
    headers: { ...tec!.headers, 'Idempotency-Key': `e2e-horario-${imei}` },
    data: { telefonos: [{ imei, modelo: '13', idCli: null, clienteExplicito: false }],
            asignaciones: [{ imei, categoria: 'R', idTec, comentario: 'e2e horario por técnico', esChasis: false }] },
  })
  expect(lote.status(), 'POST /api/asignaciones/lote').toBe(200)
  const rep = ((await lote.json()) as { creadas: { idRep: string; imei: string; categoria: string }[] }).creadas.find((c) => c.imei === imei)
  if (!rep) throw new Error('El lote no creó la asignación')
  creada.idRep = rep.idRep

  const sinHorario = await filaDe(idTec)

  // 8:30–14:30 todos los días, desde hoy.
  const dias = [1, 2, 3, 4, 5, 6, 7].map((dia) => ({ dia, entrada: '08:30', salida: '14:30' }))
  periodo = { idUsu, desde: hoy } // antes del PUT: el DELETE de afterAll tolera 404
  const put = await adm!.ctx.put(`/api/usuarios/${idUsu}/horario/${hoy}`, { headers: adm!.headers, data: { taller: false, dias } })
  expect(put.status(), 'PUT del periodo').toBe(200)

  const conHorario = await filaDe(idTec)
  expect(conHorario.horasHoy).toBe(6)
  expect(conHorario.horarioPropio).toBe(true)
  expect(conHorario.sinJornada).toBe(false)
  const total = (f: Fila) => f.pctHecho + f.pctPendiente
  if (sinHorario.horasHoy > 0) expect(total(conHorario)).toBeCloseTo(total(sinHorario) * sinHorario.horasHoy / 6, 1)
  else expect(total(conHorario)).toBeGreaterThan(0)

  // La pantalla de Usuarios.
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(admin.usuario)
  await page.getByPlaceholder('Contraseña').fill(admin.clave)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page.getByText('FSGR:')).toBeVisible()
  await page.goto('/gestion/usuarios')
  const nombreEscapado = (nombreTec ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const filaUsuario = page.getByRole('row', { name: new RegExp(`^${nombreEscapado}`) })
  await expect(filaUsuario.getByText('L–D 8:30–14:30')).toBeVisible()
  await filaUsuario.getByRole('button', { name: 'Horario' }).click()
  await expect(page.getByRole('heading', { name: `Horario de ${nombreTec}` })).toBeVisible()
  await expect(page.getByText(`Desde el ${fmtFecha(hoy)} en adelante`)).toBeVisible()
})
