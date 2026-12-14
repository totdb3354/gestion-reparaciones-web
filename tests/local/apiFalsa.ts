import { expect, type Page } from '@playwright/test'

// API falsa para las pruebas visuales y del móvil (datos inventados). Todo responde 404 salvo la carga de técnicos: así cada pantalla
// pinta su barra, su columna, sus filtros y sus cabeceras con su estado vacío o de error, siempre igual. Con `retry: false` en el
// queryClient, el 404 llega al momento. Reloj fijo para que las fechas por defecto de los filtros no cambien de un día a otro.

export const HORA_FIJA = new Date('2026-12-14T10:00:00')

const desglose = (normales: number) => ({ normales, chasis: 0, porCerrar: 0, glass: 1, enEsperaPieza: 0 })
const fila = (idTec: number, nombre: string, pctHecho: number, pctPendiente: number) => ({
  idTec, nombre, pctHecho, pctPendiente, hecho: desglose(3), pendiente: desglose(2), sinJornada: false,
})
const CARGA = {
  pedidos: [fila(1, 'Técnico A', 60, 32), fila(2, 'Técnico B', 40, 24), fila(3, 'Técnico C', 20, 20), fila(4, 'Técnico D', 10, 8)],
  total: [fila(1, 'Técnico A', 70, 22), fila(2, 'Técnico B', 45, 19), fila(3, 'Técnico C', 25, 15), fila(4, 'Técnico D', 12, 6)],
}

export async function prepararApiFalsa(page: Page, opciones: { panel?: 'abierto' | 'minimizado' | 'cerrado'; plegada?: boolean } = {}) {
  const { panel = 'cerrado', plegada = false } = opciones
  await page.clock.setFixedTime(HORA_FIJA)
  await page.addInitScript(([panel, plegada]) => {
    localStorage.setItem('fsgr.sesion', JSON.stringify({ idUsu: 1, nombreUsuario: 'admin', rol: 'ADMIN', idTec: null, token: 'jwt-admin', passwordTemporal: false }))
    localStorage.setItem('fsgr.latido', String(Date.now()))
    localStorage.setItem('panelCarga', JSON.stringify({ estado: panel }))
    localStorage.setItem('columnaLateral.plegada', plegada ? 'si' : 'no')
  }, [panel, plegada] as const)
  await page.route((u) => u.pathname.startsWith('/api/'), (route) => {
    const ruta = new URL(route.request().url()).pathname
    if (ruta === '/api/reparaciones/carga-tecnicos') return route.fulfill({ json: CARGA })
    return route.fulfill({ status: 404, json: {} })
  })
}

/** Espera a que acabe la carga inicial: el layout lleva `aria-busy="true"` mientras hay consultas en su primera carga.
 *  Con la API falsa, el primer 404 de cada vista abre el diálogo global «Error» (queryClient: avisar en la primera carga fallida) y
 *  taparía la pantalla: se acepta aquí, hasta que no salga ninguno, para que las capturas y las pruebas vean la pantalla limpia. */
export async function esperarCarga(page: Page) {
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 20_000 })
  const aviso = page.getByRole('dialog', { name: 'Error' })
  for (let i = 0; i < 6; i++) {
    try { await aviso.waitFor({ state: 'visible', timeout: 700 }) } catch { return }
    await aviso.getByRole('button', { name: 'Aceptar' }).click()
    await aviso.waitFor({ state: 'hidden' })
  }
}
