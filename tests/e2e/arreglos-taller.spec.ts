import { expect, test, type Page } from '@playwright/test'
import { credenciales } from './credenciales.ts'

// arreglos-taller.spec.ts (1.17.2): lo que solo se ve con la base de verdad. Quitar una incidencia borra solo las asignaciones que
// vienen de ella (por la ruta de la web nueva y por la de antes) y completar pulidos en lote es todo o nada y solo de los propios.
// Solo contra PREPRODUCCIÓN (se niega sin el letrero), con IMEIs sintéticos distintos en cada ejecución; al acabar los borra.
const LETRERO_PRE = 'PREPRODUCCIÓN · datos de prueba'
const NOTA = 'e2e arreglos 1.17.2'

type Respuesta = { estado: number; cuerpo: unknown }
type Creada = { idRep: string; imei: string; idTec: number; categoria: string }
type Trabajo = { idRep: string }

const marca = String(Date.now()).slice(-9)
const IMEI_INCIDENCIA = `00000${marca}5`
const IMEI_PULIDO = `00000${marca}6`

/** Una petición a la API con el token de la sesión de la página (patrón de cambiar-tipo.spec.ts). */
async function pedir(page: Page, metodo: string, ruta: string, cuerpo?: unknown, cabeceras: Record<string, string> = {}): Promise<Respuesta> {
  return page.evaluate(async ({ metodo, ruta, cuerpo, cabeceras }) => {
    const sesion = JSON.parse(localStorage.getItem('fsgr.sesion') ?? '{}') as { token?: string }
    const res = await fetch(ruta, {
      method: metodo,
      headers: { Authorization: `Bearer ${sesion.token}`, 'Content-Type': 'application/json', ...cabeceras },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    })
    const texto = await res.text()
    let leido: unknown = texto
    try { leido = texto ? JSON.parse(texto) : null } catch { /* no es JSON: se queda el texto */ }
    return { estado: res.status, cuerpo: leido }
  }, { metodo, ruta, cuerpo, cabeceras })
}

const idsDe = async (page: Page, imei: string) =>
  ((await pedir(page, 'GET', `/api/reparaciones/imei/${imei}`)).cuerpo as Trabajo[]).map((t) => t.idRep)

/** Las asignaciones abiertas de ese IMEI en una de las listas de pendientes. */
const abiertas = async (page: Page, ruta: string, imei: string) =>
  ((await pedir(page, 'GET', ruta)).cuerpo as { idRep: string; imei: string }[]).filter((f) => f.imei === imei).map((f) => f.idRep)

/** Si esa reparación sale como incidencia en el historial. La fila se busca dentro de la página: traer aquí el historial entero de
 *  preprod (miles de filas) tarda más de 10 s. */
const esIncidenciaEnHistorial = (page: Page, idRep: string) => page.evaluate(async (id) => {
  const sesion = JSON.parse(localStorage.getItem('fsgr.sesion') ?? '{}') as { token?: string }
  const res = await fetch('/api/reparaciones/historial', { headers: { Authorization: `Bearer ${sesion.token}` } })
  return ((await res.json()) as { idRep: string; esIncidencia: boolean }[]).find((f) => f.idRep === id)?.esIncidencia
}, idRep)

