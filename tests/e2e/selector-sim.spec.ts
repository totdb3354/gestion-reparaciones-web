import { expect, test, type Locator, type Page } from '@playwright/test'
import { credenciales } from './credenciales.ts'

// selector-sim.spec.ts (1.5.0-1.5.1, spec «Stock de teléfonos: selector SIM física / eSIM»): con los datos de NSYS de preprod, el
// selector «SIM: Todas · Física · eSIM» de la cabecera del modelo sale siempre, cuenta y filtra bien, y se combina con la capacidad. Solo LEE:
// no se apunta ningún modelo ni IMEI en el código (se usa el primer modelo de la columna que tenga los dos tipos). Si preprod no
// tiene ninguno, se salta y lo dice. Como todas las E2E, solo contra PREPRODUCCIÓN: se niega a seguir sin el letrero.
const LETRERO_PRE = 'PREPRODUCCIÓN · datos de prueba'

async function entrar(page: Page) {
  const { usuario, clave } = credenciales('E2E_USER', 'E2E_PASS')
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(usuario)
  await page.getByPlaceholder('Contraseña').fill(clave)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page.getByText('FSGR:')).toBeVisible()
  expect(await page.getByText(LETRERO_PRE).isVisible(), `solo corre contra PREPRODUCCIÓN (letrero «${LETRERO_PRE}»)`).toBe(true)
}

/** El número del `aria-label` de un botón («eSIM: 5» → 5). */
async function numero(boton: Locator): Promise<number> {
  const etiqueta = (await boton.getAttribute('aria-label')) ?? ''
  const m = /: (\d+)$/.exec(etiqueta)
  if (!m) throw new Error(`sin número en «${etiqueta}»`)
  return Number(m[1])
}

const grupoSim = (page: Page) => page.getByRole('group', { name: 'Tipo de SIM' })
const grupoCapacidad = (page: Page) => page.getByRole('group', { name: 'Capacidad' })
const botonSim = (page: Page, nombre: RegExp) => grupoSim(page).getByRole('button', { name: nombre })
const contador = (page: Page) => page.getByText(/^\d+ móvil(es)?$/)
const filas = (page: Page) => page.getByRole('region', { name: 'Tabla de móviles' }).locator('tbody tr')

test('el selector SIM cuenta y filtra con los datos de preprod, y se combina con la capacidad', async ({ page }) => {
  test.setTimeout(180_000)
  await entrar(page)
  await expect(page.getByText('V.1.5.1')).toBeVisible()
  await page.getByRole('navigation', { name: 'Sub-navegación' }).getByRole('link', { name: 'Stock de teléfonos', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Stock de teléfonos', exact: true })).toBeVisible()

  // 1.5.1: el selector sale en todos los modelos. El primer modelo de la columna con los dos tipos; de paso, uno de un solo tipo
  // (si lo hay) tiene la otra opción a 0 y apagada.
  const modelos = page.getByRole('navigation', { name: 'Modelos' }).getByRole('button', { name: / en stock$/ })
  await expect(modelos.first()).toBeVisible()
  const total = await modelos.count()
  let mixto: string | null = null
  let unTipo: string | null = null
  for (let i = 0; i < total && (mixto === null || unTipo === null); i++) {
    const nombre = (await modelos.nth(i).getAttribute('aria-label')) ?? ''
    await modelos.nth(i).click()
    await expect(grupoSim(page), `${nombre}: el selector SIM sale siempre`).toBeVisible()
    const f = await numero(botonSim(page, /^SIM física: /))
    const e = await numero(botonSim(page, /^eSIM: /))
    if (f > 0 && e > 0) mixto ??= nombre
    else unTipo ??= nombre
  }
  test.skip(mixto === null, 'preprod no tiene ningún modelo con móviles de los dos tipos en stock')
  test.info().annotations.push({ type: 'modelo mixto', description: mixto ?? '' }, { type: 'modelo de un solo tipo', description: unTipo ?? '(ninguno)' })

  const columna = page.getByRole('navigation', { name: 'Modelos' })
  if (unTipo) {
    await columna.getByRole('button', { name: unTipo, exact: true }).click()
    const cero = (await numero(botonSim(page, /^eSIM: /))) === 0 ? botonSim(page, /^eSIM: /) : botonSim(page, /^SIM física: /)
    await expect(cero).toHaveAttribute('aria-label', /: 0$/)
    await expect(cero).toBeDisabled()
  }
  await columna.getByRole('button', { name: mixto!, exact: true }).click()
  await expect(grupoSim(page)).toBeVisible()

  // Todas: «Todas las SIM» = «Física» + «eSIM» = la pestaña de capacidad «Todas».
  const todas = await numero(botonSim(page, /^Todas las SIM: /))
  const fisica = await numero(botonSim(page, /^SIM física: /))
  const esim = await numero(botonSim(page, /^eSIM: /))
  expect(fisica + esim, `${mixto}: física ${fisica} + eSIM ${esim}`).toBe(todas)
  expect(await numero(grupoCapacidad(page).getByRole('button', { name: /^Todas: / }))).toBe(todas)
  await expect(botonSim(page, /^Todas las SIM: /)).toHaveAttribute('aria-pressed', 'true')

  // eSIM: el contador es el de eSIM y todas las filas llevan la marca; la pestaña «Todas» de capacidad cuenta solo eSIM.
  await botonSim(page, /^eSIM: /).click()
  await expect(botonSim(page, /^eSIM: /)).toHaveAttribute('aria-pressed', 'true')
  await expect(contador(page)).toHaveText(`${esim} ${esim === 1 ? 'móvil' : 'móviles'}`)
  expect(await numero(grupoCapacidad(page).getByRole('button', { name: /^Todas: / }))).toBe(esim)
  const nE = Math.min(await filas(page).count(), 25)
  for (let i = 0; i < nE; i++) await expect(filas(page).nth(i).getByText('eSIM', { exact: true })).toBeVisible()

  // Física: ninguna fila lleva la marca.
  await botonSim(page, /^SIM física: /).click()
  await expect(contador(page)).toHaveText(`${fisica} ${fisica === 1 ? 'móvil' : 'móviles'}`)
  const nF = Math.min(await filas(page).count(), 25)
  for (let i = 0; i < nF; i++) await expect(filas(page).nth(i).getByText('eSIM', { exact: true })).toHaveCount(0)

  // Con eSIM elegido, una capacidad con eSIM: eSIM sigue elegido y los números del selector suman lo de esa capacidad.
  await botonSim(page, /^eSIM: /).click()
  const capacidades = grupoCapacidad(page).getByRole('button').filter({ hasNotText: /^Todas/ })
  let elegida: string | null = null
  for (let i = 0; i < (await capacidades.count()); i++) {
    if (await capacidades.nth(i).isEnabled() && (await numero(capacidades.nth(i))) > 0) {
      elegida = (await capacidades.nth(i).getAttribute('aria-label')) ?? ''
      await capacidades.nth(i).click()
      break
    }
  }
  expect(elegida, 'alguna capacidad con eSIM').not.toBeNull()
  await expect(grupoCapacidad(page).getByRole('button', { name: elegida!, exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(botonSim(page, /^eSIM: /)).toHaveAttribute('aria-pressed', 'true')
  const todasCap = await numero(botonSim(page, /^Todas las SIM: /))
  expect((await numero(botonSim(page, /^SIM física: /))) + (await numero(botonSim(page, /^eSIM: /)))).toBe(todasCap)
  await expect(contador(page)).toHaveText(new RegExp(`^${await numero(botonSim(page, /^eSIM: /))} móvil`))
})
