import { expect, test, type Locator, type Page } from '@playwright/test'
import { esperarCarga, prepararApiFalsa } from './apiFalsa'
import { FORMULARIO, RUTA_FORMULARIO } from './formularioFalso'
import { PENDIENTES } from './pendientesFalsos'

// El progreso del técnico en la cabecera y en el formulario (spec 2026-12-29-progreso-tecnicos §6 y §11), con la API falsa y datos inventados.
// Solo local: `npx playwright test -c playwright.local.config.ts progreso-visual`.
//  - Siempre: lo que no depende de una captura (la cabecera no crece ni se monta nada, la llama no se corta, sin desbordes, movimiento).
//  - Con ESCRITORIO_REF (carpeta fuera del repo): además compara capturas (`--update-snapshots` las crea; la primera vez se miran a ojo contra los
//    prototipos). El grupo «igual que en la 1.20.0» necesita sus referencias sacadas de esa versión.

const CON_CAPTURAS = Boolean(process.env.ESCRITORIO_REF)

/** Lo que podría llamarse de otra forma en el código, junto para corregirlo en un solo sitio. */
const NOMBRES = {
  llama: '.fuego-llama',
}

const ANCHOS = [
  { ancho: 1600, alto: 900 }, { ancho: 1440, alto: 900 }, { ancho: 1100, alto: 800 }, { ancho: 800, alto: 900 }, { ancho: 390, alto: 844 },
] as const

// ── El técnico ────────────────────────────────────────────────────────────────────────────────────────────────────────────

type Resultado = 'SUMA' | 'CORTA' | 'NEUTRO'
type Progreso = {
  fecha: string; visible: boolean; mide: boolean; pct: number | null; terminado: boolean; conObjetivo: boolean
  racha: number; mejor: number; esRecord: boolean; dias: { fecha: string; resultado: Resultado }[]
}

/** Los nueve días anteriores al 14/12 (la HORA_FIJA de la API falsa), del más antiguo al más nuevo: S suma, C corta, N ni una cosa ni la otra. */
const dias = (patron: string) =>
  [...patron].map((c, i) => ({ fecha: `2026-12-${String(5 + i).padStart(2, '0')}`, resultado: ({ S: 'SUMA', C: 'CORTA', N: 'NEUTRO' } as const)[c as 'S' | 'C' | 'N'] }))

/** Un día normal: racha de 4 hasta ayer, y uno más si hoy ya va al 100 %. */
const progreso = (pct: number | null, extra: Partial<Progreso> = {}): Progreso => ({
  fecha: '2026-12-14', visible: true, mide: pct !== null, pct, terminado: false, conObjetivo: true,
  racha: 4 + ((pct ?? 0) >= 100 ? 1 : 0), mejor: 12, esRecord: false, dias: dias('NNSNSSSNN'), ...extra,
})

const TRAMOS = [0, 40, 89, 90, 99, 100, 105, 110, 120, 130, 150, 170]

const CASOS: { nombre: string; p: Progreso; mensaje: string | null }[] = [
  { nombre: 'terminado', p: progreso(71, { terminado: true }), mensaje: 'Todo lo de hoy, terminado.' },
  { nombre: 'record', p: progreso(104, { racha: 13, mejor: 13, esRecord: true }), mensaje: 'Nueva mejor racha: 13 días.' },
  { nombre: 'racha-rota', p: progreso(40, { racha: 0, dias: dias('NNSNSSCNN') }), mensaje: null },
  { nombre: 'sin-objetivo', p: progreso(64, { conObjetivo: false, racha: 0, mejor: 0, dias: dias('NNNNNNNNN') }), mensaje: null },
  { nombre: 'no-viene', p: progreso(null), mensaje: null },
]

/** Lo que no puede salir nunca (spec §6.4 y D14). */
const PROHIBIDO = /Hoy empieza una racha|racha sigue|La marca a batir|Hoy sales a las|Entendido|hacen falta más días|puntos/i

