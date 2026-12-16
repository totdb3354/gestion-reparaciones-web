import { expect, test, type Page } from '@playwright/test'
import { credenciales } from './credenciales.ts'

// imeis-componentes.spec.ts (1.10.0, spec 2026-12-15-imeis-componentes-design.md): en Reparaciones › IMEIs, la celda «Trabajos»
// cuenta trabajos (no filas de pieza) y enseña debajo las piezas usadas; al pasar el ratón sale el desglose y al pulsar, la
// ventana «Trabajos de <IMEI>»; al cerrarla, el tooltip no se abre solo. Solo LEE: toma de la API tres IMEIs reales (uno
// con dos o más piezas, uno con una pieza reutilizada y un IMEI solo de glass) y mira la pantalla; no guarda nada ni limpia.
// Como todas las E2E, solo contra PREPRODUCCIÓN: se niega a seguir sin el letrero.
const LETRERO_PRE = 'PREPRODUCCIÓN · datos de prueba'

type Fila = { idRep: string; imei: string; tipoComponente: string | null; esReutilizado: boolean }

/** GET con el token de la sesión de la página (patrón de esim-descripcion.spec.ts). */
async function leer<T>(page: Page, ruta: string): Promise<T> {
  return page.evaluate(async (r) => {
    const sesion = JSON.parse(localStorage.getItem('fsgr.sesion') ?? '{}') as { token?: string }
    const res = await fetch(r, { headers: { Authorization: `Bearer ${sesion.token}` } })
    if (!res.ok) throw new Error(`GET ${r} respondió ${res.status}`)
    return res.json()
  }, ruta) as Promise<T>
}

const imei15 = (i: string) => /^\d{15}$/.test(i)

/** «2 Rep · 1 Glass · 1 Pul» con los IDs distintos de cada tipo, omitiendo los ceros (como resumenTipos). */
function recuento(rep: Fila[], glass: Fila[], pul: Fila[], imei: string): string {
  const n = (filas: Fila[]) => new Set(filas.filter((f) => f.imei === imei).map((f) => f.idRep)).size
  const partes: string[] = []
  if (n(rep)) partes.push(`${n(rep)} Rep`)
  if (n(glass)) partes.push(`${n(glass)} Glass`)
  if (n(pul)) partes.push(`${n(pul)} Pul`)
  return partes.join(' · ')
}

async function filaDe(page: Page, imei: string) {
  // Con los datos de preprod, los tres historiales tardan segundos en llegar: se espera a los tres antes de tocar la fila
  // (con la lista a medias, la fila se vuelve a pintar y el ratón puede llegar antes que el tooltip).
  const historiales = ['/api/reparaciones/historial', '/api/glass/historial', '/api/pulidos/historial'].map((r) =>
    page.waitForResponse((res) => new URL(res.url()).pathname === r && res.ok(), { timeout: 60_000 }))
  await page.goto('/reparaciones/imeis')
  await Promise.all(historiales)
  await page.getByPlaceholder('Filtrar por IMEI').fill(imei)
  const fila = page.getByRole('row').filter({ hasText: imei })
  await expect(fila).toHaveCount(1, { timeout: 30_000 })
  return fila
}

test('IMEIs: recuento por trabajos, piezas en la segunda línea, tooltip, ventana y sin tooltip al cerrarla', async ({ page }) => {
  // Carga la pantalla tres veces con los historiales reales de preprod (varios segundos cada una).
  test.setTimeout(180_000)
  const { usuario, clave } = credenciales('E2E_USER', 'E2E_PASS')
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(usuario)
  await page.getByPlaceholder('Contraseña').fill(clave)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page.getByText('FSGR:')).toBeVisible()
  expect(await page.getByText(LETRERO_PRE).isVisible(), `solo corre contra PREPRODUCCIÓN (letrero «${LETRERO_PRE}»)`).toBe(true)

  const rep = await leer<Fila[]>(page, '/api/reparaciones/historial')
  const glass = await leer<Fila[]>(page, '/api/glass/historial')
  const pul = await leer<Fila[]>(page, '/api/pulidos/historial')

  // 1. Un IMEI con dos o más piezas distintas. El formulario guarda una reparación (un ID) por pieza, así que son varias
  //    reparaciones del mismo IMEI; el recuento es el de IDs distintos.
  const piezasPorImei = new Map<string, Fila[]>()
  for (const f of rep) if (imei15(f.imei) && f.tipoComponente) piezasPorImei.set(f.imei, [...(piezasPorImei.get(f.imei) ?? []), f])
  const [idVarias, filasVarias] = [...piezasPorImei].find(([, fs]) => fs.length <= 6 && new Set(fs.map((f) => f.tipoComponente)).size >= 2) ?? []
  // 2. Una pieza reutilizada.
  const reutilizada = rep.find((f) => imei15(f.imei) && f.tipoComponente && f.esReutilizado)
  // 3. Un IMEI solo de glass (sin reparaciones ni pulidos).
  const soloGlass = glass.find((g) => imei15(g.imei) && !rep.some((r) => r.imei === g.imei) && !pul.some((p) => p.imei === g.imei))
  test.skip(!idVarias || !reutilizada || !soloGlass, 'El historial de preprod no tiene los tres casos (varias piezas, reutilizada, solo glass)')
  console.log(`CASOS varias piezas: ${filasVarias![0].imei} (${idVarias}) · reutilizada: ${reutilizada!.imei} (${reutilizada!.idRep}) · solo glass: ${soloGlass!.imei}`)

  // 1. Recuento por IDs distintos y las piezas de ese IMEI en la segunda línea; tooltip y ventana con el desglose.
  const imei1 = filasVarias![0].imei
  const fila1 = await filaDe(page, imei1)
  const celda1 = fila1.getByTestId('piezas-trabajos')
  await expect(fila1).toContainText(recuento(rep, glass, pul, imei1))
  for (const f of filasVarias!) await expect(celda1).toContainText(f.tipoComponente!)
  await celda1.hover()
  const tooltip = page.locator('[data-slot=tooltip-content]')
  await expect(tooltip).toBeVisible()
  await expect(tooltip).toContainText('Reparación ·')
  for (const f of filasVarias!) await expect(tooltip).toContainText(f.tipoComponente!)
  await celda1.click()
  const ventana = page.getByRole('dialog', { name: `Trabajos de ${imei1}` })
  await expect(ventana).toBeVisible()
  const texto = await ventana.locator('textarea').inputValue()
  for (const f of filasVarias!) expect(texto, 'la ventana lleva cada pieza').toContain(f.tipoComponente!)
  await page.keyboard.press('Escape')
  await expect(ventana).toHaveCount(0)
  await page.mouse.move(5, 5)
  await page.waitForTimeout(900)
  await expect(tooltip, 'al cerrar la ventana el tooltip no se abre solo').toHaveCount(0)

  // 2. La reutilizada, con «(reut.)».
  const fila2 = await filaDe(page, reutilizada!.imei)
  const literal = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  await expect(fila2.getByTestId('piezas-trabajos')).toContainText(new RegExp(`${literal(reutilizada!.tipoComponente!)}( ×\\d+)? \\(reut\\.\\)`))

  // 3. Solo glass: el recuento y sin segunda línea.
  const fila3 = await filaDe(page, soloGlass!.imei)
  await expect(fila3).toContainText(recuento(rep, glass, pul, soloGlass!.imei))
  await expect(fila3.getByTestId('piezas-trabajos')).toHaveCount(0)
})
