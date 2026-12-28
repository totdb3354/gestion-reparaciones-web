import { expect, test, type Page } from '@playwright/test'
import { esperarCarga, prepararApiFalsa } from './apiFalsa'
import { PENDIENTES } from './pendientesFalsos'
import { FORMULARIO, RUTA_FORMULARIO } from './formularioFalso'
import { IMEI_DETALLE, STOCK_FALSO } from './stockFalso'
import { PEDIDOS_FALSOS } from './pedidosFalsos'
import { ASIGNACIONES_FALSAS, IMEIS_NUEVOS } from './asignacionesFalsas'

// Prueba visual de ESCRITORIO (spec 2026-12-14 «Móvil, fase 0»): lo del móvil va con `max-md:`, así que por encima de 768 px no puede
// cambiar ni un píxel. Compara con capturas de referencia sacadas de la versión anterior, con 0 píxeles de diferencia.
//
// Las capturas NO van al repo (es público): van a la carpeta de ESCRITORIO_REF. Sin ella, la prueba se salta.
// Referencia, desde la versión anterior (un tag con esta prueba ya dentro; para la 1.6.0, el primer commit de la rama, que no toca la web):
//   git worktree add ../ref-escritorio vX.Y.Z && cd ../ref-escritorio && npm ci
//   ESCRITORIO_REF=C:/Users/dev/Documents/capturas-escritorio/vX.Y.Z npx playwright test -c playwright.local.config.ts escritorio-intacto --update-snapshots
// Comparar (en la rama nueva, sin otro `vite preview` en el 5199, que serviría la compilación vieja):
//   ESCRITORIO_REF=C:/Users/dev/Documents/capturas-escritorio/vX.Y.Z npx playwright test -c playwright.local.config.ts escritorio-intacto

test.skip(!process.env.ESCRITORIO_REF, 'Sin ESCRITORIO_REF (carpeta de las capturas de referencia, fuera del repo) no se compara nada')

const ANCHOS = [1280, 1366, 1920] as const
const RUTAS = [
  '/reparaciones/historial', '/reparaciones/asignaciones', '/reparaciones/imeis', '/stock', '/stock/pedidos',
  '/telefonos/stock', '/telefonos/pedidos', '/clientes', '/gestion/usuarios', '/gestion/logs',
] as const

