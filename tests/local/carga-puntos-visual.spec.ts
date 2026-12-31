import { expect, test, type Locator, type Page } from '@playwright/test'
import { esperarCarga, prepararApiFalsa } from './apiFalsa'
import { ASIGNACIONES_FALSAS } from './asignacionesFalsas'

// Carga por puntos (spec 2026-12-17 §12 y §14.4): las pantallas nuevas a 1280 y a 390 px, con la API falsa y datos inventados.
// Solo local: `npx playwright test -c playwright.local.config.ts carga-puntos-visual`.
//  - Siempre: lo que no depende de una captura (en el móvil la página no se desborda de lado, la ventana ocupa la pantalla, las
//    pestañas son un desplegable, la columna del técnico va fija, la calculadora debajo de las reglas, el panel sin puntos).
//  - Con ESCRITORIO_REF (carpeta fuera del repo, como escritorio-intacto): además compara con las capturas de referencia
//    (`--update-snapshots` las crea). La primera vez se miran a ojo contra los prototipos del spec.

const CON_CAPTURAS = Boolean(process.env.ESCRITORIO_REF)

// ── Datos inventados ──────────────────────────────────────────────────────────────────────────────────────────────────────

const desglose = (normales: number) => ({ normales, chasis: 0, porCerrar: 0, glass: 1, enEsperaPieza: 0 })
type Puntos = { hecho: number; pendiente: number; cien: number; objetivo: number | null; mediana: boolean }
const filaCarga = (idTec: number, nombre: string, pctHecho: number, pctPendiente: number, p: Puntos | null, ausente = false) => ({
  idTec, nombre, pctHecho: ausente ? 0 : pctHecho, pctPendiente: ausente ? 0 : pctPendiente, hecho: desglose(3), pendiente: desglose(2),
  sinJornada: false, horasHoy: 9, horarioPropio: false,
  puntosHecho: p && !ausente ? p.hecho : null, puntosPendiente: p && !ausente ? p.pendiente : null, puntosCien: p && !ausente ? p.cien : null,
  objetivoDia: p && !ausente ? p.objetivo : null, usaMediana: p && !ausente ? p.mediana : null, ausente,
  salidaHoy: null, salidaHoyPor: null,
  hechoPorTarea: [
    { tarea: 'Batería', cantidad: 3, detalle: null }, { tarea: 'Chasis', cantidad: 4, detalle: null },
    { tarea: 'Glass', cantidad: 1, detalle: null }, { tarea: 'Otro', cantidad: 1, detalle: 'altavoz' },
  ] as { tarea: string; cantidad: number; detalle: string | null }[],
})
function carga(conPuntos: boolean) {
  const filas = (escala: number) => [
    filaCarga(1, 'Técnico A', 62 * escala, 30 * escala, conPuntos ? { hecho: 10.8 * escala, pendiente: 5.2, cien: 17.5, objetivo: 18.4, mediana: false } : null),
    filaCarga(2, 'Técnico B', 45 * escala, 20 * escala, conPuntos ? { hecho: 6.1 * escala, pendiente: 2.7, cien: 13.5, objetivo: 14.2, mediana: false } : null),
    filaCarga(3, 'Técnico C', 20 * escala, 15 * escala, conPuntos ? { hecho: 2.4 * escala, pendiente: 1.8, cien: 12, objetivo: null, mediana: true } : null),
    filaCarga(4, 'Técnico D', 0, 0, conPuntos ? { hecho: 0, pendiente: 0, cien: 0, objetivo: null, mediana: true } : null, true),
  ]
  return { pedidos: filas(0.6), total: filas(1) }
}

const SEMANA_8_30_14_30 = [1, 2, 3, 4, 5].map((dia) => ({ dia, entrada: '08:30', salida: '14:30' }))
const usuario = (idUsu: number, nombre: string, roles: string[], extra: Record<string, unknown> = {}) => ({
  idUsu, nombre, nombreUsuario: nombre.toLowerCase().replace(/[^a-z0-9]/g, ''), roles, activo: true,
  idTec: roles.includes('TECNICO') ? idUsu - 10 : null, esGlass: roles.includes('TECNICO') ? false : null,
  papelEstadistica: roles.includes('TECNICO') ? 'TALLER' : null,
  horarioDesde: null, horarioDias: null, ausenteHoy: false, ausenciaDesde: null, ausenciaHasta: null, ...extra,
})
const USUARIOS = [
  usuario(11, 'Técnico 1', ['TECNICO'], { horarioDesde: '2026-09-01', horarioDias: SEMANA_8_30_14_30, ausenciaDesde: '2026-12-22', ausenciaHasta: '2027-01-05' }),
  usuario(12, 'Técnico 2', ['TECNICO'], { ausenteHoy: true, ausenciaDesde: '2026-12-14', ausenciaHasta: '2026-12-14' }),
  usuario(13, 'Técnico 3', ['TECNICO'], { papelEstadistica: 'APOYO' }),
  usuario(14, 'Técnico 4', ['TECNICO', 'LOGISTICA']),
  usuario(21, 'Logística 1', ['LOGISTICA']),
  usuario(22, 'Rendimiento 1', ['LOGISTICA', 'RENDIMIENTO']),
]
const PERIODOS = [{ desde: '2026-09-01', hasta: null, taller: false, dias: SEMANA_8_30_14_30 }]

