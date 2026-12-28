import { expect, test, type APIRequestContext } from '@playwright/test'
import { entrar } from './entrar.ts'

/**
 * «Sale hoy a las…» (1.20.0, spec 2026-12-28-salida-del-dia). Solo contra PREPRODUCCIÓN (letrero). ESCRIBE: con ADMIN_USER
 * marca una salida de hoy para E2E_TEC_PRUEBA (su nombre, como en el resto de E2E) y comprueba que horasHoy y salidaHoy de
 * su fila de la carga cambian y vuelven al quitarla; luego un rango, y quitarlo entero. afterAll quita lo que haya marcado
 * (quedan sus líneas SALIDA_DIA en el Log). Se salta si hoy no trabaja o si ya tenía alguna salida marcada: no se toca lo
 * que no es suyo. La última prueba solo lee: lo hecho hoy por pieza o tarea de la burbuja (spec §8.2).
 */
test.describe.configure({ mode: 'serial' })
test.use({ storageState: { cookies: [], origins: [] } })

const LETRERO_PRE = 'PREPRODUCCIÓN · datos de prueba'
const MSG_SALIDA = 'La salida va en cuartos de hora, de 6:00 a 21:00.'
const TECNICO = process.env.E2E_TEC_PRUEBA

type Dia = { fecha: string; entrada: string; salidaNormal: string }
type Vista = {
  hoy: string
  entradaHoy: string | null
  salidaNormalHoy: string | null
  dias: Dia[]
  marcadas: { fecha: string; salida: string; por: string | null }[]
  saltados: { fecha: string; entrada: string }[]
}
type Linea = { tarea: string; cantidad: number; detalle: string | null }
type Fila = { idTec: number; horasHoy: number; salidaHoy: string | null; hechoPorTarea: Linea[] | null }
/** Cuerpo del PUT: o la salida (con «hasta», o sin él para solo hoy), o los días a quitar. Lo que no va, se omite. */
type Cambio = { salida: string; hasta?: string } | { quitar: string[] }

let adm: { ctx: APIRequestContext; headers: Record<string, string> } | null = null
let idTec = 0
/** Días que la prueba ha podido marcar: se apuntan antes de cada PUT y afterAll los quita (quitar uno sin marcar no hace nada). */
const marcados = new Set<string>()

const aMin = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))
/** Horas del día como en el servidor: salida − entrada, menos 30 min de comida si pasa de 6 h. */
const horas = (entrada: string, salida: string) => {
  const min = aMin(salida) - aMin(entrada)
  return (min > 360 ? min - 30 : min) / 60
}
/** Una salida en cuarto de hora que se guarda en todos esos días: posterior a su entrada y distinta de su salida normal. */
const salidaPara = (dias: Dia[]) =>
  ['18:15', '19:45', '17:45', '20:15', '20:45'].find((s) => dias.every((d) => aMin(s) > aMin(d.entrada) && s !== d.salidaNormal))

test.beforeAll(async ({ playwright, browser }, testInfo) => {
  const baseURL = testInfo.project.use.baseURL as string
  test.skip(!process.env.ADMIN_USER || !process.env.ADMIN_PASS || !TECNICO, 'Faltan ADMIN_USER, ADMIN_PASS o E2E_TEC_PRUEBA')
  // Antes de escribir NADA: el letrero de PREPRODUCCIÓN, con el login del administrador (como horario-tecnico.spec.ts).
  const nav = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } })
  try {
    const pag = await nav.newPage()
    await entrar(pag, process.env.ADMIN_USER!, process.env.ADMIN_PASS!)
    expect(await pag.getByText(LETRERO_PRE).isVisible(), `solo corre contra PREPRODUCCIÓN (letrero «${LETRERO_PRE}»)`).toBe(true)
  } finally {
    await nav.close()
  }
  const ctx = await playwright.request.newContext({ baseURL })
  const login = await ctx.post('/api/auth/login', { data: { usuario: process.env.ADMIN_USER, password: process.env.ADMIN_PASS } })
  expect(login.status(), 'POST /api/auth/login').toBe(200)
  adm = { ctx, headers: { Authorization: `Bearer ${((await login.json()) as { token: string }).token}` } }
  const r = await ctx.get('/api/tecnicos/activos', { headers: adm.headers })
  expect(r.status(), 'GET /api/tecnicos/activos').toBe(200)
  const tecnico = ((await r.json()) as { idTec: number; nombre: string }[]).find((t) => t.nombre === TECNICO)
  // Un nombre mal puesto falla: saltarse el fichero entero parecería que todo va bien.
  if (!tecnico) throw new Error(`No hay un técnico activo llamado «${TECNICO}» (E2E_TEC_PRUEBA)`)
  idTec = tecnico.idTec
})

test.afterAll(async () => {
  try {
    if (adm && marcados.size) {
      const r = await cambiar({ quitar: [...marcados] })
      expect.soft(r.status(), 'limpieza: quitar lo marcado').toBe(200)
    }
  } finally {
    await adm?.ctx.dispose()
  }
})

const cambiar = (data: Cambio) => adm!.ctx.put(`/api/tecnicos/${idTec}/salidas`, { headers: adm!.headers, data })

async function vista(): Promise<Vista> {
  const r = await adm!.ctx.get(`/api/tecnicos/${idTec}/salidas`, { headers: adm!.headers })
  expect(r.status(), 'GET de las salidas').toBe(200)
  return (await r.json()) as Vista
}

