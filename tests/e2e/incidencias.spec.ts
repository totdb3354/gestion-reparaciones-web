import { expect, test, type Page } from '@playwright/test'
import { credenciales } from './credenciales.ts'

// 1.6.0, Posventa › Incidencias (copia de solo lectura de las incidencias de los revendedores). SOLO LEE: no escribe nada.
// Necesita la copia inventada (scripts/copia-incidencias-prueba.py del servidor: incidencias R9001…R9010, clientes «Cliente
// Prueba A/B/C» y el técnico «Técnico Sin Emparejar») ya importada en PREPROD. Nunca contra producción.
//
// Una sesión por usuario (Logística con E2E_USER, técnico con TEC_USER). El entorno limita los inicios de sesión
// (5 por minuto): entre una sesión y otra se esperan 12 s.

const pausa = () => new Promise((r) => setTimeout(r, 12_000))

async function entrar(page: Page, usuario: string, clave: string) {
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(usuario)
  await page.getByPlaceholder('Contraseña').fill(clave)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page.getByText('FSGR:')).toBeVisible()
}

const columna = (page: Page) => page.getByRole('navigation', { name: 'Sub-navegación' })

test.describe.configure({ mode: 'serial' })

test('Logística: menú, franja, listado, ficha y comprobación de Incidencias', async ({ page }) => {
  test.setTimeout(90_000)
  const { usuario, clave } = credenciales('E2E_USER', 'E2E_PASS')
  await entrar(page, usuario, clave)

  // El menú tiene Posventa › Incidencias.
  await expect(columna(page).getByText('Posventa', { exact: true })).toBeVisible()
  await columna(page).getByRole('link', { name: /Incidencias/ }).click()
  await expect(page).toHaveURL(/\/posventa\/incidencias/)

  // La franja avisa de que es una copia de solo lectura.
  await expect(page.getByRole('status', { name: 'Estado del espejo' })).toContainText('Copia de solo lectura')

  // «Todo» (selector de «Por hacer», no una pestaña) trae la R9001 de la copia inventada.
  await page.getByRole('button', { name: 'Todo', exact: true }).click()
  const fila = page.getByRole('row').filter({ hasText: 'R9001' })
  await expect(fila.first()).toBeVisible()

  // Al abrirla sale la ficha con lo que el ERP sabe del IMEI.
  await fila.first().click()
  await expect(page.getByText('Lo que sabe el ERP de este IMEI')).toBeVisible()

  // «Comprobación» enseña el técnico sin emparejar.
  await page.getByRole('button', { name: 'Comprobación' }).click()
  const panel = page.getByRole('complementary', { name: 'Comprobación del espejo' })
  await expect(panel).toBeVisible()
  await expect(panel).toContainText('Técnico Sin Emparejar')
})

test('Técnico: no ve Posventa y por URL recibe el aviso', async ({ page }) => {
  test.setTimeout(90_000)
  const { usuario, clave } = credenciales('TEC_USER', 'TEC_PASS')
  await pausa()
  await entrar(page, usuario, clave)

  await expect(columna(page).getByText('Posventa', { exact: true })).toHaveCount(0)

  await page.goto('/posventa/incidencias')
  await expect(page.getByRole('dialog', { name: 'Error' })).toContainText('No tienes acceso a Incidencias.')
})