/** Días del rango pedido (ISO, en UTC para no cambiar de día). */
function diasEntre(desde: string, hasta: string): string[] {
  const out: string[] = []
  for (let d = new Date(`${desde}T00:00:00Z`); d <= new Date(`${hasta}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) out.push(d.toISOString().slice(0, 10))
  return out
}
function calendario(desde: string, hasta: string) {
  const dias = diasEntre(desde, hasta)
  const en = (lista: string[]) => lista.filter((d) => dias.includes(d))
  return {
    ausencias: en(['2026-12-04', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-04', '2027-01-05']),
    trabajados: en(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-09', '2026-12-10', '2026-12-11']).map((fecha, i) => ({ fecha, primera: ['8:34', '8:41', '9:02', '8:37', '8:45', '8:52'][i] })),
    festivos: en(['2026-12-08', '2026-12-25', '2027-01-01', '2027-01-06']),
    sinHorario: dias.filter((d) => [0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay())),
    tramos: [{ desde: '2026-12-04', hasta: '2026-12-04', dias: 1 }, { desde: '2026-12-22', hasta: '2027-01-05', dias: 9 }],
    desdeHoy: 9,
  }
}

const tecnico = (idTec: number, nombre: string, nivel: number, jornadas: number, objetivo: number | null, mes: number[], extra = {}) => ({
  idTec, nombre, nivel, jornadas, usaMediana: false, objetivo, esteMes: mes[0], mesAnterior: mes[1], estaSemana: mes[2], semanaAnterior: mes[3],
  horasExtraMes: 2.5, horarioPropio: false, mediaGrupo: 13.6, mejorGrupo: 16, mesPorCategoria: [{ categoria: 'Pantalla', puntos: 48.5, unidades: 40 }, { categoria: 'Batería', puntos: 31, unidades: 31 }],
  racha: 16, rachaDesde: '2026-10-06', rachaHasta: '2026-11-12', rachaDias: 27, semana: 18.4, semanaDesde: '2026-10-19', semanaDias: 5,
  ...extra,
})
const VISTA = {
  hasta: '2026-12-13',
  taller: { esteMes: 61.4, mesAnterior: 58.9, estaSemana: 63, semanaAnterior: 60.2 },
  produccion: { puntos: 812.5, telefonos: 540, puntosExtra: 46, telefonosExtra: 31, puntosApoyo: 21.5, telefonosApoyo: 14 },
  media: 17.7,
  mejor: 21,
  semanaMejor: 24,
  referencia: 22.5,
  idMejor: 2,
  // Los valores con que se calculó el mes (spec §6): la explicación de Técnicos sale con estos.
  parametros: { pesoMedia: 10, pesoMejor: 25, minEquipo: 60, minObjetivo: 20 },
  filas: [
    tecnico(1, 'Técnico 1', 12, 98, 13, [12.6, 11.8, 13.1, 12.2], { horarioPropio: true }),
    tecnico(2, 'Técnico 2', 16, 104, 21.4, [15.2, 16.4, 14.8, 16.1], { racha: 21, rachaDesde: '2026-11-25', rachaHasta: '2026-12-22', rachaDias: 20, semana: 24, semanaDesde: '2026-12-14', semanaDias: 5 }),
    tecnico(4, 'Técnico 4', 12.3, 87.5, 13.2, [11.9, 12.4, 12.8, 11.5]),
    tecnico(5, 'Técnico 5', 11, 14, null, [10.2, null, 10.9, 9.8], { usaMediana: false, racha: null, rachaDesde: null, rachaHasta: null, rachaDias: null, semana: null, semanaDesde: null, semanaDias: null }),
  ],
  equipo: { nivel: 13.4, racha: 17.7, objetivo: 14.1, esteMes: 13.2, mesAnterior: 13.5, estaSemana: 13.6, semanaAnterior: 13.3, horasExtraMes: 2.5 },
  apoyo: [{ idTec: 3, nombre: 'Técnico 3', puntosMes: 21.5, telefonosMes: 14, puntosMesAnterior: 18, telefonosMesAnterior: 12, puntosSemana: 6.5, telefonosSemana: 4, puntosSemanaAnterior: 5, telefonosSemanaAnterior: 3 }],
}
// Calibración por días mezclados (spec 2026-12-22 §8): «Medido» lo escribe el servidor en cada fila.
const IGUALADO = 'igualado: día de glass 12,0 → día de reparación 13,2 (factor 1,10; 150 y 300 días)'
const filaPuntos = (clave: string, nombre: string, puntos: number, medido: string, extra: Record<string, unknown> = {}) => ({
  clave, nombre, puntos, puntosErp: null, aMano: false, medible: false, principal: false, minutos: null, casos: null, reconoce: `Pieza «${clave}…»`, medido, ...extra,
})
const filaDelErp = (clave: string, nombre: string, puntos: number, medido: string, extra: Record<string, unknown> = {}) =>
  filaPuntos(clave, nombre, puntos, medido, { puntosErp: puntos, medible: true, ...extra })
const TABLA_PUNTOS = {
  filas: [
    filaPuntos('bateria', 'Batería', 1, 'referencia · 1 punto = 20,5 min · 3.175 casos', { principal: true, minutos: 20.5, casos: 3175 }),
    filaDelErp('chasis', 'Chasis', 3.26, 'medido 3,26 · 66,6 min · ±7 % · 896 casos · aplicado el 01/01', { principal: true }),
    filaDelErp('pantalla', 'Pantalla', 1.5, 'medido 1,25 · ±35 % · 258 casos · poco preciso, no se aplica', { principal: true }),
    filaDelErp('camara', 'Cámara', 0.7, 'pocos casos (12; hacen falta 40)', { principal: true }),
    filaDelErp('puerto_carga', 'Puerto de carga', 1.2, 'se mide el día 1 con los días de trabajo', { principal: true }),
    filaDelErp('otro', 'Otro', 0.8, 'medido 0,82 · 16,8 min · ±9 % · 293 casos · igual'),
    filaDelErp('pulido', 'Pulido', 0.75, 'medido 0,92 · ±12 % · manda el valor a mano', { aMano: true, puntosErp: 0.92 }),
    filaDelErp('glass', 'Glass', 0.7, IGUALADO, { aMano: true, puntosErp: 0.688 }),
    filaDelErp('marco', 'Marco', 0.688, IGUALADO),
    filaDelErp('laser', 'Láser', 0.275, IGUALADO),
    filaPuntos('abrir', 'Abrir', 0.375, 'a mano'),
    filaPuntos('revision', 'Revisión', 0.2, 'a mano'),
  ],
  reglas: [
    { clave: 'comb_segunda', nombre: 'Segunda pieza principal', valor: 0.5, explicacion: 'Las principales que no son la de más puntos cuentan a la mitad' },
    { clave: 'comb_tope_telefono', nombre: 'Tope por teléfono', valor: 4, explicacion: 'Una reparación no pasa de 4 puntos' },
  ],
  registro: [
    { fecha: '2026-12-01T03:05:00', usuario: 'ERP', accion: 'IGUALACION_GLASS', detalle: 'Igualación de glass: día de glass 12,0 → día de reparación 13,2 (factor 1,10; 150 y 300 días). glass 0,7 (a mano; el ERP calcula 0,688); marco 0,625 → 0,688; laser 0,25 → 0,275' },
    { fecha: '2026-12-01T03:04:00', usuario: 'ERP', accion: 'CALIBRACION_PUNTOS', detalle: 'Calibración por días mezclados: 288 días, batería 20,5 min. chasis 3,0 → 3,26; pantalla: margen; camara: pocas; otro: igual; pulido: a mano' },
  ],
}
const ESTIMACION = [
  { tipo: 'NORMAL', nombre: 'Reparación normal', puntos: 1.18, puntosErp: 1.18, aMano: false, casos: 812 },
  { tipo: 'CHASIS', nombre: 'Reparación con chasis', puntos: 3.4, puntosErp: 3.31, aMano: true, casos: 64 },
  { tipo: 'GLASS', nombre: 'Glass', puntos: 1.43, puntosErp: 1.43, aMano: false, casos: 23 },
  { tipo: 'PULIDO', nombre: 'Pulido', puntos: 0.75, puntosErp: 0.75, aMano: false, casos: 401 },
]
const OBJETIVOS = { ...VISTA.parametros }
const PREVIA = VISTA.filas.map((f) => ({ idTec: f.idTec, nombre: f.nombre, papel: 'TALLER', nivel: f.nivel, usaMediana: false, racha: f.racha, semana: f.semana, objetivoActual: f.objetivo, objetivoNuevo: f.objetivo }))
const CALCULO = { lineas: [{ clave: 'pantalla', nombre: 'Pantalla', base: 1.6, puntos: 1.6 }, { clave: 'bateria', nombre: 'Batería', base: 1, puntos: 0.5 }], total: 2.1 }

// ── Sesiones y rutas ──────────────────────────────────────────────────────────────────────────────────────────────────────

const SESION_RENDIMIENTO = { idUsu: 22, nombreUsuario: 'rendimiento1', nombre: 'Rendimiento 1', rol: 'SUPERTECNICO', roles: ['LOGISTICA', 'RENDIMIENTO'], idTec: null, token: 'jwt-rend', passwordTemporal: false }
const SESION_LOGISTICA = { idUsu: 21, nombreUsuario: 'logistica1', nombre: 'Logística 1', rol: 'SUPERTECNICO', roles: ['LOGISTICA'], idTec: null, token: 'jwt-log', passwordTemporal: false }

type Quien = 'admin' | 'rendimiento' | 'logistica'

async function preparar(page: Page, quien: Quien, opciones: { panel?: 'abierto' | 'cerrado'; asignaciones?: typeof ASIGNACIONES_FALSAS } = {}) {
  await prepararApiFalsa(page, { panel: opciones.panel ?? 'cerrado', asignaciones: opciones.asignaciones })
  // Otra sesión encima de la de la API falsa (los guiones de inicio corren en orden).
  if (quien !== 'admin') {
    const s = quien === 'rendimiento' ? SESION_RENDIMIENTO : SESION_LOGISTICA
    await page.addInitScript((datos) => localStorage.setItem('fsgr.sesion', JSON.stringify(datos)), s)
  }
  const conPuntos = quien !== 'logistica'
  // Las rutas registradas después mandan sobre las de prepararApiFalsa.
  await page.route((u) => u.pathname.startsWith('/api/'), async (route) => {
    const url = new URL(route.request().url())
    const ruta = url.pathname
    const metodo = route.request().method()
    if (ruta === '/api/reparaciones/carga-tecnicos') return route.fulfill({ json: carga(conPuntos) })
    if (ruta === '/api/usuarios' && metodo === 'GET') return route.fulfill({ json: USUARIOS })
    if (/^\/api\/usuarios\/\d+\/horario$/.test(ruta)) return route.fulfill({ json: PERIODOS })
    if (/^\/api\/usuarios\/\d+\/ausencias$/.test(ruta) && metodo === 'GET')
      return route.fulfill({ json: calendario(url.searchParams.get('desde') ?? '2026-12-01', url.searchParams.get('hasta') ?? '2026-12-31') })
    if (ruta === '/api/rendimiento/tecnicos') return route.fulfill({ json: VISTA })
    if (ruta === '/api/rendimiento/puntos-fila' && metodo === 'GET') return route.fulfill({ json: TABLA_PUNTOS })
    if (ruta === '/api/rendimiento/estimacion' && metodo === 'GET') return route.fulfill({ json: ESTIMACION })
    if (ruta === '/api/rendimiento/objetivos' && metodo === 'GET') return route.fulfill({ json: OBJETIVOS })
    if (ruta === '/api/rendimiento/objetivos/previa') return route.fulfill({ json: PREVIA })
    if (ruta === '/api/rendimiento/calculadora') return route.fulfill({ json: CALCULO })
    return route.fallback()
  })
}

async function captura(page: Page, nombre: string) {
  if (!CON_CAPTURAS) return
  await expect(page).toHaveScreenshot(nombre, {
    maxDiffPixels: 0,
    animations: 'disabled',
    timeout: 20_000,
    fullPage: true,
    mask: [page.getByText(/Gestión de Stock y Reparaciones V\./)],
  })
}

async function sinDesbordeLateral(page: Page) {
  const { ancho, visible } = await page.evaluate(() => ({ ancho: document.documentElement.scrollWidth, visible: window.innerWidth }))
  expect(ancho, 'la página no se desborda de lado').toBeLessThanOrEqual(visible)
}

// Con una ventana abierta el resto de la página queda con aria-hidden y no se encuentra por su rol: el panel se busca por testid.
const panelDe = (page: Page) => page.getByTestId('panel-carga')
const burbujaDe = (page: Page) => page.locator('[data-slot="tooltip-content"]')
const relojDe = (page: Page, nombre: string) => panelDe(page).getByLabel(`Salida de hoy de ${nombre}`)
const ventanaSalida = (page: Page) => page.getByRole('dialog', { name: 'Salida de Técnico A' })

/** Arrastra el panel por su cabecera hasta el borde izquierdo: allí la burbuja sale a la derecha de la fila. */
async function llevarPanelALaIzquierda(page: Page) {
  const asa = (await panelDe(page).getByText('Carga de técnicos', { exact: true }).boundingBox())!
  await page.mouse.move(asa.x + 10, asa.y + 5)
  await page.mouse.down()
  await page.mouse.move(40, asa.y + 5, { steps: 10 })
  await page.mouse.up()
}

/** Nada lo tapa: en su centro, lo de arriba del todo es él (o algo suyo). */
async function sinTapar(cosa: Locator, que: string) {
  await cosa.scrollIntoViewIfNeeded()
  await expect.poll(() => cosa.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
  }), que).toBe(true)
}

/** Con el panel a la izquierda y la burbuja de la fila encima del reloj: pulsa el reloj nada más llegar y poco después, en el
 *  centro y a la derecha; cada vez se abre «Salida de …», que se cierra con Escape. `tras`: qué mirar después de cada una. */
async function pulsarRelojBajoLaBurbuja(page: Page, tras?: () => Promise<void>) {
  const nombre = panelDe(page).getByText('Técnico A', { exact: true })
  const reloj = relojDe(page, 'Técnico A')
  const burbuja = burbujaDe(page)
  const r = (await reloj.boundingBox())!
  // La flecha llega al centro del reloj; la burbuja y su envoltorio de Radix (otra caja, del mismo tamaño), a su mitad derecha.
  const centro = { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  const derecha = { x: r.x + r.width - 4, y: centro.y }
  // ms entre llegar al reloj y pulsar: la burbuja sigue ahí, cerrándose, unos 150.
  for (const [punto, espera] of [[centro, 0], [derecha, 0], [derecha, 50], [derecha, 100], [derecha, 150]] as const) {
    await nombre.hover()
    await expect(burbuja).toHaveAttribute('data-side', 'right')
    // Con la burbuja abierta encima, lo que recibe el puntero en todo el reloj es el reloj.
    await expect.poll(async () => (await burbuja.boundingBox())!.x, 'la burbuja cubre la derecha del reloj').toBeLessThan(derecha.x)
    for (const p of [centro, derecha])
      expect(await reloj.evaluate((el, q) => el.contains(document.elementFromPoint(q.x, q.y)), p), 'el puntero llega al reloj').toBe(true)
    await page.mouse.move(punto.x, punto.y)
    if (espera) await page.waitForTimeout(espera)
    await page.mouse.down()
    await page.mouse.up()
    await expect(ventanaSalida(page), `clic a los ${espera} ms`).toBeVisible()
    await expect(burbuja).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(ventanaSalida(page)).toHaveCount(0)
    await tras?.()
  }
}

const ANCHOS = [
  { ancho: 1280, alto: 800, movil: false },
  { ancho: 390, alto: 844, movil: true },
] as const

for (const { ancho, alto, movil } of ANCHOS) {
  test.describe(`carga por puntos a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: alto }, hasTouch: movil })

    test('panel de carga con RENDIMIENTO y un técnico ausente', async ({ page }) => {
      await preparar(page, 'rendimiento', { panel: 'abierto' })
      await page.goto('/stock')
      await esperarCarga(page)
      const panel = page.getByRole('region', { name: 'Carga de técnicos' })
      await expect(panel).toBeVisible()
      await expect(panel.getByText('No vienen hoy')).toBeVisible()
      await expect(panel.getByText('Ausente', { exact: true })).toBeVisible()
      // La cifra en puntos («hecho / 100 %») sale en el escritorio y no en el móvil (spec §12.4). El panel abre en
      // «Pedidos»: 10,8 × 0,6 = 6,5.
      if (movil) await expect(panel.getByText('6,5 / 17,5')).toBeHidden()
      else await expect(panel.getByText('6,5 / 17,5')).toBeVisible()
      if (movil) await sinDesbordeLateral(page)
      await captura(page, `cp-panel-rendimiento-${ancho}.png`)
    })

    test('panel de carga sin RENDIMIENTO (logística)', async ({ page }) => {
      await preparar(page, 'logistica', { panel: 'abierto' })
      await page.goto('/stock')
      await esperarCarga(page)
      const panel = page.getByRole('region', { name: 'Carga de técnicos' })
      await expect(panel).toBeVisible()
      await expect(panel.getByText(/\d \/ \d/)).toHaveCount(0)
      await expect(panel.getByText('Ausente', { exact: true })).toBeVisible()
      await captura(page, `cp-panel-logistica-${ancho}.png`)
    })

    for (const quien of ['rendimiento', 'logistica'] as const) {
      test(`burbuja de la fila como ${quien} (1.20.0)`, async ({ page }) => {
        await preparar(page, quien, { panel: 'abierto' })
        await page.goto('/stock')
        await esperarCarga(page)
        const panel = page.getByRole('region', { name: 'Carga de técnicos' })
        const lista = panel.getByRole('list', { name: 'Carga por técnico' })
        const nombre = lista.getByText('Técnico A', { exact: true })
        // La fila ya no lleva el title del navegador (el reloj sí, «Salida de hoy»).
        await expect(lista.locator('[title]:not([title="Salida de hoy"])')).toHaveCount(0)
        const burbuja = burbujaDe(page)
        if (movil) {
          // En el móvil no hay burbuja, como antes (logística: el toque lleva a Asignaciones).
          await nombre.tap()
          await page.waitForTimeout(600) // más que los 400 ms que tarda en salir: si no, contaría 0 antes de tiempo
          await expect(burbuja).toHaveCount(0)
          return
        }
        await nombre.hover()
        await expect(burbuja).toBeVisible()
        await expect(burbuja).toContainText('Pedidos')
        await expect(burbuja).toContainText('Hecho hoy')
        await expect(burbuja).toContainText('Otro · altavoz')
        // «rendimiento» lleva también LOGISTICA: su fila se pulsa y trae la pista, como la de logística.
        await expect(burbuja).toContainText('Click: ver sus asignaciones')
        if (quien === 'rendimiento') await expect(burbuja).toContainText('Puntos:')
        else await expect(burbuja).not.toContainText('Puntos:')
        // A la izquierda de la fila, sin taparla.
        const caja = (await burbuja.boundingBox())!
        const fila = (await nombre.boundingBox())!
        expect(caja.x + caja.width).toBeLessThanOrEqual(fila.x)
        await captura(page, `cp-burbuja-${quien}-pedidos-${ancho}.png`)
        await page.mouse.move(0, 0)
        await expect(burbuja).toHaveCount(0)
        await panel.getByRole('button', { name: 'Total', exact: true }).click()
        await nombre.hover()
        await expect(burbuja).toContainText('Total')
        await captura(page, `cp-burbuja-${quien}-total-${ancho}.png`)
      })
    }

    test('ventana «Salida de …»: encima del panel, con sus combos y su confirmación a la vista (1.20.0)', async ({ page }) => {
      await preparar(page, 'rendimiento', { panel: 'abierto' })
      await page.goto('/stock')
      await esperarCarga(page)
      const reloj = relojDe(page, 'Técnico A')
      const lado = movil ? 44 : 24
      expect(await reloj.boundingBox()).toMatchObject({ width: lado, height: lado })
      if (movil) await sinDesbordeLateral(page)
      await reloj.click()
      const ventana = ventanaSalida(page)
      const hora = ventana.getByRole('combobox', { name: 'Sale a las' })
      await expect(hora).toHaveText('18:00')
      await sinTapar(ventana.getByRole('button', { name: 'Close' }), 'la ✕ de la ventana')
      if (movil) {
        await expect.poll(async () => ventana.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 })
        expect(await hora.boundingBox()).toMatchObject({ x: 16, width: 358, height: 44 })
      }
      await captura(page, `cp-salida-${ancho}.png`)

      await hora.click()
      const trece = page.getByRole('listbox', { name: 'Sale a las' }).getByRole('button', { name: /^13:00/ })
      await sinTapar(trece, 'una hora de la lista')
      await trece.click()
      await ventana.getByRole('button', { name: 'Hasta el…' }).click()
      const dia = ventana.getByRole('combobox', { name: 'Hasta el día' })
      if (movil) expect(await dia.boundingBox()).toMatchObject({ x: 16, width: 358, height: 44 })
      await dia.click()
      const jueves = page.getByRole('listbox', { name: 'Hasta el día' }).getByRole('button', { name: 'jue 17/12' })
      await sinTapar(jueves, 'un día de la lista')
      await jueves.click()
      await expect(ventana.getByText('Se marcarán 3 días hasta las 13:00: 14/12, 15/12, 17/12.')).toBeVisible()
      await expect(ventana.getByText('No se marca el 16/12: entra a las 15:00.')).toBeVisible()
      if (movil) await sinDesbordeLateral(page)
      await captura(page, `cp-salida-hasta-${ancho}.png`)

      await ventana.getByRole('button', { name: 'Quitar todos' }).click()
      const pregunta = page.getByRole('dialog', { name: '¿Quitar todos los días marcados?' })
      await sinTapar(pregunta.getByRole('button', { name: 'Quitar todos' }), 'el botón de la confirmación')
      // Escape cierra solo la pregunta: la ventana sigue con lo elegido.
      await page.keyboard.press('Escape')
      await expect(pregunta).toHaveCount(0)
      await expect(hora).toHaveText('13:00')
    })

    for (const quien of ['admin', 'rendimiento'] as const) {
      test(`Gestión › Usuarios como ${quien}`, async ({ page }) => {
        await preparar(page, quien)
        await page.goto('/gestion/usuarios')
        await esperarCarga(page)
        const fila1 = page.getByRole('row', { name: /^Técnico 1/ })
        await expect(fila1.getByRole('button', { name: 'Horario propio: L–V 8:30–14:30' })).toBeVisible()
        await expect(fila1.getByText('No viene 22/12 – 05/01')).toBeVisible()
        await expect(page.getByRole('row', { name: /^Técnico 2/ }).getByText('No viene hoy')).toBeVisible()
        if (quien === 'rendimiento') {
          // Solo el reloj, sin el alta ni las demás acciones (spec §12.3).
          await expect(page.getByRole('button', { name: 'Registrar usuario' })).toHaveCount(0)
          await expect(page.getByRole('button', { name: 'Eliminar' })).toHaveCount(0)
          await expect(fila1.getByRole('button', { name: 'Horario y días que no viene' })).toBeVisible()
        } else {
          await expect(page.getByRole('button', { name: 'Registrar usuario' })).toBeVisible()
        }
        await captura(page, `cp-usuarios-${quien}-${ancho}.png`)
      })
    }

    test('Cambiar roles: tres casillas y sin selector de grupo (el grupo es la columna de la lista)', async ({ page }) => {
      await preparar(page, 'admin')
      await page.goto('/gestion/usuarios')
      await esperarCarga(page)
      await page.getByRole('row', { name: /^Técnico 4/ }).getByRole('button', { name: 'Cambiar roles' }).click()
      const dialogo = page.getByRole('dialog', { name: 'Cambiar roles' })
      await expect(dialogo).toBeVisible()
      await expect(dialogo.getByRole('checkbox')).toHaveCount(3)
      await expect(dialogo.getByText(/Grupo/)).toHaveCount(0)
      if (movil) await sinDesbordeLateral(page)
      await captura(page, `cp-cambiar-roles-${ancho}.png`)
    })

    test('tooltip del horario abierto', async ({ page }) => {
      await preparar(page, 'admin')
      await page.goto('/gestion/usuarios')
      await esperarCarga(page)
      const chip = page.getByRole('button', { name: 'Horario propio: L–V 8:30–14:30' })
      if (movil) await chip.tap()
      else await chip.hover()
      await expect(page.getByText('Horario propio desde el 01/09/2026')).toBeVisible()
      await expect(page.getByText('Semana: 30 h (el taller, 40 h)')).toBeVisible()
      if (movil) await sinDesbordeLateral(page)
      await captura(page, `cp-tooltip-horario-${ancho}.png`)
    })

    test('la ventana del reloj: «Horario» y «Días que no viene»', async ({ page }) => {
      await preparar(page, 'rendimiento')
      await page.goto('/gestion/usuarios')
      await esperarCarga(page)
      await page.getByRole('row', { name: /^Técnico 1/ }).getByRole('button', { name: 'Horario y días que no viene' }).click()
      const ventana = page.getByRole('dialog', { name: 'Técnico 1' })
      await expect(ventana).toBeVisible()
      if (movil) await expect.poll(async () => ventana.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 })
      await expect(ventana.getByRole('button', { name: 'Horario', exact: true })).toHaveAttribute('aria-pressed', 'true')
      await captura(page, `cp-reloj-horario-${ancho}.png`)

      await ventana.getByRole('button', { name: /Días que no viene/ }).click()
      const cal = ventana.getByLabel('Calendario')
      await expect(cal).toBeVisible()
      // Dos días pendientes de marcar y el aviso del día con trabajo.
      await cal.getByRole('button', { name: /^15 de diciembre/ }).click()
      await cal.getByRole('button', { name: /^16 de diciembre/ }).click()
      await cal.getByRole('button', { name: /^10 de diciembre/ }).click()
      await expect(ventana.getByText('Ya ha registrado una reparación el 10/12 a las 8:45: ese día sí vino.')).toBeVisible()
      await expect(ventana.getByText('marcar 2 días')).toBeVisible()
      if (movil) {
        const caja = (await cal.boundingBox())!
        expect(caja.x + caja.width, 'el calendario cabe en el ancho').toBeLessThanOrEqual(390)
        await sinDesbordeLateral(page)
      }
      await captura(page, `cp-reloj-dias-${ancho}.png`)
    })

    test('Estadísticas › Rendimiento › Técnicos', async ({ page }) => {
      await preparar(page, 'rendimiento')
      await page.goto('/estadisticas/rendimiento')
      await esperarCarga(page)
      await expect(page.getByRole('table', { name: 'Equipo' })).toBeVisible()
      await expect(page.getByRole('table', { name: 'Apoyo' })).toBeVisible()
      await expect(page.getByText(/^Lo que genera el taller este mes: /)).toBeVisible()
      if (movil) {
        await expect(page.getByRole('combobox', { name: 'Pestaña' })).toBeVisible()
        await expect(page.getByRole('tablist', { name: 'Pestañas de Rendimiento' })).toBeHidden()
        await sinDesbordeLateral(page)
      }
      // Se despliega un técnico para que salga su explicación del mejor tramo.
      await page.getByRole('button', { name: /Técnico 2/ }).first().click()
      // La fila desplegada parte sus líneas al ancho de la pantalla (spec §10): no empuja la página de lado.
      // Las jornadas del mejor tramo salen de los valores del mes (`parametros`).
      const mejorTramo = page.getByText(/^Mejor tramo: 20 jornadas seguidas del /)
      await expect(mejorTramo).toBeVisible()
      // «Racha» es solo la de días al 100 % (1.21.0).
      await expect(page.getByRole('table', { name: 'Equipo' })).not.toContainText(/racha/i)
      if (movil) {
        await sinDesbordeLateral(page)
        const caja = await mejorTramo.locator('..').boundingBox()
        const marco = await page.getByRole('table', { name: 'Equipo' }).locator('..').boundingBox()
        expect(caja!.x + caja!.width, 'la explicación cabe en lo que se ve de la tabla').toBeLessThanOrEqual(marco!.x + marco!.width)
      }
      await captura(page, `cp-rendimiento-tecnicos-${ancho}.png`)
    })

    for (const [id, etiqueta, tabla] of [
      ['puntos', 'Puntos', 'Puntos por fila'],
      ['objetivos', 'Objetivos', 'Vista previa de objetivos'],
    ] as const) {
      test(`Estadísticas › Rendimiento › ${etiqueta}`, async ({ page }) => {
        await preparar(page, 'rendimiento')
        await page.goto('/estadisticas/rendimiento')
        await esperarCarga(page)
        if (movil) await page.getByRole('combobox', { name: 'Pestaña' }).selectOption(id)
        else await page.getByRole('tab', { name: etiqueta }).click()
        // La vista previa de objetivos solo sale al cambiar un peso.
        if (id === 'objetivos') await page.getByRole('textbox', { name: 'Peso de la referencia del mejor (%)' }).fill('30')
        const t = page.getByRole('table', { name: tabla })
        await expect(t).toBeVisible()
        if (id === 'puntos') {
          await expect(t.getByRole('columnheader')).toHaveText(['Tarea', 'Puntos'])
          await expect(page.getByRole('table', { name: 'Estimación por asignación' })).toBeVisible()
        }
        if (movil) {
          await sinDesbordeLateral(page)
          if (id === 'puntos') {
            // La primera columna (la tarea) va fija al desplazar la tabla dentro de su marco.
            const primera = t.locator('tbody tr').first().locator('td').first()
            expect(await primera.evaluate((el) => getComputedStyle(el).position)).toBe('sticky')
            // La estimación por asignación va debajo de «Puntos por fila», no al lado.
            const estimacion = (await page.getByRole('table', { name: 'Estimación por asignación' }).boundingBox())!
            expect(estimacion.y).toBeGreaterThan((await t.boundingBox())!.y + (await t.boundingBox())!.height - 1)
            // La calculadora va debajo de las reglas.
            const reglas = (await page.getByRole('heading', { name: 'Reglas de combinación' }).boundingBox())!
            const calculadora = (await page.getByRole('heading', { name: 'Calculadora' }).boundingBox())!
            expect(calculadora.y).toBeGreaterThan(reglas.y)
          }
        }
        await captura(page, `cp-rendimiento-${id}-${ancho}.png`)
      })
    }
  })
}