async function carga(): Promise<{ total: Fila[]; pedidos: Fila[] }> {
  const r = await adm!.ctx.get('/api/reparaciones/carga-tecnicos', { headers: adm!.headers })
  expect(r.status(), 'GET /api/reparaciones/carga-tecnicos').toBe(200)
  return (await r.json()) as { total: Fila[]; pedidos: Fila[] }
}

async function fila(): Promise<Fila> {
  const f = (await carga()).total.find((x) => x.idTec === idTec)
  if (!f) throw new Error(`El técnico ${idTec} no sale en la carga`)
  return f
}

test('marcar hoy cambia sus horas del panel y quitarlo las devuelve', async () => {
  const v = await vista()
  // entradaHoy viene también en festivo o con el día marcado como que no viene; «dias» solo trae los que trabaja.
  const hoy = v.dias.find((d) => d.fecha === v.hoy)
  test.skip(!hoy, 'Hoy no trabaja (festivo, fin de semana, sin franja o no viene): no hay nada que probar')
  test.skip(v.marcadas.length > 0, 'Ya tiene salidas marcadas: no se tocan')
  const salida = salidaPara([hoy!])
  test.skip(!salida, 'Su horario de hoy no deja sitio a una salida de prueba')
  const antes = await fila()

  marcados.add(v.hoy)
  const r = await cambiar({ salida: salida! })
  expect(r.status(), 'PUT de solo hoy').toBe(200)
  expect(((await r.json()) as Vista).marcadas.map((m) => [m.fecha, m.salida])).toEqual([[v.hoy, salida]])
  const despues = await fila()
  expect(despues.salidaHoy).toBe(salida)
  expect(despues.horasHoy).toBeCloseTo(horas(hoy!.entrada, salida!), 5)

  const q = await cambiar({ quitar: [v.hoy] })
  expect(q.status(), 'PUT de quitar hoy').toBe(200)
  marcados.delete(v.hoy)
  const final = await fila()
  expect(final.salidaHoy).toBeNull()
  expect(final.horasHoy).toBeCloseTo(antes.horasHoy, 5)
})

test('un rango se marca en sus días y se quita entero', async () => {
  const v = await vista()
  test.skip(v.dias.length < 2 || v.marcadas.length > 0, 'Sin dos días laborables o con salidas marcadas')
  const dias = v.dias.slice(0, 3)
  const fechas = dias.map((d) => d.fecha)
  const salida = salidaPara(dias)
  test.skip(!salida, 'Su horario de esos días no deja sitio a una salida de prueba')

  fechas.forEach((f) => marcados.add(f))
  const r = await cambiar({ salida: salida!, hasta: fechas[fechas.length - 1] })
  expect(r.status(), 'PUT del rango').toBe(200)
  const tras = (await r.json()) as Vista
  expect(tras.marcadas.map((m) => [m.fecha, m.salida])).toEqual(fechas.map((f) => [f, salida]))
  expect(tras.saltados).toEqual([])

  const q = await cambiar({ quitar: fechas })
  expect(q.status(), 'PUT de quitar el rango').toBe(200)
  expect(((await q.json()) as Vista).marcadas).toEqual([])
  marcados.clear()
})

test('una salida que no va en cuartos de hora o fuera de 6:00-21:00 da 422 y no marca nada', async () => {
  const v = await vista()
  test.skip(v.marcadas.length > 0, 'Ya tiene salidas marcadas: no se tocan')
  marcados.add(v.hoy) // si el servidor la aceptara por error, afterAll la quita
  for (const salida of ['18:10', '05:45', '21:15']) {
    const r = await cambiar({ salida })
    expect(r.status(), `salida ${salida}`).toBe(422)
    expect(((await r.json()) as { message: string }).message, `salida ${salida}`).toBe(MSG_SALIDA)
  }
  expect((await vista()).marcadas).toEqual([])
  marcados.delete(v.hoy)
})

/** Orden fijo de «Hecho hoy» (spec §8.2.4). */
const ORDEN_HECHO = [
  'Batería', 'Chasis', 'Pantalla', 'Puerto de carga', 'Cámara', 'Face ID', 'Digitalizador', 'Tapa', 'Glass', 'Marco', 'Pulido',
  'Láser', 'Abrir y cerrar', 'Otro',
]

test('lo hecho hoy por pieza o tarea: en las dos listas, en orden, y Pedidos nunca pasa de Total (solo lee)', async () => {
  const c = await carga()
  for (const f of [...c.total, ...c.pedidos]) {
    // toBeTruthy y no not.toBeNull: si el servidor no mandara el campo, undefined también tiene que fallar.
    expect(f.hechoPorTarea, `técnico ${f.idTec}: null solo si la carga en puntos falló (mirar el log del servidor)`).toBeTruthy()
    const pos = f.hechoPorTarea!.map((l) => ORDEN_HECHO.indexOf(l.tarea))
    expect(pos.every((p) => p >= 0), `técnico ${f.idTec}: etiquetas de la tabla`).toBe(true)
    expect(pos, `técnico ${f.idTec}: en el orden fijo y sin repetir`).toEqual([...new Set(pos)].sort((a, b) => a - b))
    expect(f.hechoPorTarea!.every((l) => l.cantidad > 0), `técnico ${f.idTec}: sin líneas a cero`).toBe(true)
  }
  for (const p of c.pedidos) {
    const t = c.total.find((x) => x.idTec === p.idTec)
    for (const l of p.hechoPorTarea!)
      expect(l.cantidad, `técnico ${p.idTec}, ${l.tarea}: Pedidos ≤ Total`).toBeLessThanOrEqual(t?.hechoPorTarea?.find((x) => x.tarea === l.tarea)?.cantidad ?? 0)
  }
})
