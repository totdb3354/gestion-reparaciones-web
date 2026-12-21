import { expect, test } from '@playwright/test'
import { credenciales } from './credenciales.ts'

/**
 * Color de la cuenta (spec 2026-12-18-color-cuenta). Solo contra PREPRODUCCIÓN (letrero). ESCRIBE el color de la cuenta de
 * E2E_USER: lo cambia a verde desde el menú, comprueba que se guarda (recargar, otra pestaña, volver a entrar) y que el login
 * es azul. afterAll lo deja en azul (NULL) por la API.
 */
test.describe.configure({ mode: 'serial' })
test.use({ storageState: { cookies: [], origins: [] } })

const LETRERO_PRE = 'PREPRODUCCIÓN · datos de prueba'
const VERDE = 'rgb(30, 59, 47)'
const AZUL = 'rgb(0, 18, 50)'
// El afterAll solo escribe si el letrero de PREPRODUCCIÓN se vio en este arranque.
let comprobadoPreprod = false

test('el color elegido sigue a la cuenta y el login es azul', async ({ page, context }) => {
  const { usuario, clave } = credenciales('E2E_USER', 'E2E_PASS')
  await page.goto('/login')
  await expect(page.locator('html')).not.toHaveAttribute('data-tema', /.*/)
  await page.getByPlaceholder('Usuario').fill(usuario)
  await page.getByPlaceholder('Contraseña').fill(clave)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page.getByText('FSGR:')).toBeVisible()
  // Antes de escribir NADA: el letrero de PREPRODUCCIÓN.
  expect(await page.getByText(LETRERO_PRE).isVisible(), `solo corre contra PREPRODUCCIÓN (letrero «${LETRERO_PRE}»)`).toBe(true)
  comprobadoPreprod = true
  // Una cuenta sin color elegido va en azul.
  await expect(page.getByRole('banner')).toHaveCSS('background-color', AZUL)

  await page.getByRole('button', { name: new RegExp(`Hola, ${usuario}`) }).click()
  await page.getByRole('menuitem', { name: /Color de la cuenta/ }).click()
  const guardado = page.waitForResponse((r) => r.url().endsWith('/api/usuarios/yo/color') && r.request().method() === 'PUT')
  await page.getByRole('menuitemradio', { name: 'Verde bosque' }).click()
  expect((await guardado).status()).toBe(204)
  await expect(page.getByRole('banner')).toHaveCSS('background-color', VERDE)

  await page.reload()
  await expect(page.getByRole('banner')).toHaveCSS('background-color', VERDE)
  const otra = await context.newPage()
  await otra.goto('/')
  await expect(otra.getByRole('banner')).toHaveCSS('background-color', VERDE)
  await otra.close()

  await page.getByRole('button', { name: new RegExp(`Hola, ${usuario}`) }).click()
  await page.getByRole('menuitem', { name: 'Cerrar Sesión' }).click()
  await expect(page.locator('html')).not.toHaveAttribute('data-tema', /.*/)
  await page.getByPlaceholder('Usuario').fill(usuario)
  await page.getByPlaceholder('Contraseña').fill(clave)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page.getByRole('banner')).toHaveCSS('background-color', VERDE)
})

test.afterAll(async ({ playwright }, testInfo) => {
  const usuario = process.env.E2E_USER, password = process.env.E2E_PASS
  if (!comprobadoPreprod || !usuario || !password) return
  const ctx = await playwright.request.newContext({ baseURL: testInfo.project.use.baseURL as string })
  const login = await ctx.post('/api/auth/login', { data: { usuario, password } })
  expect(login.ok()).toBe(true)
  const { token } = (await login.json()) as { token: string }
  const r = await ctx.put('/api/usuarios/yo/color', { data: { color: 'azul' }, headers: { Authorization: `Bearer ${token}` } })
  expect(r.status()).toBe(204)
  await ctx.dispose()
})