test.describe('panel de carga y ventanas, solo escritorio (1.20.0)', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('con «Asignar trabajos» abierta: la burbuja y «Salida de …» van encima, y Escape no se lleva la ventana', async ({ page }) => {
    await preparar(page, 'admin', { panel: 'abierto', asignaciones: ASIGNACIONES_FALSAS })
    await page.goto('/reparaciones/asignaciones')
    await esperarCarga(page)
    await page.getByRole('button', { name: 'Asignar', exact: true }).click()
    const campo = page.getByPlaceholder('Escanea o escribe el IMEI (15 dígitos)...')
    await campo.fill('3500000')
    await panelDe(page).getByText('Técnico A', { exact: true }).hover()
    const burbuja = burbujaDe(page)
    await expect(burbuja).toBeVisible()
    // La burbuja no coge el puntero, tampoco con una ventana abierta, y así `elementFromPoint` no la ve: se le devuelve solo para
    // mirar qué hay arriba del todo.
    await expect(burbuja).toHaveCSS('pointer-events', 'none')
    await burbuja.evaluate((el) => { el.style.pointerEvents = 'auto' })
    await sinTapar(burbuja, 'la burbuja')
    await burbuja.evaluate((el) => { el.style.pointerEvents = 'none' })
    // Un Escape quita la burbuja, no la ventana.
    await page.keyboard.press('Escape')
    await expect(burbuja).toHaveCount(0)
    await expect(campo).toHaveValue('3500000')
    await relojDe(page, 'Técnico A').click()
    const ventana = ventanaSalida(page)
    const hora = ventana.getByRole('combobox', { name: 'Sale a las' })
    await sinTapar(hora, 'el combo de la hora')
    await hora.click()
    await sinTapar(page.getByRole('listbox', { name: 'Sale a las' }).getByRole('button', { name: /^18:00/ }), 'una hora de la lista')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await ventana.getByRole('button', { name: 'Cancelar' }).click()
    await expect(ventana).toHaveCount(0)
    await expect(campo).toHaveValue('3500000')
  })

  test('la burbuja más larga cabe en una pantalla de 600 px, en la primera fila y en la última', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 600 })
    await preparar(page, 'rendimiento', { panel: 'abierto' })
    const tareas = ['Batería', 'Chasis', 'Pantalla', 'Puerto de carga', 'Cámara', 'Face ID', 'Digitalizador', 'Tapa', 'Glass', 'Marco', 'Pulido', 'Láser', 'Abrir y cerrar', 'Otro']
    const hechoPorTarea = tareas.map((tarea) => ({ tarea, cantidad: 12, detalle: tarea === 'Otro' ? 'altavoz, antena, auricular, bandeja de la SIM, botón de encendido, limpieza de la placa, sensor de proximidad, vibrador, wifi' : null }))
    const pendiente = { normales: 4, chasis: 2, porCerrar: 1, glass: 3, enEsperaPieza: 2 }
    const filas = Array.from({ length: 12 }, (_, i) => ({
      ...filaCarga(i + 1, `Técnico ${'ABCDEFGHIJKL'[i]}`, 60 - 4 * i, 20, { hecho: 9, pendiente: 4, cien: 20, objetivo: 20, mediana: false }),
      hechoPorTarea, pendiente, salidaHoy: '18:00', salidaHoyPor: 'Responsable',
    }))
    await page.route('**/api/reparaciones/carga-tecnicos', (route) => route.fulfill({ json: { pedidos: filas, total: filas } }))
    await page.goto('/stock')
    await esperarCarga(page)
    for (const nombre of ['Técnico A', 'Técnico L']) {
      await panelDe(page).getByText(nombre, { exact: true }).hover()
      const burbuja = burbujaDe(page).filter({ hasText: nombre })
      await expect(burbuja).toBeVisible()
      // Entra con una animación: se espera a que esté en su sitio.
      await expect.poll(async () => {
        const c = (await burbuja.boundingBox())!
        return c.height > 400 && c.x >= 0 && c.y >= 0 && c.y + c.height <= 600
      }, `la burbuja de ${nombre} entera en la pantalla`).toBe(true)
    }
  })

  test('con el panel a la izquierda, la burbuja sale a la derecha y se quita al ir al reloj', async ({ page }) => {
    await preparar(page, 'rendimiento', { panel: 'abierto' })
    await page.goto('/stock')
    await esperarCarga(page)
    await llevarPanelALaIzquierda(page)
    const nombre = panelDe(page).getByText('Técnico A', { exact: true })
    await nombre.hover()
    const burbuja = burbujaDe(page)
    await expect(burbuja).toHaveAttribute('data-side', 'right')
    const reloj = relojDe(page, 'Técnico A')
    const r = (await reloj.boundingBox())!
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 15 })
    await expect(burbuja).toHaveCount(0)
    await page.mouse.down()
    await page.mouse.up()
    await expect(ventanaSalida(page)).toBeVisible()
  })

  test('con el panel a la izquierda, la burbuja no se lleva el clic del reloj', async ({ page }) => {
    await preparar(page, 'rendimiento', { panel: 'abierto' })
    await page.goto('/stock')
    await esperarCarga(page)
    await llevarPanelALaIzquierda(page)
    await pulsarRelojBajoLaBurbuja(page)
  })

  test('con el panel a la izquierda y «Asignar trabajos» abierta, la burbuja tampoco se lleva el clic del reloj', async ({ page }) => {
    await preparar(page, 'admin', { panel: 'abierto', asignaciones: ASIGNACIONES_FALSAS })
    await page.goto('/reparaciones/asignaciones')
    await esperarCarga(page)
    await page.getByRole('button', { name: 'Asignar', exact: true }).click()
    const campo = page.getByPlaceholder('Escanea o escribe el IMEI (15 dígitos)...')
    await campo.fill('3500000')
    await llevarPanelALaIzquierda(page)
    // Si el clic cayera en la burbuja, la ventana lo tomaría por un clic fuera y preguntaría si se cierra.
    await pulsarRelojBajoLaBurbuja(page, async () => {
      await expect(page.getByRole('dialog')).toHaveCount(1)
      await expect(campo).toHaveValue('3500000')
    })
  })
})
