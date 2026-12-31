import { expect, type Page } from '@playwright/test'

/** MSG_LIMITE_LOGIN de src/shared/api/errors.ts (las E2E no importan de src). */
const LIMITE_LOGIN = 'Demasiados intentos de inicio de sesión'

/**
 * Login por la pantalla. El nginx deja 4 logins seguidos y después uno cada 12 s (deploy/nginx/default.conf: 5r/m,
 * burst 3), y un beforeAll con varias sesiones por la API ya los gasta: si sale el aviso del límite, espera y vuelve a pulsar.
 */
export async function entrar(page: Page, usuario: string, clave: string) {
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(usuario)
  await page.getByPlaceholder('Contraseña').fill(clave)
  const limite = page.getByText(LIMITE_LOGIN)
  for (let intento = 0; intento < 5; intento++) {
    await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
    await expect(page.getByText('FSGR:').or(limite).first()).toBeVisible()
    if (!(await limite.isVisible())) break
    await page.waitForTimeout(13_000)
  }
  await expect(page.getByText('FSGR:')).toBeVisible()
}

export const LETRERO_PRE = 'PREPRODUCCIÓN · datos de prueba'

/** `entrar` y la guarda de producción: se niega a seguir (la prueba falla antes de escribir nada) si la web no enseña el letrero de
 *  PREPRODUCCIÓN. Las E2E que escriben datos entran siempre por aquí. */
export async function entrarEnPreprod(page: Page, usuario: string, clave: string) {
  await entrar(page, usuario, clave)
  expect(await page.getByText(LETRERO_PRE).isVisible(), `solo corre contra PREPRODUCCIÓN (letrero «${LETRERO_PRE}»)`).toBe(true)
}