/** Sesión y respuesta de `/api/mi-progreso`, que se puede cambiar a mitad de la prueba. Un número es un código de error. */
async function preparar(page: Page, primera: Progreso | number, opciones: Parameters<typeof prepararApiFalsa>[1] = {}) {
  let respuesta = primera
  await prepararApiFalsa(page, { sesion: 'tecnico', pendientes: PENDIENTES, ...opciones })
  await page.route('**/api/mi-progreso', (route) =>
    typeof respuesta === 'number' ? route.fulfill({ status: respuesta, json: respuesta === 503 ? { message: 'No se puede calcular tu progreso ahora.' } : {} }) : route.fulfill({ json: respuesta }))
  return { poner: (r: Progreso | number) => { respuesta = r } }
}

const cabecera = (page: Page) => page.locator('header').first()
const indicador = (page: Page) => cabecera(page).locator('.progreso-cabecera')
const boton = (page: Page) => indicador(page).getByRole('button', { name: /^Tu progreso de hoy/ })
const detalle = (page: Page) => page.getByRole('dialog', { name: 'Tu progreso de hoy' })
const aviso = (page: Page) => page.getByTestId('aviso-breve')

/** Al volver a la pestaña, la web vuelve a pedir lo que enseña. */
const refrescar = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))

/** La barra ha llegado a su sitio y el aviso de la celebración, si salió, ya se ha ido. */
async function asentar(page: Page) {
  await page.waitForTimeout(1_800)
  await expect(aviso(page)).toHaveCount(0, { timeout: 10_000 })
}

async function abrir(page: Page, ruta = '/reparaciones/pendientes') {
  await page.goto(ruta)
  await esperarCarga(page)
}

/** Mide 64 px, nada se sale y ninguno de sus elementos se monta en otro. */
async function cabeceraSana(page: Page) {
  const m = await cabecera(page).evaluate((h) => {
    const c = h.getBoundingClientRect()
    const hijos = [...h.children].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 1 && r.height > 0)
      .map((r) => ({ izq: r.left, der: r.right, arr: r.top, aba: r.bottom })).sort((a, b) => a.izq - b.izq)
    return { alto: c.height, arriba: c.top, visible: window.innerWidth, documento: document.documentElement.scrollWidth, hijos }
  })
  expect(m.alto, 'la cabecera no cambia de alto').toBe(64)
  expect(m.arriba).toBe(0)
  expect(m.documento, 'la página no se desborda de lado').toBeLessThanOrEqual(m.visible)
  m.hijos.forEach((r, i) => {
    expect(r.izq, `elemento ${i} de la cabecera, por la izquierda`).toBeGreaterThanOrEqual(0)
    expect(r.der, `elemento ${i} de la cabecera, por la derecha`).toBeLessThanOrEqual(m.visible)
    expect(r.arr, `elemento ${i} de la cabecera, por arriba`).toBeGreaterThanOrEqual(0)
    expect(r.aba, `elemento ${i} de la cabecera, por abajo`).toBeLessThanOrEqual(64)
    if (i > 0) expect(r.izq, `el elemento ${i} tapa al anterior`).toBeGreaterThanOrEqual(m.hijos[i - 1].der - 0.5)
  })
}

/** El dibujo de la llama, entero: dentro de la ventana y de todo antepasado que recorte. Se miden sus formas que se ven, no su caja. */
async function llamaEntera(llama: Locator) {
  await expect(llama).toBeVisible()
  const r = await llama.evaluate((el) => {
    const seVe = (e: Element) => {
      let op = 1
      for (let x: Element | null = e; x && x !== el.parentElement; x = x.parentElement) {
        const s = getComputedStyle(x)
        if (s.display === 'none') return false
        op *= Number(s.opacity)
      }
      return op > 0.05
    }
    const cajas = [...el.querySelectorAll('path, circle, ellipse')].filter(seVe).map((e) => e.getBoundingClientRect()).filter((c) => c.width > 0 && c.height > 0)
    const u = { izq: Math.min(...cajas.map((c) => c.left)), der: Math.max(...cajas.map((c) => c.right)), arr: Math.min(...cajas.map((c) => c.top)), aba: Math.max(...cajas.map((c) => c.bottom)) }
    const recortes: string[] = []
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p)
      const c = p.getBoundingClientRect()
      const deLado = (s.overflowX !== 'visible' || s.clipPath !== 'none') && (c.left > u.izq + 0.5 || c.right < u.der - 0.5)
      const deAlto = (s.overflowY !== 'visible' || s.clipPath !== 'none') && (c.top > u.arr + 0.5 || c.bottom < u.aba - 0.5)
      if (deLado || deAlto) recortes.push(p.className)
    }
    return { formas: cajas.length, ...u, recortes, ancho: window.innerWidth }
  })
  expect(r.formas, 'la llama tiene formas que se ven').toBeGreaterThan(0)
  expect(r.arr, 'la llama no se corta por arriba').toBeGreaterThanOrEqual(-0.5)
  expect(r.izq).toBeGreaterThanOrEqual(-0.5)
  expect(r.der).toBeLessThanOrEqual(r.ancho + 0.5)
  expect(r.recortes, 'ningún contenedor recorta la llama').toEqual([])
}

