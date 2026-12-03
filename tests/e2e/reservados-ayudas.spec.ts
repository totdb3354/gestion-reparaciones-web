import { expect, test, type Page } from '@playwright/test'
import { credenciales } from './credenciales.ts'

/** 1.1.0 (spec «reservados con ayudas»): solo contra PREPROD. Necesita una fila de prueba de ShippyPro ya reservada por el ERP,
 *  con el pedido `E2E_PEDIDO_RESERVA` (por defecto `E2E-RES-1`) y la plataforma `E2E`, que mete y borra el guion de preprod
 *  (bloques P2 y P4). Solo lee: no escribe nada. */
const PEDIDO = process.env.E2E_PEDIDO_RESERVA ?? 'E2E-RES-1'

type Reserva = { pedido: string | null; cliente: string | null; canal: string | null; desde: string; aviso: { nivel: string | null; motivo: string | null; sim: string | null; na: boolean; ms: boolean; dato: string | null } | null }
type MovilStock = { imeiSn: string; modelo: string | null; modeloMaestro: string | null; estado: string; reserva: Reserva | null }

async function entrar(page: Page) {
  const { usuario, clave } = credenciales('E2E_USER', 'E2E_PASS')
  await page.goto('/login')
  await page.getByPlaceholder('Usuario').fill(usuario)
  await page.getByPlaceholder('Contraseña').fill(clave)
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click()
  await expect(page.getByText('FSGR:')).toBeVisible()
}

async function getApi<T>(page: Page, ruta: string): Promise<T> {
  return page.evaluate(async (ruta) => {
    const sesion = JSON.parse(localStorage.getItem('fsgr.sesion') ?? '{}') as { token?: string }
    const r = await fetch(ruta, { headers: { Authorization: `Bearer ${sesion.token}` } })
    if (!r.ok) throw new Error(`${ruta}: ${r.status}`)
    return r.json()
  }, ruta) as Promise<T>
}

test.describe('1.2.0: reservados con ayudas (preprod)', () => {
  test('la celda del reservado lleva las ayudas del picado, tenue y sin contar en «no cuadran»', async ({ page }) => {
    await entrar(page)
    await page.goto('/telefonos/pedidos')
    await page.getByPlaceholder(/Buscar en todo el historial/).fill(PEDIDO)
    const fila = page.getByRole('row').filter({ hasText: PEDIDO })
    await expect(fila, `no aparece la fila de prueba ${PEDIDO}: ¿se ha hecho el bloque P2?`).toHaveCount(1, { timeout: 15_000 })
    const celda = fila.locator('td[data-imei]')
    const reservado = celda.locator('[data-reservado]')
    await expect(reservado).toBeVisible()
    await expect(reservado).toHaveClass(/opacity-45/)
    await expect(celda.getByRole('button')).toHaveAttribute('title', /^Reservado: pica este IMEI para confirmarlo o pon otro/)
    // El caso de prueba del guion es un n/a para un pedido A100: la celda sale en amarillo con «N/A».
    await expect(celda).toContainText('N/A')
    await expect(celda).toHaveClass(/bg-form-agotado-bg/)
    console.log(`celda: «${(await celda.innerText()).replace(/\s+/g, ' ')}»`)
  })

  test('Stock de teléfonos trae la reserva; «RESERVADO · E2E · pedido» solo si está en Pedidos realizados', async ({ page }) => {
    await entrar(page)
    await page.goto('/telefonos/stock')
    const stock = await getApi<MovilStock[]>(page, '/api/stock-telefonos')
    const conReserva = stock.filter((m) => m.reserva?.pedido === PEDIDO)
    expect(conReserva, `ningún móvil del stock trae la reserva de ${PEDIDO}`).toHaveLength(1)
    const m = conReserva[0]
    expect(m.reserva).toMatchObject({ cliente: 'E2E', canal: 'DISTRIBUIDORES' })
    // el caso del guion es un n/a para un pedido A100
    expect(m.reserva?.aviso).toMatchObject({ na: true })
    console.log(`móvil reservado: …${m.imeiSn.slice(-4)} · estado ${m.estado} · ${stock.filter((x) => x.reserva).length} reservas en el stock`)

    // 1.2.0: la etiqueta solo sale si el bot ya lo pasó a «Pedidos realizados» (DE_PEDIDO), y entonces hace falta el interruptor.
    // Sin bot en preprod el móvil sigue en STOCK: se ve como cualquier otro, sin etiqueta.
    const dePedido = m.estado === 'DE_PEDIDO'
    if (dePedido) await page.getByRole('switch', { name: /Ver reservados/ }).click()
    // La lista dice el nombre de la tienda («iPhone 13 Pro: 68 en stock») y la API el del catálogo («13pro»): se comparan sin
    // «iPhone», espacios ni mayúsculas.
    const clave = (m.modelo ?? m.modeloMaestro ?? '').toLowerCase().replace(/\s/g, '')
    const lista = page.getByRole('navigation', { name: 'Modelos' })
    await expect(lista.getByRole('button', { name: / en stock$/ }).first()).toBeVisible()
    const nombres = await lista.getByRole('button', { name: / en stock$/ }).evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') ?? ''))
    const nombre = nombres.find((n) => n.toLowerCase().replace(/iphone|\s/g, '').startsWith(`${clave}:`))
    expect(nombre, `no encuentro el modelo ${clave} en la lista`).toBeTruthy()
    await lista.getByRole('button', { name: nombre!, exact: true }).click()
    const tabla = page.getByRole('region', { name: 'Tabla de móviles' })
    const fila = tabla.getByRole('row').filter({ hasText: m.imeiSn })
    await expect(fila).toBeVisible()
    if (dePedido) {
      const etiqueta = fila.getByText(`RESERVADO · E2E · ${PEDIDO}`)
      await expect(etiqueta).toBeVisible()
      await expect(etiqueta).toHaveAttribute('title', new RegExp(`^Reservado para el pedido ${PEDIDO} de E2E \\(Distribuidores\\)`))
      await expect(etiqueta).toHaveClass(/text-form-agotado-text/)
      await expect(fila).not.toContainText('NO CUENTA')
    } else {
      await expect(fila).not.toContainText('RESERVADO')
    }
  })
})
