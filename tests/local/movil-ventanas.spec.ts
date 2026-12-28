import { expect, test, type Page } from '@playwright/test'
import { esperarCarga, prepararApiFalsa } from './apiFalsa'
import { ASIGNACIONES_FALSAS } from './asignacionesFalsas'
import { resumen } from '../../src/modules/taller/test/fabrica'

// La ✕ común de las ventanas en el móvil (1.20.1), Chromium 390×844 táctil, API falsa con datos inventados. Solo local.
// Los títulos con datos van con el caso largo: es el que puede quedar debajo de la ✕.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

const PROVEEDOR_LARGO = 'Proveedor Inventado de Componentes Internacionales'
const NOMBRE_LARGO = 'Nombre Compuesto Apellido-Inventado Segundo'
const ID_LARGO = 'AG20261214_1234'

/** Responde `json` en una ruta que la API falsa común deja en 404 (la última ruta registrada gana). */
const responder = (page: Page, ruta: string, json: unknown) => page.route((u) => u.pathname === ruta, (r) => r.fulfill({ json }))

/** La ✕ mide ≥ 44×44, cabe en la pantalla, no pisa ni un texto (medido con un Range, no con la caja del bloque) ni un botón o
 *  campo, y un toque cerca de su esquina de abajo a la izquierda (fuera del icono) cierra la ventana. */
async function comprobarCerrar(page: Page, titulo: string) {
  const ventana = page.getByRole('dialog', { name: titulo, exact: true })
  await expect(ventana).toBeVisible()
  await ventana.evaluate((v) => Promise.all(v.getAnimations().map((a) => a.finished)))
  const cerrar = ventana.getByRole('button', { name: 'Close', exact: true })
  const c = (await cerrar.boundingBox())!
  expect(c.width).toBeGreaterThanOrEqual(44)
  expect(c.height).toBeGreaterThanOrEqual(44)
  expect(c.x).toBeGreaterThanOrEqual(0)
  expect(c.y).toBeGreaterThanOrEqual(0)
  expect(c.x + c.width).toBeLessThanOrEqual(390)
  expect(c.y + c.height).toBeLessThanOrEqual(844)
  const pisados = await ventana.evaluate((v) => {
    const x = v.querySelector(':scope > [data-slot=dialog-close]')!
    const caja = x.getBoundingClientRect()
    const pisa = (r: DOMRect) => Math.min(r.right, caja.right) - Math.max(r.left, caja.left) > 0.5 && Math.min(r.bottom, caja.bottom) - Math.max(r.top, caja.top) > 0.5
    const fuera = (e: Element | null) => !e || x.contains(e) || e.closest('.sr-only') !== null
    const lista: string[] = []
    const textos = document.createTreeWalker(v, NodeFilter.SHOW_TEXT)
    while (textos.nextNode()) {
      const nodo = textos.currentNode
      if (!nodo.textContent?.trim() || fuera(nodo.parentElement)) continue
      const rango = document.createRange()
      rango.selectNodeContents(nodo)
      if ([...rango.getClientRects()].some(pisa)) lista.push(`texto «${nodo.textContent}»`)
    }
    for (const e of v.querySelectorAll('button, input, select, textarea, a, [role=combobox], [role=checkbox]'))
      if (!fuera(e) && pisa(e.getBoundingClientRect())) lista.push(`control <${e.tagName.toLowerCase()}> «${e.getAttribute('aria-label') ?? e.textContent}»`)
    return lista
  })
  expect(pisados).toEqual([])
  await cerrar.tap({ position: { x: 5, y: 39 } })
  await expect(ventana).toBeHidden()
}

test.describe('Asignaciones', () => {
  test.beforeEach(async ({ page }) => {
    const larga = resumen({ idRep: ID_LARGO, imei: '350000000000132', modelo: '13', idTec: 2, nombreTecnico: 'Técnico B', fechaAsig: '2026-12-14T09:00:00' })
    await prepararApiFalsa(page, { sesion: 'super', asignaciones: { ...ASIGNACIONES_FALSAS, glass: [larga] } })
    await page.goto('/reparaciones/asignaciones')
    await esperarCarga(page)
  })

  const opcion = async (page: Page, texto: string) => {
    await page.getByRole('article', { name: `Asignación ${ID_LARGO}` }).getByRole('button', { name: 'Más acciones' }).tap()
    await page.getByRole('button', { name: texto }).tap()
  }

  test('Asignar trabajos', async ({ page }) => {
    await page.getByRole('button', { name: 'Asignar', exact: true }).tap()
    await comprobarCerrar(page, 'Asignar trabajos')
  })

  test('Técnicos de glass', async ({ page }) => {
    await page.getByRole('button', { name: 'Técnicos de glass' }).tap()
    await comprobarCerrar(page, 'Técnicos de glass')
  })

  test('Comentario de asignación', async ({ page }) => {
    await opcion(page, 'Editar comentario')
    await comprobarCerrar(page, 'Comentario de asignación')
  })

  test('Seleccionar cliente (SelectorLista)', async ({ page }) => {
    await opcion(page, 'Editar cliente')
    await comprobarCerrar(page, 'Seleccionar cliente')
  })

  test('Borrar asignación, con el número más largo (ConfirmDialog)', async ({ page }) => {
    await opcion(page, 'Borrar asignación')
    await comprobarCerrar(page, `Borrar asignación ${ID_LARGO}`)
  })
})