async function abrirDetalle(page: Page) {
  await boton(page).click()
  await expect(detalle(page)).toBeVisible()
  // Entra con una animación y, encendida la llama, el número baja 20 px en 0,3 s: se espera a que todo esté en su sitio.
  await page.waitForTimeout(800)
  const c = (await detalle(page).boundingBox())!
  const { width, height } = page.viewportSize()!
  expect(c.x).toBeGreaterThanOrEqual(0)
  expect(c.x + c.width).toBeLessThanOrEqual(width)
  expect(c.y + c.height).toBeLessThanOrEqual(height)
  if (width < 768) {
    expect(c.x, 'en el móvil, una hoja a todo el ancho').toBe(0)
    expect(c.width).toBe(width)
  } else {
    const b = (await boton(page).boundingBox())!
    expect(c.y, 'el panel no tapa el botón').toBeGreaterThanOrEqual(b.y + b.height)
  }
  expect(await detalle(page).evaluate((d) => d.scrollWidth - d.clientWidth), 'el detalle no se desborda de lado').toBeLessThanOrEqual(0)
  await expect(detalle(page)).not.toContainText(PROHIBIDO)
}

/** Píxeles distintos entre dos capturas. Chromium no pinta siempre igual los bordes redondeados (±1 nivel de 255): eso no cuenta. */
const pixelesDistintos = (page: Page, a: Buffer, b: Buffer) =>
  page.evaluate(async (pngs) => {
    const [x, y] = await Promise.all(pngs.map(async (png) => {
      const img = new Image()
      img.src = `data:image/png;base64,${png}`
      await img.decode()
      const lienzo = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d')!
      lienzo.drawImage(img, 0, 0)
      return lienzo.getImageData(0, 0, img.width, img.height)
    }))
    if (x.width !== y.width || x.height !== y.height) return -1
    let distintos = 0
    for (let i = 0; i < x.data.length; i += 4) if ([0, 1, 2].some((k) => Math.abs(x.data[i + k] - y.data[i + k]) > 2)) distintos++
    return distintos
  }, [a.toString('base64'), b.toString('base64')])

async function captura(cosa: Page | Locator, nombre: string) {
  if (!CON_CAPTURAS) return
  await expect(cosa as Locator).toHaveScreenshot(nombre, { maxDiffPixels: 0, animations: 'disabled', timeout: 20_000 })
}

/** Animaciones sin fin que se están moviendo en la cabecera: cómo se llama cada una, cuándo salió, cuánto dura y qué propiedades cambia. */
const animaciones = (page: Page) =>
  cabecera(page).evaluate((h) => h.getAnimations({ subtree: true })
    .filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().iterations === Infinity)
    .map((a) => ({
      nombre: a.id,
      salida: a.startTime,
      ms: Math.round(Number(a.effect!.getComputedTiming().duration)),
      propiedades: [...new Set((a.effect as KeyframeEffect).getKeyframes().flatMap((k) => Object.keys(k)))]
        .filter((k) => !['offset', 'computedOffset', 'easing', 'composite'].includes(k)),
    })))

/** Las que se mueven sin fin en toda la página, y cuántas de ellas son de CSS. Ninguna puede serlo: con las de CSS, el hilo principal
 *  despierta en cada vuelta (React escucha `animationiteration`). */
const enMarcha = (page: Page) =>
  page.evaluate(() => {
    const a = document.getAnimations().filter((x) => x.playState === 'running' && x.effect?.getComputedTiming().iterations === Infinity)
    return { total: a.length, css: a.filter((x) => x instanceof CSSAnimation).length }
  })

