import { expect, test, type Page } from '@playwright/test'
import { credenciales } from './credenciales.ts'
import { entrarEnPreprod } from './entrar.ts'
import { delPeriodo, esPendiente, visibles, type Fila } from './pedidos-comun.ts'

// pedidos-rango.spec.ts (0.9.38, spec 2026-11-23 «rango estricto»): con «Rango…», la tabla de Pedidos enseña solo las filas de esas
// fechas; los pendientes de otras fechas (que el servidor sigue mandando) salen en el aviso y «Ver» los enseña solos. Desde la 1.2.0 las
// filas que «ya no están» en ShippyPro no salen ni cuentan (salvo con el interruptor «Ver las que ya no están»). SOLO LEE: usa
// las filas que haya en preprod y calcula lo esperado desde /api/pedidos/filas. Solo contra PREPRODUCCIÓN (se niega sin el letrero).

async function filasApi(page: Page, desde: string, hasta: string): Promise<Fila[]> {
  return page.evaluate(async ([d, h]) => {
    const sesion = JSON.parse(localStorage.getItem('fsgr.sesion') ?? '{}') as { token?: string }
    const res = await fetch(`/api/pedidos/filas?desde=${d}&hasta=${h}`, { headers: { Authorization: `Bearer ${sesion.token}` } })
    return ((await res.json()) as { filas: Fila[] }).filas
  }, [desde, hasta] as const)
}

/** Día de Madrid de hoy menos `n` días (yyyy-mm-dd). */
const diaMadrid = (n: number) => new Date(Date.now() - n * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' })

test('«Rango…» enseña solo esas fechas; el aviso cuenta los pendientes de fuera y «Ver» los enseña', async ({ page }) => {
  const { usuario, clave } = credenciales('E2E_USER', 'E2E_PASS')
  await entrarEnPreprod(page, usuario, clave)
  await page.goto('/telefonos/pedidos')
  // Con ~2.000 filas en el último mes la primera carga de preprod puede pasar de 5 s.
  await expect(page.getByRole('group', { name: 'Contadores' })).toBeVisible({ timeout: 30_000 })

  // Los dos últimos días: lo normal es que queden pendientes más antiguos fuera.
  const desde = diaMadrid(1), hasta = diaMadrid(0)
  const recibidas = await filasApi(page, desde, hasta)
  // Lo que la tabla enseña y lo que va al aviso: las reglas de filas.ts (`separarPorPeriodo`, `yaNoEsta`, `esPendiente`), copiadas en pedidos-comun.ts.
  const dentro = visibles(recibidas, desde, hasta)
  const fuera = recibidas.filter((f) => !delPeriodo(f, desde, hasta) && esPendiente(f))
  console.log(`rango ${desde}..${hasta}: recibidas ${recibidas.length}, del periodo ${dentro.length} (sin las que ya no están), pendientes de fuera ${fuera.length}`)

  await page.getByLabel('Periodo:').selectOption('Rango…')
  await page.getByLabel('Desde:').fill(desde)
  await page.getByLabel('Hasta:').fill(hasta)
  const contadores = page.getByRole('group', { name: 'Contadores' })
  await expect(contadores.getByRole('button', { name: `${dentro.length} filas` })).toBeVisible()

  const aviso = page.getByRole('status', { name: 'Pendientes fuera del periodo' })
  if (fuera.length === 0) {
    await expect(aviso).toHaveCount(0)
    test.info().annotations.push({ type: 'aviso', description: 'Sin pendientes fuera del rango en preprod: no se ha podido probar «Ver»' })
    return
  }
  await expect(aviso).toContainText(`Hay ${fuera.length} ${fuera.length === 1 ? 'pendiente' : 'pendientes'}`)
  await aviso.getByRole('button', { name: 'Ver' }).click()
  await expect(contadores.getByRole('button', { name: `${fuera.length} filas` })).toBeVisible()
  await expect(contadores.getByRole('button', { name: `${fuera.length} pendientes` })).toBeVisible()
  await expect(aviso).toHaveCount(0)
  await page.getByRole('button', { name: 'Quitar filtro Pendientes fuera del periodo' }).click()
  await expect(contadores.getByRole('button', { name: `${dentro.length} filas` })).toBeVisible()
  await expect(aviso).toBeVisible()

  // Deja el periodo como estaba por defecto para la sesión (el estado vive en memoria; no hace falta, pero no molesta).
  await page.getByLabel('Periodo:').selectOption('Último mes')
})