test('Nuevo cliente', async ({ page }) => {
  await prepararApiFalsa(page)
  await page.goto('/clientes')
  await esperarCarga(page)
  await page.getByRole('button', { name: 'Nuevo cliente' }).tap()
  await comprobarCerrar(page, 'Nuevo cliente')
})

test('Proveedores: «Nuevo proveedor» y «Piezas que vende» con un nombre largo (DialogoAlmacen)', async ({ page }) => {
  await prepararApiFalsa(page, { sesion: 'super' })
  await responder(page, '/api/proveedores', [{ idProv: 1, nombre: PROVEEDOR_LARGO, activo: true, divisa: 'EUR', comentario: '', tipo: 'COMPONENTES' }])
  await responder(page, '/api/proveedores/1/tiene-pedidos', { value: true })
  await responder(page, '/api/proveedores/1/piezas', [{ prefijo: 'bat', vende: true, modelos: ['12', '13'], excluidos: [] }])
  await page.goto('/stock/proveedores')
  await esperarCarga(page)
  await page.getByRole('button', { name: 'Nuevo proveedor' }).tap()
  await comprobarCerrar(page, 'Nuevo proveedor')
  await page.getByRole('cell', { name: PROVEEDOR_LARGO }).click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Piezas que vende…' }).click()
  await comprobarCerrar(page, `Piezas que vende · ${PROVEEDOR_LARGO}`)
})

test('Pedidos de componentes: «Añadir líneas» a un bloque de número largo (DialogoPedidoBase)', async ({ page }) => {
  await prepararApiFalsa(page, { sesion: 'super' })
  await responder(page, '/api/proveedores', [{ idProv: 1, nombre: PROVEEDOR_LARGO, activo: true, divisa: 'EUR', comentario: '', tipo: 'COMPONENTES' }])
  await responder(page, '/api/compras-otros', [])
  await responder(page, '/api/compras', [{
    idCompra: 1, idCom: 11, tipoComponente: 'lcd-x-negro', idProv: 1, nombreProveedor: PROVEEDOR_LARGO, cantidad: 2, cantidadRecibida: null,
    esUrgente: false, fechaPedido: '2026-12-14T09:00:00', fechaLlegada: null, precioUnidadPedido: 10, divisa: 'EUR', precioEur: 10, estado: 'pendiente',
    updatedAt: '2026-12-14T09:00:00', idBloque: 10041, fechaBloque: '2026-12-14T09:00:00', notaBloque: null, bloqueUpdatedAt: '2026-12-14T09:00:00', bloqueAntiguo: false,
  }])
  await page.goto('/stock/pedidos')
  await esperarCarga(page)
  await page.getByRole('button', { name: 'Acciones del bloque 10041' }).click()
  await page.getByRole('menuitem', { name: /^Añadir líneas/ }).click()
  await comprobarCerrar(page, 'Añadir líneas · Bloque 10041')
})

test('Usuarios: horario de alguien con un nombre largo', async ({ page }) => {
  await prepararApiFalsa(page)
  await responder(page, '/api/usuarios', [{
    idUsu: 5, nombre: NOMBRE_LARGO, nombreUsuario: 'usuario_demo', roles: ['TECNICO'], activo: true, idTec: 21, esGlass: false, papelEstadistica: 'TALLER',
    horarioDesde: null, horarioDias: null, ausenteHoy: false, ausenciaDesde: null, ausenciaHasta: null,
  }])
  await responder(page, '/api/usuarios/5/horario', [])
  await responder(page, '/api/usuarios/5/ausencias', { ausencias: [], trabajados: [], festivos: [], sinHorario: [], tramos: [], desdeHoy: 0 })
  await page.goto('/gestion/usuarios')
  await esperarCarga(page)
  await page.getByRole('row', { name: new RegExp(NOMBRE_LARGO) }).getByRole('button', { name: /horario/i }).click()
  await comprobarCerrar(page, NOMBRE_LARGO)
})

test('Panel de carga: «Salida de …» con un nombre largo', async ({ page }) => {
  await prepararApiFalsa(page, { panel: 'abierto' })
  const desglose = { normales: 2, chasis: 0, porCerrar: 0, glass: 0, enEsperaPieza: 0 }
  const fila = { idTec: 1, nombre: NOMBRE_LARGO, pctHecho: 60, pctPendiente: 32, hecho: desglose, pendiente: desglose, sinJornada: false, horasHoy: 9, horarioPropio: false }
  await responder(page, '/api/reparaciones/carga-tecnicos', { pedidos: [fila], total: [fila] })
  await page.goto('/stock')
  await esperarCarga(page)
  await page.getByRole('button', { name: `Salida de hoy de ${NOMBRE_LARGO}` }).tap()
  await comprobarCerrar(page, `Salida de ${NOMBRE_LARGO}`)
})