for (const { ancho, alto } of ANCHOS) {
  const movil = ancho < 768
  test.describe(`progreso del técnico a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: alto }, hasTouch: movil })

    test('todos los tramos: la cabecera no crece, nada se tapa y la llama no se corta', async ({ page }) => {
      test.setTimeout(300_000)
      // Sin movimiento, la llama está en su postura base: la medida y la captura salen siempre igual.
      await page.emulateMedia({ reducedMotion: 'reduce' })
      const { poner } = await preparar(page, progreso(0))
      for (const pct of TRAMOS) {
        poner(progreso(pct))
        await abrir(page)
        await expect(boton(page)).toHaveAccessibleName(new RegExp(`^Tu progreso de hoy\\. ${pct}\\s%`))
        await expect(indicador(page).getByTestId('progreso-pct')).toHaveText(new RegExp(`^${pct}\\s%$`))
        await asentar(page)
        expect((await boton(page).boundingBox())!.height).toBe(44)
        await cabeceraSana(page)
        if (pct >= 100) await llamaEntera(indicador(page).locator(NOMBRES.llama).first())
        await captura(cabecera(page), `progreso-cabecera-${pct}-${ancho}.png`)
        await abrirDetalle(page)
        await expect(detalle(page).getByRole('list', { name: 'Llamas de hoy' })).toHaveCount(pct >= 100 ? 1 : 0)
        await expect(detalle(page).getByRole('list', { name: 'Últimos diez días' }).getByRole('listitem')).toHaveCount(10)
        if (pct >= 100) await llamaEntera(detalle(page).locator(NOMBRES.llama).first())
        await captura(detalle(page), `progreso-detalle-${pct}-${ancho}.png`)
        await page.keyboard.press('Escape')
        await expect(detalle(page)).toHaveCount(0)
        await expect(boton(page), 'el foco vuelve al botón').toBeFocused()
      }
    })

    for (const { nombre, p, mensaje } of CASOS) {
      test(`caso «${nombre}»`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await preparar(page, p)
        await abrir(page)
        await expect(boton(page)).toBeVisible()
        await asentar(page)
        await cabeceraSana(page)
        await expect(indicador(page).getByRole('progressbar')).toHaveCount(p.pct === null ? 0 : 1)
        await expect(indicador(page).getByTestId('racha-cabecera')).toHaveCount(p.conObjetivo ? 1 : 0)
        await captura(cabecera(page), `progreso-cabecera-${nombre}-${ancho}.png`)
        await abrirDetalle(page)
        if (mensaje) await expect(detalle(page).getByTestId('progreso-mensaje')).toContainText(mensaje)
        if (!p.conObjetivo) await expect(detalle(page)).not.toContainText(/objetivo|racha/i)
        await captura(detalle(page), `progreso-detalle-${nombre}-${ancho}.png`)
        await page.emulateMedia({ reducedMotion: 'no-preference' })
        await expect.poll(async () => (await enMarcha(page)).total).toBeGreaterThan(0)
        expect((await enMarcha(page)).css, 'ninguna sin fin en CSS').toBe(0)
      })
    }

    test('el caso más apretado: técnico y logística, con campana, «NSYS sin datos», 170 % y racha de dos cifras', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await preparar(page, progreso(170, { racha: 13, mejor: 13, esRecord: true }), { sesion: 'super', nsys: 'SIN_DATOS' })
      await abrir(page)
      await expect(boton(page)).toBeVisible()
      await asentar(page)
      await expect(cabecera(page).getByRole('link', { name: 'NSYS sin datos' })).toBeVisible()
      await cabeceraSana(page)
      if (!movil) {
        const nombre = (await cabecera(page).getByText('Hola, super_demo').boundingBox())!
        expect(nombre.height, 'el nombre del usuario sigue en una línea').toBeLessThanOrEqual(20)
      }
      await captura(cabecera(page), `progreso-cabecera-apretada-${ancho}.png`)
    })

    test('en otra pantalla (Stock) también está', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await preparar(page, progreso(92))
      await abrir(page, '/stock')
      await expect(boton(page)).toBeVisible()
      await cabeceraSana(page)
    })

    test('Mis pendientes: su contenido es el mismo con y sin progreso, a 0 px', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      const { poner } = await preparar(page, 404)
      await abrir(page)
      await expect(indicador(page)).toHaveCount(0)
      await cabeceraSana(page)
      const sin = await page.locator('main').screenshot({ animations: 'disabled' })
      poner(progreso(92))
      await abrir(page)
      await expect(boton(page)).toBeVisible()
      await asentar(page)
      const con = await page.locator('main').screenshot({ animations: 'disabled' })
      expect(await pixelesDistintos(page, con, sin), 'el contenido de Mis pendientes no cambia').toBe(0)
    })
  })
}

test.describe('el movimiento', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('el ritmo del pulso es el de su tramo y solo se mueve lo que no recoloca la página', async ({ page }) => {
    test.setTimeout(180_000)
    const { poner } = await preparar(page, progreso(40))
    for (const [pct, ms] of [[40, 3200], [92, 2700], [100, 2500], [110, 2300], [120, 2100], [130, 1950], [150, 1800]] as const) {
      poner(progreso(pct))
      await abrir(page)
      await expect(boton(page)).toBeVisible()
      await asentar(page)
      const a = await animaciones(page)
      expect(a.filter((x) => x.nombre === 'fuego-ola').map((x) => x.ms), `el pulso al ${pct} %`).toEqual([ms])
      // Lo que recibe la ola (el latido, la chispa o la llama) va al mismo ritmo y salió a la vez.
      const recibe = a.filter((x) => x.nombre === (pct < 90 ? 'fuego-latido' : 'fuego-recibe'))
      expect(recibe.map((x) => [x.ms, x.salida]), `quien recibe la ola al ${pct} %`).toEqual([[ms, 0]])
      expect((await enMarcha(page)).css, 'ninguna sin fin en CSS').toBe(0)
      expect([...new Set(a.flatMap((x) => x.propiedades))].filter((p) => !['transform', 'scale', 'opacity'].includes(p))).toEqual([])
    }
  })

  test('al cambiar de porcentaje sin recargar no quedan animaciones de más, ni ninguna de CSS', async ({ page }) => {
    test.setTimeout(180_000)
    const { poner } = await preparar(page, progreso(40))
    const llevarA = async (pct: number) => {
      poner(progreso(pct))
      await refrescar(page)
      await expect(boton(page)).toHaveAccessibleName(new RegExp(`${pct}\\s%`))
      await asentar(page)
    }
    // Cuántas hay recién cargada la página en cada porcentaje, con el detalle cerrado y abierto.
    const recien: Record<number, number[]> = {}
    for (const pct of [40, 92, 150]) {
      poner(progreso(pct))
      await abrir(page)
      await expect(boton(page)).toBeVisible()
      await asentar(page)
      const cerrado = await enMarcha(page)
      await abrirDetalle(page)
      const abierto = await enMarcha(page)
      expect([cerrado.css, abierto.css], `al ${pct} %, ninguna sin fin en CSS`).toEqual([0, 0])
      expect(abierto.total).toBeGreaterThan(cerrado.total)
      recien[pct] = [cerrado.total, abierto.total]
    }
    for (const pct of [40, 150, 92, 40, 150]) {
      await page.keyboard.press('Escape')
      await llevarA(pct)
      expect(await enMarcha(page), `al volver al ${pct} %`).toEqual({ total: recien[pct][0], css: 0 })
      await abrirDetalle(page)
      expect(await enMarcha(page), `al volver al ${pct} %, con el detalle`).toEqual({ total: recien[pct][1], css: 0 })
    }
    // Sin recargar: se quita todo al pedir menos movimiento y vuelve al retirarlo.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect.poll(async () => (await enMarcha(page)).total, 'reducir movimiento en caliente').toBe(0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await expect.poll(async () => enMarcha(page)).toEqual({ total: recien[150][1], css: 0 })
  })

  test('si la barra se oculta (poco sitio) no queda nada corriendo, y al volver a verse tampoco hay ninguna de CSS', async ({ page }) => {
    await preparar(page, progreso(150))
    await abrir(page)
    await expect(boton(page)).toBeVisible()
    await asentar(page)
    const antes = await enMarcha(page)
    const sinCaja = () => page.evaluate(() => document.getAnimations()
      .filter((a) => a.playState === 'running' && (a.effect as KeyframeEffect).target?.getClientRects().length === 0).length)
    const oculta = await page.addStyleTag({ content: '.pc-barra { display: none !important }' })
    await expect.poll(sinCaja, 'corriendo en algo que no se ve').toBe(0)
    expect((await enMarcha(page)).total).toBeLessThan(antes.total)
    await oculta.evaluate((e) => (e as HTMLStyleElement).remove())
    await expect.poll(() => enMarcha(page)).toEqual(antes)
  })

  test('con «reducir movimiento» o con la pestaña oculta, todo quieto', async ({ page }) => {
    await preparar(page, progreso(150))
    await abrir(page)
    await expect(boton(page)).toBeVisible()
    await asentar(page)
    expect((await animaciones(page)).length).toBeGreaterThan(0)
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
      document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))
    })
    await expect.poll(async () => (await animaciones(page)).length, 'pestaña oculta').toBe(0)

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await abrir(page) // la recarga devuelve la pestaña a visible
    await expect(boton(page)).toBeVisible()
    await asentar(page)
    expect((await animaciones(page)).length, 'reducir movimiento').toBe(0)
  })

  test('la llama en movimiento tampoco se corta', async ({ page }) => {
    await preparar(page, progreso(150))
    await abrir(page)
    await expect(boton(page)).toBeVisible()
    await asentar(page)
    const llama = indicador(page).locator(NOMBRES.llama).first()
    await expect(llama).toBeVisible()
    // Las brasas suben y se deshacen: lo que no puede salirse de la cabecera es el botón ni agrandarla.
    for (let i = 0; i < 20; i++) {
      await cabeceraSana(page)
      await page.waitForTimeout(100)
    }
  })

  test('sube, celebra una vez y baja con el panel, sin decir cuánto sumó', async ({ page }) => {
    const { poner } = await preparar(page, progreso(92))
    await abrir(page)
    await expect(boton(page)).toHaveAccessibleName(/92\s%/)
    await expect(aviso(page)).toHaveCount(0)

    poner(progreso(104))
    await refrescar(page)
    await expect(boton(page)).toHaveAccessibleName(/104\s%/)
    await expect(aviso(page)).toBeVisible()
    await expect(aviso(page)).not.toContainText(/punto|\+\s?\d|12\s%/i)
    await asentar(page)

    // Baja como el panel (sale más tarde): la llama se apaga y no se avisa de nada.
    poner(progreso(62))
    await refrescar(page)
    await expect(boton(page)).toHaveAccessibleName(/62\s%/)
    await page.waitForTimeout(1_500)
    await expect(aviso(page)).toHaveCount(0)

    // Lo recupera: se enciende otra vez sin repetir la celebración. Tampoco al volver a entrar.
    poner(progreso(104))
    await refrescar(page)
    await expect(boton(page)).toHaveAccessibleName(/104\s%/)
    await page.waitForTimeout(1_500)
    await expect(aviso(page)).toHaveCount(0)
    await abrir(page)
    await expect(boton(page)).toBeVisible()
    await page.waitForTimeout(1_500)
    await expect(aviso(page)).toHaveCount(0)
  })

  for (const respuesta of [404, 503, progreso(null, { visible: false, conObjetivo: false, racha: 0, mejor: 0, dias: [] })]) {
    test(`sin nada que enseñar (${typeof respuesta === 'number' ? respuesta : 'Apoyo'}): la cabecera, como antes y sin diálogo`, async ({ page }) => {
      await preparar(page, respuesta)
      await page.goto('/reparaciones/pendientes')
      await expect(page.getByRole('row').nth(1)).toBeVisible()
      await page.waitForTimeout(2_500) // el reintento de un 503 va 1 s después
      await expect(indicador(page)).toHaveCount(0)
      await expect(page.getByRole('dialog').filter({ hasText: 'Sin conexión' })).toHaveCount(0)
      await cabeceraSana(page)
    })
  }
})

// ── En el formulario de reparación ────────────────────────────────────────────────────────────────────────────────────────

/** Dónde está lo de siempre en la cabecera del formulario (con menos de 1030 px se desplaza de lado: se mide desde su borde). */
const cabeceraFormulario = (page: Page) => page.getByRole('button', { name: 'Cerrar formulario' }).evaluate((x) => {
  const barra = x.parentElement!
  const c = barra.getBoundingClientRect()
  const texto = document.createRange()
  texto.selectNodeContents([...barra.querySelectorAll('span')].find((s) => s.textContent!.startsWith('IMEI:'))!)
  const sitio = (e: Element | Range) => { const r = e.getBoundingClientRect(); return [r.left - c.left, r.top - c.top, r.width, r.height].map(Math.round) }
  return { alto: c.height, imei: sitio(texto), lineas: texto.getClientRects().length, modelo: sitio(document.querySelector('[aria-label="Filtrar por modelo"]')!), cerrar: sitio(x) }
})

/** La ventana entra creciendo del 95 al 100 % en 0,2 s: a mitad, su barra mide 46,82 px y no 47. Con el PC cargado la entrada empieza tarde y una
 *  espera fija no basta. */
const ventanaQuieta = (ventana: Locator) => ventana.evaluate(async (v) => { await Promise.all(v.getAnimations().map((a) => a.finished)) })

for (const { ancho, alto } of [...ANCHOS.filter((a) => a.ancho < 1600), { ancho: 360, alto: 740 }]) {
  const movil = ancho < 768
  test(`en el formulario de reparación a ${ancho} px: una sola barra, sube al guardar, no mueve nada y al terminar sigue en la cabecera`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto })
    const { poner } = await preparar(page, 404, { formulario: FORMULARIO })
    const formulario = page.getByRole('dialog', { name: /^Nueva reparación/ })
    const barra = formulario.locator('.progreso-formulario')
    await abrir(page, RUTA_FORMULARIO)
    await expect(formulario).toBeVisible()
    await ventanaQuieta(formulario)
    await expect(barra).toHaveCount(0)
    const sin = await cabeceraFormulario(page)
    expect(sin.lineas).toBe(1)

    poner(progreso(92))
    await abrir(page)
    await expect(boton(page)).toBeVisible()
    await asentar(page)
    await page.getByRole('button', { name: 'Añadir reparación' }).first().click()
    await expect(barra.getByTestId('progreso-pct'), 'no cuenta desde cero').toHaveText(/^92/, { timeout: 500 })
    await expect(indicador(page)).toBeHidden()
    expect(await animaciones(page), 'la de la cabecera, quieta').toEqual([])
    await ventanaQuieta(formulario)
    expect(await cabeceraFormulario(page)).toEqual(sin)

    if (movil) await page.getByTestId('alternar-bat').click()
    await page.getByRole('button', { name: 'Nueva Batería' }).click()
    poner(progreso(150))
    await page.getByTestId('boton-derecho-bat').click()
    await page.getByTestId('boton-derecho-bat').click()
    await expect(aviso(page)).toBeVisible()
    for (let i = 0; i < 10; i++) {
      expect(await cabeceraFormulario(page), 'nada se mueve al subir').toEqual(sin)
      await page.waitForTimeout(100)
    }
    await expect(page.getByRole('status').filter({ hasText: 'Llama azul' }), 'el aviso, también para el lector de pantalla').toHaveCount(1)
    const a = (await aviso(page).boundingBox())!
    const t = (await page.getByRole('button', { name: 'Terminar asignación' }).boundingBox())!
    expect(movil ? a.y + a.height <= t.y : a.x + a.width <= t.x, 'el aviso no tapa «Terminar asignación»').toBe(true)
    await aviso(page).click()
    await expect(aviso(page), 'tocarlo lo quita antes de sus 4 s').toHaveCount(0, { timeout: 500 })
    await expect(formulario).toBeVisible()
    await asentar(page)
    const corren = await enMarcha(page)
    expect(corren.total).toBeGreaterThan(0)
    expect(corren.css, 'ninguna sin fin en CSS').toBe(0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await llamaEntera(barra.locator(NOMBRES.llama))
    await page.emulateMedia({ reducedMotion: 'no-preference' })

    await barra.getByRole('button').click()
    await expect(detalle(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(detalle(page)).toHaveCount(0)
    await expect(barra.getByRole('button')).toBeFocused()

    poner(progreso(155))
    const terminar = page.getByTestId('zona-guardar').getByRole('button')
    await terminar.click()
    await terminar.click()
    await expect(formulario).toHaveCount(0)
    await expect(boton(page)).toHaveAccessibleName(/155\s%/)
    await asentar(page)
    await cabeceraSana(page)
  })
}

// ── Fluidez con la CPU 4 veces más lenta ──────────────────────────────────────────────────────────────────────────────────

type VentanaConNativo = { rafNativo: typeof requestAnimationFrame }

/** Lo que pasa entre un fotograma y el siguiente durante `ms`. */
const fotogramas = (page: Page, ms: number) =>
  page.evaluate((ms) => new Promise<number[]>((listo) => {
    const raf = (window as unknown as VentanaConNativo).rafNativo
    const huecos: number[] = []
    let inicio = 0
    let antes = 0
    const paso = (t: number) => {
      if (inicio === 0) inicio = t
      else huecos.push(t - antes)
      antes = t
      if (t - inicio < ms) raf(paso)
      else listo(huecos)
    }
    raf(paso)
  }), ms)

for (const { ancho, alto } of [{ ancho: 1440, alto: 900 }, { ancho: 390, alto: 844 }]) {
  test(`fluidez a ${ancho} px con la CPU 4 veces más lenta: el fuego no añade tirones`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto })
    // La API falsa fija el reloj y con él sustituye requestAnimationFrame por un temporizador. Se guarda el de verdad antes: los guiones de
    // inicio del contexto corren en orden y este tiene que ir el primero.
    await page.context().addInitScript(() => {
      (window as unknown as VentanaConNativo).rafNativo = window.requestAnimationFrame.bind(window)
    })
    const { poner } = await preparar(page, 404)
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Performance.enable')
    const contador = async (nombre: string) => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === nombre)!.value

    const medir = async () => {
      await asentar(page)
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
      const [recolocar, tarea] = [await contador('LayoutCount'), await contador('TaskDuration')]
      const huecos = await fotogramas(page, 5_000)
      const r = {
        recolocaciones: (await contador('LayoutCount')) - recolocar,
        ocupada: ((await contador('TaskDuration')) - tarea) / 5,
        largos: huecos.filter((h) => h > 34).length / huecos.length,
        p95: [...huecos].sort((a, b) => a - b)[Math.floor(huecos.length * 0.95)],
      }
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
      return r
    }

    await abrir(page)
    const sin = await medir()
    poner(progreso(150)) // la llama azul, la que más piezas mueve
    await abrir(page)
    await expect(boton(page)).toBeVisible()
    const con = await medir()
    await abrirDetalle(page) // dos llamas grandes a la vez: la del botón y la del detalle
    const conDetalle = await medir()

    const texto = (r: typeof sin) => `p95 ${r.p95.toFixed(1)} ms, ${(100 * r.largos).toFixed(1)} % de fotogramas largos, hilo ocupado ${(100 * r.ocupada).toFixed(0)} %, ${r.recolocaciones} recolocaciones`
    console.log(`fluidez ${ancho} px · sin fuego: ${texto(sin)} · con fuego: ${texto(con)} · con el detalle abierto: ${texto(conDetalle)}`)
    expect(con.recolocaciones, 'el pulso no recoloca la página').toBeLessThanOrEqual(sin.recolocaciones + 5)
    expect(con.largos, 'fotogramas de más de 34 ms').toBeLessThanOrEqual(sin.largos + 0.05)
    expect(con.p95).toBeLessThanOrEqual(Math.max(34, sin.p95 * 1.2))
    // Del detalle, que se abre un momento, los fotogramas solo se apuntan: con la CPU así de lenta llena el hilo principal.
    expect(conDetalle.recolocaciones, 'con el detalle abierto, tampoco').toBeLessThanOrEqual(sin.recolocaciones + 5)
  })
}

// ── Mis pendientes, igual que en la 1.20.0 ────────────────────────────────────────────────────────────────────────────────

test.describe('igual que en la 1.20.0', () => {
  test.skip(!CON_CAPTURAS, 'Sin ESCRITORIO_REF no hay con qué comparar')
  for (const { ancho, alto } of ANCHOS) {
    for (const [ruta, nombre] of [['/reparaciones/pendientes', 'reparaciones'], ['/reparaciones/pendientes/glass', 'glass'], ['/reparaciones/pendientes/pulidos', 'pulidos']] as const) {
      test(`contenido de Mis pendientes (${nombre}) a ${ancho} px`, async ({ page }) => {
        await page.setViewportSize({ width: ancho, height: alto })
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await preparar(page, progreso(92))
        await abrir(page, ruta)
        await asentar(page)
        await captura(page.locator('main'), `pendientes-main-${nombre}-${ancho}.png`)
      })
    }
  }
})