test.describe('1.17.2: incidencias y pulidos en lote', () => {
  test.describe.configure({ mode: 'serial' })
  let pagina: Page
  let enPreprod = false
  let yo: number
  let tecnico: number

  async function asignar(imei: string, categoria: 'R' | 'P', idTec: number): Promise<string> {
    const r = await pedir(pagina, 'POST', '/api/asignaciones/lote', {
      telefonos: [{ imei, modelo: '13', idCli: null, clienteExplicito: false }],
      asignaciones: [{ imei, categoria, idTec, comentario: NOTA, esChasis: false }],
    }, { 'Idempotency-Key': `e2e-arreglos-${categoria}-${idTec}-${Date.now()}` })
    expect(r.estado, 'POST /api/asignaciones/lote').toBe(200)
    const creadas = (r.cuerpo as { creadas: Creada[] }).creadas
    expect(creadas, 'el lote crea justo una asignación').toHaveLength(1)
    return creadas[0].idRep
  }

  test.beforeAll(async ({ browser, playwright }, testInfo) => {
    const jefe = credenciales('E2E_USER', 'E2E_PASS')
    const tec = credenciales('TEC_USER', 'TEC_PASS')
    pagina = await browser.newPage({ baseURL: testInfo.project.use.baseURL })
    await pagina.goto('/login')
    await pagina.getByPlaceholder('Usuario').fill(jefe.usuario)
    await pagina.getByPlaceholder('Contraseña').fill(jefe.clave)
    await pagina.getByRole('button', { name: 'Iniciar Sesión' }).click()
    await expect(pagina.getByText('FSGR:')).toBeVisible()
    expect(await pagina.getByText(LETRERO_PRE).isVisible(), `solo corre contra PREPRODUCCIÓN (letrero «${LETRERO_PRE}»)`).toBe(true)
    enPreprod = true
    yo = (await pagina.evaluate(() => (JSON.parse(localStorage.getItem('fsgr.sesion') ?? '{}') as { idTec?: number }).idTec))!
    expect(typeof yo, 'idTec del supertécnico').toBe('number')
    const ctx = await playwright.request.newContext({ baseURL: testInfo.project.use.baseURL })
    try {
      const login = await ctx.post('/api/auth/login', { data: { usuario: tec.usuario, password: tec.clave } })
      expect(login.status(), 'POST /api/auth/login (técnico, por API)').toBe(200)
      tecnico = ((await login.json()) as { idTec: number }).idTec
    } finally {
      await ctx.dispose()
    }
    expect(typeof tecnico, 'idTec del técnico').toBe('number')
    expect(tecnico, 'hacen falta dos técnicos distintos').not.toBe(yo)
  })

  test.afterAll(async () => {
    try {
      if (!pagina || !enPreprod) return
      for (const imei of [IMEI_INCIDENCIA, IMEI_PULIDO]) {
        const ids = await idsDe(pagina, imei)
        // Los trabajos cerrados (R…, P…) antes que las asignaciones (A…, AP…).
        for (const id of [...ids.filter((i) => !i.startsWith('A')), ...ids.filter((i) => i.startsWith('A'))]) {
          const b = await pedir(pagina, 'DELETE', `/api/reparaciones/${id}`, { motivo: 'E2E: limpieza' })
          expect.soft(b.estado, `limpieza DELETE /api/reparaciones/${id}`).toBe(204)
        }
        expect.soft(await idsDe(pagina, imei), `limpieza: sin trabajos del IMEI ${imei}`).toEqual([])
        expect.soft((await pedir(pagina, 'DELETE', `/api/telefonos/${imei}`)).estado, `limpieza DELETE /api/telefonos/${imei}`).toBe(204)
      }
    } finally {
      await pagina?.close()
    }
  })

  test('quitar la incidencia no toca la otra asignación del mismo móvil, por las dos rutas', async () => {
    test.setTimeout(90_000)
    const normal = await asignar(IMEI_INCIDENCIA, 'R', yo)
    // Un trabajo cerrado con «otra acción» (componente «otro», cantidad 0: no mueve stock), como corrección de gestión.
    const agrupados = (await pedir(pagina, 'GET', '/api/componentes/agrupados')).cuerpo as Record<string, { idCom: number; activo: boolean }[]>
    const otro = (agrupados.otro ?? []).find((c) => c.activo)
    expect(otro, 'un componente «otro» activo').toBeDefined()
    const hecha = await pedir(pagina, 'POST', '/api/reparaciones/completa', {
      filas: [{ idCom: otro!.idCom, cantidad: 0, reutilizado: false, observacion: NOTA, prefijo: 'otro', esSolicitud: false,
        descripcionSolicitud: null, estadoSolicitud: null, enCamino: false }],
      imei: IMEI_INCIDENCIA, idTec: tecnico, idRepAnterior: null, idAsignacion: null, categoria: 'R',
    }, { 'Idempotency-Key': `e2e-arreglos-completa-${marca}` })
    expect(hecha.estado, 'POST /api/reparaciones/completa').toBe(201)
    const cerrada = (await idsDe(pagina, IMEI_INCIDENCIA)).find((id) => id.startsWith('R'))
    expect(cerrada, 'la reparación cerrada').toBeDefined()

    const rutas = [
      `/api/reparacion-componentes/${cerrada}/incidencia`, // la papelera desde la 1.17.2
      `/api/reparaciones/imei/${IMEI_INCIDENCIA}/incidencia-activa?tipo=R`, // la de las pestañas que aún no se han recargado
    ]
    for (const [n, ruta] of rutas.entries()) {
      const marcar = await pedir(pagina, 'POST', `/api/reparaciones/${cerrada}/incidencia`,
        { comentario: NOTA, imei: IMEI_INCIDENCIA, idTec: tecnico }, { 'Idempotency-Key': `e2e-arreglos-incidencia-${marca}-${n}` })
      expect(marcar.estado, 'marcar la incidencia').toBe(201)
      expect(await abiertas(pagina, '/api/reparaciones/asignaciones', IMEI_INCIDENCIA), 'la normal y la de la incidencia').toHaveLength(2)

      expect((await pedir(pagina, 'DELETE', ruta)).estado, `DELETE ${ruta}`).toBe(204)
      expect(await abiertas(pagina, '/api/reparaciones/asignaciones', IMEI_INCIDENCIA), `tras ${ruta} queda solo la normal`).toEqual([normal])
      expect(await esIncidenciaEnHistorial(pagina, cerrada!), 'deja de ser incidencia en el historial').toBe(false)
    }
  })

  test('completar pulidos en lote: solo los propios y todo o nada', async () => {
    const mio = await asignar(IMEI_PULIDO, 'P', yo)
    const ajeno = await asignar(IMEI_PULIDO, 'P', tecnico)
    const completar = (ids: string[]) => pedir(pagina, 'POST', '/api/pulidos/asignaciones/completar-lote', { ids })
    const pendientes = async () => (await abiertas(pagina, '/api/pulidos/asignaciones', IMEI_PULIDO)).sort()

    expect((await completar([mio, ajeno])).estado, 'con uno de otro técnico').toBe(403)
    expect(await pendientes(), 'no se completa ninguno').toEqual([mio, ajeno].sort())
    expect((await completar([mio, 'A20260101_1'])).estado, 'con algo que no es un pulido').toBe(422)
    expect(await pendientes()).toEqual([mio, ajeno].sort())

    expect((await completar([mio])).estado, 'el propio').toBe(204)
    expect(await pendientes()).toEqual([ajeno])
    expect((await completar([mio])).estado, 'ya completado').toBe(409)
  })
})