const nombre = (ruta: string) => ruta.slice(1).replace(/\//g, '-')

async function comparar(page: Page, captura: string) {
  await esperarCarga(page)
  await expect(page).toHaveScreenshot(captura, {
    maxDiffPixels: 0,
    animations: 'disabled',
    timeout: 20_000,
    // La versión cambia en cada entrega; lo demás de la barra, no.
    mask: [page.getByText(/Gestión de Stock y Reparaciones V\./)],
  })
}

for (const ancho of ANCHOS) {
  const filaConModelo = (page: import('@playwright/test').Page, imei: string) =>
  page.locator('div').filter({ has: page.locator('span.font-mono', { hasText: imei }) }).filter({ hasText: /iPhone 13/ }).first()

test.describe(`escritorio a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: 900 } })

    for (const ruta of RUTAS) {
      test(`${ruta} con la columna abierta`, async ({ page }) => {
        await prepararApiFalsa(page)
        await page.goto(ruta)
        await comparar(page, `${nombre(ruta)}-${ancho}.png`)
      })
    }

    test('columna plegada', async ({ page }) => {
      await prepararApiFalsa(page, { plegada: true })
      await page.goto('/reparaciones/historial')
      await comparar(page, `columna-plegada-${ancho}.png`)
    })

    test('ventana abierta (Nuevo cliente)', async ({ page }) => {
      await prepararApiFalsa(page)
      await page.goto('/clientes')
      await esperarCarga(page)
      await page.getByRole('button', { name: 'Nuevo cliente' }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await comparar(page, `ventana-${ancho}.png`)
    })

    test('panel de carga abierto', async ({ page }) => {
      await prepararApiFalsa(page, { panel: 'abierto' })
      await page.goto('/stock')
      await esperarCarga(page)
      await expect(page.getByRole('region', { name: 'Carga de técnicos' })).toBeVisible()
      await comparar(page, `carga-abierta-${ancho}.png`)
    })

    test('panel de carga minimizado', async ({ page }) => {
      await prepararApiFalsa(page, { panel: 'minimizado' })
      await page.goto('/stock')
      await esperarCarga(page)
      await expect(page.getByTestId('pastilla-carga')).toBeVisible()
      await comparar(page, `carga-minimizada-${ancho}.png`)
    })

    test('panel de notificaciones', async ({ page }) => {
      await prepararApiFalsa(page)
      await page.goto('/stock')
      await esperarCarga(page)
      await page.getByTestId('campana-imagen').click()
      await expect(page.getByTestId('panel-notificaciones')).toBeVisible()
      await comparar(page, `notificaciones-${ancho}.png`)
    })

    for (const [ruta, captura] of [
      ['/reparaciones/pendientes', 'pendientes-reparaciones'],
      ['/reparaciones/pendientes/glass', 'pendientes-glass'],
      ['/reparaciones/pendientes/pulidos', 'pendientes-pulidos'],
    ] as const) {
      test(`${ruta} con filas (técnico)`, async ({ page }) => {
        await prepararApiFalsa(page, { sesion: 'tecnico', pendientes: PENDIENTES })
        await page.goto(ruta)
        await expect(page.getByRole('row').nth(1)).toBeVisible()
        await comparar(page, `${captura}-${ancho}.png`)
      })
    }

    test('/reparaciones/pendientes con filas (supertécnico: papelera)', async ({ page }) => {
      await prepararApiFalsa(page, { sesion: 'super', pendientes: PENDIENTES })
      await page.goto('/reparaciones/pendientes')
      await expect(page.getByRole('row').nth(1)).toBeVisible()
      await comparar(page, `pendientes-super-${ancho}.png`)
    })

    test('/reparaciones/pendientes/pulidos con filas (supertécnico: columna de la papelera)', async ({ page }) => {
      await prepararApiFalsa(page, { sesion: 'super', pendientes: PENDIENTES })
      await page.goto('/reparaciones/pendientes/pulidos')
      await expect(page.getByRole('row').nth(1)).toBeVisible()
      await comparar(page, `pendientes-pulidos-super-${ancho}.png`)
    })

    test('formulario de reparación abierto con filas (técnico)', async ({ page }) => {
      await prepararApiFalsa(page, { sesion: 'tecnico', pendientes: PENDIENTES, formulario: FORMULARIO })
      await page.goto(RUTA_FORMULARIO)
      await expect(page.getByTestId('fila-bat')).toBeVisible()
      await comparar(page, `formulario-nuevo-${ancho}.png`)
    })

    test('formulario de reparación con una pieza elegida (zona de guardar)', async ({ page }) => {
      await prepararApiFalsa(page, { sesion: 'tecnico', pendientes: PENDIENTES, formulario: FORMULARIO })
      await page.goto(RUTA_FORMULARIO)
      await page.getByRole('button', { name: 'Nueva Batería' }).click()
      await page.getByRole('button', { name: 'Sumar Batería' }).click()
      await expect(page.getByTestId('zona-guardar')).toBeVisible()
      await comparar(page, `formulario-eleccion-${ancho}.png`)
    })

    test('stock de teléfonos con datos: un modelo con un color elegido', async ({ page }) => {
      await prepararApiFalsa(page, { stock: STOCK_FALSO })
      await page.goto('/telefonos/stock')
      await esperarCarga(page)
      await page.getByRole('button', { name: /^iPhone 13: \d+ en stock$/ }).click()
      await page.getByRole('table', { name: 'Color y grado' }).getByRole('button', { name: 'Color Azul' }).click()
      await expect(page.getByRole('region', { name: 'Tabla de móviles' }).getByRole('row').nth(1)).toBeVisible()
      await comparar(page, `stock-moviles-${ancho}.png`)
    })

    test('stock de teléfonos con datos: Por pasar a NSYS', async ({ page }) => {
      await prepararApiFalsa(page, { stock: STOCK_FALSO })
      await page.goto('/telefonos/stock')
      await esperarCarga(page)
      await page.getByRole('button', { name: /^Por pasar a NSYS/ }).click()
      await expect(page.getByRole('table', { name: 'Cambio de color' }).getByRole('row').nth(1)).toBeVisible()
      await comparar(page, `stock-por-pasar-${ancho}.png`)
    })

    test('stock de teléfonos con datos: Qué revisar con un grupo elegido', async ({ page }) => {
      await prepararApiFalsa(page, { stock: STOCK_FALSO })
      await page.goto('/telefonos/stock')
      await esperarCarga(page)
      await page.getByRole('button', { name: /^Qué revisar/ }).click()
      await page.getByRole('button', { name: /^Ver los móviles de / }).first().click()
      await expect(page.getByRole('region', { name: 'Móviles del modelo-color' }).getByRole('row').nth(1)).toBeVisible()
      await comparar(page, `stock-que-revisar-${ancho}.png`)
    })

    test('detalle de un IMEI con ficha y trabajos', async ({ page }) => {
      await prepararApiFalsa(page, { stock: STOCK_FALSO })
      await page.goto(`/reparaciones/imeis/${IMEI_DETALLE}`)
      await expect(page.getByRole('region', { name: 'Ficha de NSYS' })).toBeVisible()
      await expect(page.getByRole('row').nth(3)).toBeVisible()
      await comparar(page, `imei-detalle-${ancho}.png`)
    })

    test('pedidos con datos: la tabla', async ({ page }) => {
      await prepararApiFalsa(page, { pedidos: PEDIDOS_FALSOS })
      await page.goto('/telefonos/pedidos')
      await esperarCarga(page)
      await expect(page.getByRole('region', { name: 'Tabla de pedidos' }).getByRole('row').nth(8)).toBeVisible()
      await comparar(page, `pedidos-tabla-${ancho}.png`)
    })

    test('pedidos con datos: el panel de una fila', async ({ page }) => {
      await prepararApiFalsa(page, { pedidos: PEDIDOS_FALSOS })
      await page.goto('/telefonos/pedidos')
      await esperarCarga(page)
      await page.getByRole('button', { name: 'W-1003' }).click()
      await expect(page.getByRole('region', { name: 'Detalle del pedido' }).getByText('Nadie ha puesto IMEI todavía.')).toBeVisible()
      await comparar(page, `pedidos-panel-${ancho}.png`)
    })

    test('pedidos con datos: la celda del IMEI con los recomendados', async ({ page }) => {
      await prepararApiFalsa(page, { pedidos: PEDIDOS_FALSOS })
      await page.goto('/telefonos/pedidos')
      await esperarCarga(page)
      await page.getByRole('row', { name: /W-1008/ }).getByRole('button', { name: 'pulsa para poner el IMEI…' }).click()
      await page.getByRole('button', { name: 'Ver recomendados' }).click()
      await expect(page.getByLabel('Recomendados').getByRole('button').nth(2)).toBeVisible()
      await comparar(page, `pedidos-recomendados-${ancho}.png`)
    })

    test('asignaciones con filas', async ({ page }) => {
      await prepararApiFalsa(page, { sesion: 'super', asignaciones: ASIGNACIONES_FALSAS })
      await page.goto('/reparaciones/asignaciones')
      await esperarCarga(page)
      await expect(page.getByRole('row').nth(5)).toBeVisible()
      await comparar(page, `asignaciones-filas-${ancho}.png`)
    })

    test('asignar trabajos con una verde y una roja', async ({ page }) => {
      await prepararApiFalsa(page, { sesion: 'super', asignaciones: ASIGNACIONES_FALSAS })
      await page.goto('/reparaciones/asignaciones')
      await esperarCarga(page)
      await page.getByRole('button', { name: 'Asignar', exact: true }).click()
      const campo = page.getByPlaceholder('Escanea o escribe el IMEI (15 dígitos)...')
      await campo.fill(IMEIS_NUEVOS[0])
      await expect(page.getByTestId('imei-en-curso')).toHaveText(IMEIS_NUEVOS[0])
      // la consulta ha terminado cuando la fila del IMEI enseña ya el modelo (el falso responde «13»)
      await expect(filaConModelo(page, IMEIS_NUEVOS[0])).toBeVisible()
      await expect(page.getByText('Buscando…')).toHaveCount(0)
      await page.getByLabel('Técnico A').check()
      await page.getByRole('button', { name: 'Asignar →' }).click()
      await campo.fill(IMEIS_NUEVOS[1])
      await expect(page.getByTestId('imei-en-curso')).toHaveText(IMEIS_NUEVOS[1])
      // la consulta ha terminado cuando la fila del IMEI enseña ya el modelo (el falso responde «13»)
      await expect(filaConModelo(page, IMEIS_NUEVOS[1])).toBeVisible()
      await expect(page.getByText('Buscando…')).toHaveCount(0)
      // El foco vuelve al campo de escaneo tras «Asignar →» y, según cuándo llegue, el navegador desplaza o no unos píxeles
      // la ventana (más alta que la pantalla): se deja arriba para que la captura no dependa de esa carrera.
      await page.getByRole('dialog').evaluate((d) => { for (const el of [d, ...d.querySelectorAll('*')]) if (el.scrollTop) el.scrollTop = 0 })
      await comparar(page, `asignar-trabajos-${ancho}.png`)
    })

    test('asignar trabajos: pulido con un IMEI', async ({ page }) => {
      await prepararApiFalsa(page, { sesion: 'super', asignaciones: ASIGNACIONES_FALSAS })
      await page.goto('/reparaciones/asignaciones')
      await esperarCarga(page)
      await page.getByRole('button', { name: 'Asignar', exact: true }).click()
      await page.getByRole('button', { name: /^Pulido/ }).click()
      await page.getByPlaceholder('Escanea o escribe el IMEI (15 dígitos)...').fill(IMEIS_NUEVOS[2])
      await expect(page.getByTestId('imei-pulido')).toHaveText(IMEIS_NUEVOS[2])
      await comparar(page, `asignar-pulido-${ancho}.png`)
    })

    test('técnicos de glass abierto', async ({ page }) => {
      await prepararApiFalsa(page, { sesion: 'super', asignaciones: ASIGNACIONES_FALSAS })
      await page.goto('/reparaciones/asignaciones')
      await esperarCarga(page)
      await page.getByRole('button', { name: 'Técnicos de glass' }).click()
      await expect(page.getByRole('dialog', { name: 'Técnicos de glass' }).getByLabel('Técnico D')).toBeVisible()
      await comparar(page, `tecnicos-glass-${ancho}.png`)
    })

    test('desplegable de casillas abierto con una marcada (Tipo en Pendientes)', async ({ page }) => {
      await prepararApiFalsa(page, { sesion: 'tecnico', pendientes: PENDIENTES })
      await page.goto('/reparaciones/pendientes')
      await expect(page.getByRole('row').nth(1)).toBeVisible()
      await esperarCarga(page)
      await page.getByRole('button', { name: 'Tipo', exact: true }).click()
      const casilla = page.getByRole('dialog').getByRole('checkbox').first()
      await casilla.click()
      await expect(casilla).toBeChecked()
      await comparar(page, `multiselect-abierto-${ancho}.png`)
    })

    test('ventana «Cambiar contraseña» abierta', async ({ page }) => {
      await prepararApiFalsa(page)
      await page.goto('/stock')
      await esperarCarga(page)
      await page.getByRole('button', { name: /Hola, admin/ }).click()
      await page.getByRole('menuitem', { name: 'Cambiar contraseña' }).click()
      await expect(page.getByRole('dialog', { name: 'Cambiar contraseña' })).toBeVisible()
      await comparar(page, `cambiar-password-${ancho}.png`)
    })

    test('ventana «Editar descripción de solicitud» abierta', async ({ page }) => {
      // Copia: la batería se queda sin stock solo en esta prueba.
      const formulario = structuredClone(FORMULARIO)
      formulario.agrupados.bat.filter((s) => s.tipo === 'bati13').forEach((s) => { s.stock = 0 })
      await prepararApiFalsa(page, { sesion: 'tecnico', pendientes: PENDIENTES, formulario })
      await page.goto(RUTA_FORMULARIO)
      await expect(page.getByTestId('fila-bat')).toBeVisible()
      await page.getByRole('button', { name: 'Solicitar pieza Batería' }).click()
      await page.getByRole('button', { name: 'Confirmar: solicitar pieza' }).click()
      await page.getByRole('button', { name: 'Editar descripción de solicitud de Batería' }).click()
      await expect(page.getByRole('dialog', { name: 'Editar descripción de solicitud' })).toBeVisible()
      await comparar(page, `descripcion-solicitud-${ancho}.png`)
    })
  })
}
