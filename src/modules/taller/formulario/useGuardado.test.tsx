import { useReducer } from 'react'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderConProviders, SESION_SUPER, SESION_TEC } from '@/test/render'
import { server } from '@/test/server'
import { agrupados, componente, detalleEdicion } from '../test/fabrica'
import { estadoInicial, reducir, textoBotonGuardar, zonaGuardarVisible, type AccionFormulario, type DatosEditar, type DatosNuevo, type EstadoFormulario } from './estado'
import { sumarOElegir } from './test/acciones'
import { conRegistro, type LlamadaRegistrada } from './test/handlers'
import { fechaGuardado, useGuardado } from './useGuardado'

const DATOS: DatosNuevo = { modo: 'nuevo', idAsignacion: 'A20260916_1', imei: '355400000000111', agrupados: agrupados(), solicitudes: [], incidencia: 'R20260910_3', modeloTelefono: '13' }

/** Escrituras en orden, sin las del borrador. `conRegistro` anota `metodo` en mayúsculas, `ruta` = pathname y `cuerpo` = JSON recibido. */
const escrituras = (llamadas: LlamadaRegistrada[]) =>
  llamadas.filter((l) => !l.ruta.endsWith('/borrador'))

/** Arnés del hook para la fila de batería (modelo 13: bati13, idCom 101, stock 5). */
function ArnesFila() {
  const [estado, dispatch] = useReducer(reducir, DATOS, estadoInicial)
  const { guardarFila } = useGuardado({ estado, dispatch, onGuardado: () => {} })
  const bat = estado.filas.find((f) => f.prefijo === 'bat')
  return (
    <div>
      <button onClick={() => dispatch(sumarOElegir(estado, 'bat'))}>sumar</button>
      <button onClick={() => guardarFila('bat')}>guardar fila</button>
      <output data-testid="bat">{JSON.stringify({ confirmando: bat?.confirmandoGuardar, guardando: bat?.guardando, guardada: bat?.guardada })}</output>
    </div>
  )
}
const leer = () => JSON.parse(screen.getByTestId('bat').textContent ?? '{}') as { confirmando: boolean; guardando: boolean; guardada: { idRep: string; fecha: string } | null }

beforeEach(() => {
  // Solo se falsea Date (la fecha de "✓ Guardada" es la hora local): los temporizadores reales siguen sirviendo a MSW y a user-event.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 8, 16, 9, 15))
})
afterEach(() => vi.useRealTimers())

describe('useGuardado · guardar fila', () => {
  it('fechaGuardado usa la hora local del navegador con ceros a la izquierda', () => {
    expect(fechaGuardado(new Date(2026, 8, 6, 9, 5))).toBe('06/09 09:05')
    expect(fechaGuardado(new Date(2026, 11, 24, 18, 40))).toBe('24/12 18:40')
  })

  it('el primer clic pide confirmación sin llamar; el segundo hace el POST con el cuerpo exacto y marca la fila guardada', async () => {
    const { handlers, llamadas } = conRegistro()
    server.use(...handlers)
    renderConProviders(<ArnesFila />, { sesion: SESION_TEC })
    await userEvent.click(screen.getByRole('button', { name: 'sumar' }))
    await userEvent.click(screen.getByRole('button', { name: 'guardar fila' }))
    expect(leer().confirmando).toBe(true)
    expect(escrituras(llamadas)).toEqual([])
    await userEvent.click(screen.getByRole('button', { name: 'guardar fila' }))
    await waitFor(() => expect(leer().guardada).toEqual({ idRep: 'R20260916_9', fecha: '16/09 09:15' }))
    expect(escrituras(llamadas)).toEqual([
      {
        metodo: 'POST',
        ruta: '/api/reparaciones/A20260916_1/filas',
        cuerpo: {
          filas: [{ idCom: 101, cantidad: 1, reutilizado: false, observacion: null, prefijo: 'bat', esSolicitud: false, descripcionSolicitud: null, estadoSolicitud: null, enCamino: false }],
          imei: '355400000000111',
          idTec: 4,
          idRepAnterior: 'R20260910_3',
        },
      },
    ])
  })

  it('error 409: aviso "No se pudo guardar la fila: <mensaje del servidor>" y la fila vuelve a estar editable', async () => {
    server.use(...conRegistro().handlers)
    server.use(http.post('*/api/reparaciones/:idAsignacion/filas', () => HttpResponse.json({ message: 'La asignación ya fue eliminada o completada' }, { status: 409 })))
    renderConProviders(<ArnesFila />, { sesion: SESION_TEC })
    await userEvent.click(screen.getByRole('button', { name: 'sumar' }))
    await userEvent.click(screen.getByRole('button', { name: 'guardar fila' }))
    await userEvent.click(screen.getByRole('button', { name: 'guardar fila' }))
    expect(await screen.findByText('No se pudo guardar la fila: La asignación ya fue eliminada o completada')).toBeInTheDocument()
    expect(leer()).toEqual({ confirmando: false, guardando: false, guardada: null })
  })

  it('un corte de conexión no añade el literal de la fila (ya avisa el mecanismo global) pero rehabilita', async () => {
    server.use(...conRegistro().handlers)
    server.use(http.post('*/api/reparaciones/:idAsignacion/filas', () => new HttpResponse(null, { status: 503 })))
    renderConProviders(<ArnesFila />, { sesion: SESION_TEC })
    await userEvent.click(screen.getByRole('button', { name: 'sumar' }))
    await userEvent.click(screen.getByRole('button', { name: 'guardar fila' }))
    await userEvent.click(screen.getByRole('button', { name: 'guardar fila' }))
    expect(await screen.findByText('Sin conexión con el servidor: HTTP 503')).toBeInTheDocument()
    expect(screen.queryByText(/No se pudo guardar la fila/)).not.toBeInTheDocument()
    expect(leer()).toEqual({ confirmando: false, guardando: false, guardada: null })
  })

  it('409 "la operación ya se está procesando" (reintento con la misma clave en curso) rehabilita la fila', async () => {
    server.use(...conRegistro().handlers)
    server.use(http.post('*/api/reparaciones/:idAsignacion/filas', () => HttpResponse.json({ message: 'La operación ya se está procesando' }, { status: 409 })))
    renderConProviders(<ArnesFila />, { sesion: SESION_TEC })
    await userEvent.click(screen.getByRole('button', { name: 'sumar' }))
    await userEvent.click(screen.getByRole('button', { name: 'guardar fila' }))
    await userEvent.click(screen.getByRole('button', { name: 'guardar fila' }))
    expect(await screen.findByText('No se pudo guardar la fila: La operación ya se está procesando')).toBeInTheDocument()
    expect(leer()).toEqual({ confirmando: false, guardando: false, guardada: null })
  })
})

/** Estado inicial con la fila de batería forzada a `confirmandoGuardar: true` e `idCom: null`: la UI real nunca deja
 *  llegar aquí (el botón está deshabilitado para una fila sin SKU — `filaSinSku`), pero el hook no repite esa
 *  comprobación, así que fuerza el guardado saltándose la UI para comprobar que un throw de `cuerpoGuardarFila`
 *  (vía `filaDeCuerpo`) no deja la fila colgada en `guardando: true`. */
function estadoFilaSinSkuForzada(datos: DatosNuevo): EstadoFormulario {
  const estado = estadoInicial(datos)
  return { ...estado, filas: estado.filas.map((f) => (f.prefijo === 'bat' ? { ...f, idCom: null, confirmandoGuardar: true } : f)) }
}

function ArnesFilaSinSku() {
  const [estado, dispatch] = useReducer(reducir, DATOS, estadoFilaSinSkuForzada)
  const { guardarFila } = useGuardado({ estado, dispatch, onGuardado: () => {} })
  const bat = estado.filas.find((f) => f.prefijo === 'bat')
  return (
    <div>
      <button onClick={() => guardarFila('bat')}>guardar fila</button>
      <output data-testid="bat">{JSON.stringify({ confirmando: bat?.confirmandoGuardar, guardando: bat?.guardando, guardada: bat?.guardada })}</output>
    </div>
  )
}

describe('useGuardado · robustez', () => {
  it('una fila sin SKU forzada al guardado (cuerpoGuardarFila lanza) no queda colgada en guardando=true: termina en FALLO_GUARDAR_FILA con el aviso', async () => {
    server.use(...conRegistro().handlers)
    renderConProviders(<ArnesFilaSinSku />, { sesion: SESION_TEC })
    await userEvent.click(screen.getByRole('button', { name: 'guardar fila' }))
    expect(await screen.findByText('No se pudo guardar la fila: La fila bat no tiene SKU: no se puede enviar')).toBeInTheDocument()
    expect(leer()).toEqual({ confirmando: false, guardando: false, guardada: null })
  })
})

/** Arnés para la primera acción "otro", la fila de batería y la zona de guardar (modelo 13: componente otroi13, idCom 161;
 *  bati13, idCom 101). */
function ArnesAccion({ onGuardado, antesDeCerrar }: { onGuardado: () => void; antesDeCerrar?: () => Promise<void> }) {
  const [estado, dispatch] = useReducer(reducir, DATOS, estadoInicial)
  const { guardarAccion, guardarFila, pulsarGuardar } = useGuardado({ estado, dispatch, onGuardado, antesDeCerrar })
  const accion = estado.otros[0]
  const bat = estado.filas.find((f) => f.prefijo === 'bat')
  return (
    <div>
      <button onClick={() => dispatch(sumarOElegir(estado, 'bat'))}>sumar</button>
      <button onClick={() => guardarFila('bat')}>guardar fila</button>
      <button onClick={() => dispatch({ tipo: 'ANADIR_ACCION' })}>añadir</button>
      <button onClick={() => accion && dispatch({ tipo: 'ESCRIBIR_ACCION', id: accion.id, texto: '  Limpieza de conector  ' })}>escribir</button>
      <button onClick={() => accion && guardarAccion(accion.id)}>guardar acción</button>
      <button onClick={pulsarGuardar}>terminar</button>
      <output data-testid="bat">{JSON.stringify({ confirmando: bat?.confirmandoGuardar, guardando: bat?.guardando, guardada: bat?.guardada })}</output>
      <output data-testid="accion">{JSON.stringify(accion ? { confirmando: accion.confirmando, guardando: accion.guardando, guardada: accion.guardada } : null)}</output>
      <output data-testid="guardado">{JSON.stringify(estado.guardado)}</output>
    </div>
  )
}
const leerAccion = () => JSON.parse(screen.getByTestId('accion').textContent ?? 'null') as { confirmando: boolean; guardando: boolean; guardada: { idRep: string; fecha: string } | null }
const leerGuardado = () => JSON.parse(screen.getByTestId('guardado').textContent ?? '{}') as { clics: number; textoConfirmacion: boolean; enCurso: boolean }
const pulsar = (nombre: string) => userEvent.click(screen.getByRole('button', { name: nombre }))

const FILA_ACCION = { idCom: 161, cantidad: 0, reutilizado: false, observacion: 'Limpieza de conector', prefijo: 'otro', esSolicitud: false, descripcionSolicitud: null, estadoSolicitud: null, enCamino: false }

describe('useGuardado · guardar acción y terminar', () => {
  it('acción: el primer clic pide confirmación; el segundo hace el POST con la fila "otro" recortada y la marca guardada', async () => {
    const { handlers, llamadas } = conRegistro()
    server.use(...handlers)
    renderConProviders(<ArnesAccion onGuardado={() => {}} />, { sesion: SESION_TEC })
    await pulsar('añadir')
    await pulsar('escribir')
    await pulsar('guardar acción')
    expect(leerAccion().confirmando).toBe(true)
    expect(escrituras(llamadas)).toEqual([])
    await pulsar('guardar acción')
    await waitFor(() => expect(leerAccion().guardada).toEqual({ idRep: 'R20260916_9', fecha: '16/09 09:15' }))
    expect(escrituras(llamadas)).toEqual([
      { metodo: 'POST', ruta: '/api/reparaciones/A20260916_1/filas', cuerpo: { filas: [FILA_ACCION], imei: '355400000000111', idTec: 4, idRepAnterior: 'R20260910_3' } },
    ])
  })

  it('acción con error: aviso "No se pudo guardar la acción: <mensaje>" y el siguiente clic vuelve a pedir confirmación', async () => {
    server.use(...conRegistro().handlers)
    let intentos = 0
    server.use(http.post('*/api/reparaciones/:idAsignacion/filas', () => { intentos++; return HttpResponse.json({ message: 'Componente no válido' }, { status: 422 }) }))
    renderConProviders(<ArnesAccion onGuardado={() => {}} />, { sesion: SESION_TEC })
    await pulsar('añadir')
    await pulsar('escribir')
    await pulsar('guardar acción')
    await pulsar('guardar acción')
    expect(await screen.findByText('No se pudo guardar la acción: Componente no válido')).toBeInTheDocument()
    expect(intentos).toBe(1)
    expect(leerAccion().guardando).toBe(false)
    expect(leerAccion().guardada).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Aceptar' }))
    await pulsar('guardar acción')
    expect(intentos).toBe(1)
    await pulsar('guardar acción')
    await waitFor(() => expect(intentos).toBe(2))
  })

  it('terminar: primer clic confirma, segundo ejecuta; antesDeCerrar se espera tras completa y antes de onGuardado', async () => {
    const { handlers, llamadas } = conRegistro()
    server.use(...handlers)
    const orden: string[] = []
    renderConProviders(<ArnesAccion onGuardado={() => orden.push('guardado')} antesDeCerrar={async () => { orden.push(`antes:${escrituras(llamadas).length}`) }} />, { sesion: SESION_TEC })
    await pulsar('añadir')
    await pulsar('escribir')
    await pulsar('terminar')
    expect(leerGuardado()).toEqual({ clics: 1, textoConfirmacion: true, enCurso: false })
    expect(escrituras(llamadas)).toEqual([])
    await pulsar('terminar')
    await waitFor(() => expect(orden).toEqual(['antes:1', 'guardado']))
    expect(escrituras(llamadas)).toEqual([
      { metodo: 'POST', ruta: '/api/reparaciones/completa', cuerpo: { filas: [FILA_ACCION], imei: '355400000000111', idTec: 4, idRepAnterior: 'R20260910_3', idAsignacion: 'A20260916_1', categoria: null } },
    ])
  })

  it('un fallo de antesDeCerrar no impide cerrar', async () => {
    server.use(...conRegistro().handlers)
    const onGuardado = vi.fn()
    renderConProviders(<ArnesAccion onGuardado={onGuardado} antesDeCerrar={() => Promise.reject(new Error('sin borrador'))} />, { sesion: SESION_TEC })
    await pulsar('añadir')
    await pulsar('escribir')
    await pulsar('terminar')
    await pulsar('terminar')
    await waitFor(() => expect(onGuardado).toHaveBeenCalledTimes(1))
  })

  it('terminar con corte de conexión: no pone el literal, pero deja el guardado listo para reintentar', async () => {
    server.use(...conRegistro().handlers)
    server.use(http.post('*/api/reparaciones/completa', () => new HttpResponse(null, { status: 503 })))
    const onGuardado = vi.fn()
    renderConProviders(<ArnesAccion onGuardado={onGuardado} />, { sesion: SESION_TEC })
    await pulsar('añadir')
    await pulsar('escribir')
    await pulsar('terminar')
    await pulsar('terminar')
    expect(await screen.findByText('Sin conexión con el servidor: HTTP 503')).toBeInTheDocument()
    expect(screen.queryByText(/No se pudo guardar/)).not.toBeInTheDocument()
    expect(leerGuardado()).toEqual({ clics: 0, textoConfirmacion: true, enCurso: false })
    expect(onGuardado).not.toHaveBeenCalled()
  })
})

const FILA_BAT = { idCom: 101, cantidad: 1, reutilizado: false, observacion: null, prefijo: 'bat', esSolicitud: false, descripcionSolicitud: null, estadoSolicitud: null, enCamino: false }

/** Sostiene el POST de "completa" abierto hasta que el test llama a `soltar()`, y anota la llamada en `llamadas` al
 *  resolverse (igual que hace `conRegistro`, pero este handler la sustituye por delante: gana el registrado en último lugar). */
function completaEnVuelo(llamadas: LlamadaRegistrada[]) {
  let soltar: () => void = () => {}
  const puerta = new Promise<void>((resolve) => { soltar = resolve })
  server.use(http.post('*/api/reparaciones/completa', async ({ request }) => {
    const cuerpo = await request.json()
    await puerta
    llamadas.push({ metodo: request.method, ruta: new URL(request.url).pathname, cuerpo })
    return new HttpResponse(null, { status: 201 })
  }))
  return () => soltar()
}

describe('useGuardado · "Terminar asignación" en curso bloquea guardar fila y guardar acción por separado', () => {
  it('"✓ Guardar fila" no añade su propio POST /filas mientras "completa" está en vuelo: la fila ya viaja dentro', async () => {
    const { handlers, llamadas } = conRegistro()
    server.use(...handlers)
    const soltar = completaEnVuelo(llamadas)
    renderConProviders(<ArnesAccion onGuardado={() => {}} />, { sesion: SESION_TEC })
    await pulsar('sumar')
    await pulsar('terminar')
    await pulsar('terminar')
    // "completa" está en vuelo (guardado.enCurso = true): dos clics sobre "✓ Guardar fila" de esa misma fila no deben
    // añadir un POST /filas aparte (duplicaría el descuento de stock en el servidor).
    await pulsar('guardar fila')
    await pulsar('guardar fila')
    soltar()
    await waitFor(() => expect(escrituras(llamadas).some((l) => l.ruta.endsWith('/completa'))).toBe(true))
    expect(escrituras(llamadas)).toEqual([
      { metodo: 'POST', ruta: '/api/reparaciones/completa', cuerpo: { filas: [FILA_BAT], imei: '355400000000111', idTec: 4, idRepAnterior: 'R20260910_3', idAsignacion: 'A20260916_1', categoria: null } },
    ])
  })

  it('"✓ Guardar" de una acción no añade su propio POST /filas mientras "completa" está en vuelo', async () => {
    const { handlers, llamadas } = conRegistro()
    server.use(...handlers)
    const soltar = completaEnVuelo(llamadas)
    renderConProviders(<ArnesAccion onGuardado={() => {}} />, { sesion: SESION_TEC })
    await pulsar('añadir')
    await pulsar('escribir')
    await pulsar('terminar')
    await pulsar('terminar')
    await pulsar('guardar acción')
    await pulsar('guardar acción')
    soltar()
    await waitFor(() => expect(escrituras(llamadas).some((l) => l.ruta.endsWith('/completa'))).toBe(true))
    expect(escrituras(llamadas)).toEqual([
      { metodo: 'POST', ruta: '/api/reparaciones/completa', cuerpo: { filas: [FILA_ACCION], imei: '355400000000111', idTec: 4, idRepAnterior: 'R20260910_3', idAsignacion: 'A20260916_1', categoria: null } },
    ])
  })
})

/** Sostiene el POST de "filas" (guardar fila o guardar acción, mismo endpoint) en vuelo hasta que el test llama a
 *  `soltar()`, mirror de `completaEnVuelo` en el sentido contrario. */
function filaEnVuelo(llamadas: LlamadaRegistrada[]) {
  let soltar: () => void = () => {}
  const puerta = new Promise<void>((resolve) => { soltar = resolve })
  server.use(http.post('*/api/reparaciones/:idAsignacion/filas', async ({ request }) => {
    const cuerpo = await request.json()
    await puerta
    llamadas.push({ metodo: request.method, ruta: new URL(request.url).pathname, cuerpo })
    return HttpResponse.json({ value: 'R20260916_9' }, { status: 201 })
  }))
  return () => soltar()
}

describe('useGuardado · guardar fila o guardar acción en curso bloquea "Terminar asignación"', () => {
  it('"Terminar asignación" no lanza su propio "completa" mientras una fila se está guardando por separado: viajaría duplicada', async () => {
    const { handlers, llamadas } = conRegistro()
    server.use(...handlers)
    const soltar = filaEnVuelo(llamadas)
    renderConProviders(<ArnesAccion onGuardado={() => {}} />, { sesion: SESION_TEC })
    await pulsar('sumar')
    await pulsar('añadir')
    await pulsar('escribir')
    await pulsar('guardar fila')
    await pulsar('guardar fila')
    // La fila está guardando (POST /filas en vuelo): dos clics sobre "terminar" no deben lanzar "completa" (duplicaría
    // el descuento de stock en el servidor).
    await pulsar('terminar')
    await pulsar('terminar')
    soltar()
    await waitFor(() => expect(escrituras(llamadas).some((l) => l.ruta.endsWith('/filas'))).toBe(true))
    expect(escrituras(llamadas)).toEqual([
      { metodo: 'POST', ruta: '/api/reparaciones/A20260916_1/filas', cuerpo: { filas: [FILA_BAT], imei: '355400000000111', idTec: 4, idRepAnterior: 'R20260910_3' } },
    ])
    // Con la fila ya guardada, dos clics más sobre "terminar" completan sin volver a incluirla.
    await pulsar('terminar')
    await pulsar('terminar')
    await waitFor(() => expect(escrituras(llamadas).some((l) => l.ruta.endsWith('/completa'))).toBe(true))
    expect(escrituras(llamadas)).toEqual([
      { metodo: 'POST', ruta: '/api/reparaciones/A20260916_1/filas', cuerpo: { filas: [FILA_BAT], imei: '355400000000111', idTec: 4, idRepAnterior: 'R20260910_3' } },
      { metodo: 'POST', ruta: '/api/reparaciones/completa', cuerpo: { filas: [FILA_ACCION], imei: '355400000000111', idTec: 4, idRepAnterior: 'R20260910_3', idAsignacion: 'A20260916_1', categoria: null } },
    ])
  })

  it('"Terminar asignación" no lanza su propio "completa" mientras una acción se está guardando por separado', async () => {
    const { handlers, llamadas } = conRegistro()
    server.use(...handlers)
    const soltar = filaEnVuelo(llamadas)
    renderConProviders(<ArnesAccion onGuardado={() => {}} />, { sesion: SESION_TEC })
    await pulsar('sumar')
    await pulsar('añadir')
    await pulsar('escribir')
    await pulsar('guardar acción')
    await pulsar('guardar acción')
    await pulsar('terminar')
    await pulsar('terminar')
    soltar()
    await waitFor(() => expect(escrituras(llamadas).some((l) => l.ruta.endsWith('/filas'))).toBe(true))
    expect(escrituras(llamadas)).toEqual([
      { metodo: 'POST', ruta: '/api/reparaciones/A20260916_1/filas', cuerpo: { filas: [FILA_ACCION], imei: '355400000000111', idTec: 4, idRepAnterior: 'R20260910_3' } },
    ])
    await pulsar('terminar')
    await pulsar('terminar')
    await waitFor(() => expect(escrituras(llamadas).some((l) => l.ruta.endsWith('/completa'))).toBe(true))
    expect(escrituras(llamadas)).toEqual([
      { metodo: 'POST', ruta: '/api/reparaciones/A20260916_1/filas', cuerpo: { filas: [FILA_ACCION], imei: '355400000000111', idTec: 4, idRepAnterior: 'R20260910_3' } },
      { metodo: 'POST', ruta: '/api/reparaciones/completa', cuerpo: { filas: [FILA_BAT], imei: '355400000000111', idTec: 4, idRepAnterior: 'R20260910_3', idAsignacion: 'A20260916_1', categoria: null } },
    ])
  })
})

const DATOS_EDITAR: DatosEditar = { modo: 'editar', idRep: 'R20260916_5', detalle: detalleEdicion(), agrupados: agrupados(), yaReparados: [], accionesYaReparadas: [] }

/** Arnés mínimo: el reductor real, el hook y botones que despachan lo que en la vista hacen las filas. */
function ArnesEdicion({ datos, onGuardado }: { datos: DatosEditar; onGuardado: () => void }) {
  const [estado, dispatch] = useReducer(reducir, datos, estadoInicial)
  const { pulsarGuardar } = useGuardado({ estado, dispatch, onGuardado })
  const ultima = estado.otros[estado.otros.length - 1]
  return (
    <>
      <button onClick={() => dispatch(sumarOElegir(estado, 'bat'))}>sumar bat</button>
      <button onClick={() => dispatch(sumarOElegir(estado, 'cam'))}>sumar cam</button>
      <button onClick={() => dispatch(sumarOElegir(estado, 'mc'))}>sumar mc</button>
      <button onClick={() => dispatch({ tipo: 'ELEGIR', prefijo: 'cha', eleccion: 'nueva' })}>nueva cha</button>
      <button onClick={() => dispatch({ tipo: 'ANADIR_ACCION' })}>añadir acción</button>
      <button onClick={() => ultima && dispatch({ tipo: 'ESCRIBIR_ACCION', id: ultima.id, texto: 'Limpieza interna' })}>escribir acción</button>
      {zonaGuardarVisible(estado) && <button data-testid="guardar" onClick={pulsarGuardar}>{textoBotonGuardar(estado)}</button>}
    </>
  )
}
function montarEdicion(datos: DatosEditar = DATOS_EDITAR) {
  const registro = conRegistro()
  server.use(...registro.handlers)
  const onGuardado = vi.fn()
  renderConProviders(<ArnesEdicion datos={datos} onGuardado={onGuardado} />, { sesion: SESION_SUPER })
  return { ...registro, onGuardado }
}
// `pulsar(nombre)` ya existe en este fichero desde la Task 15 (clic en el botón con ese nombre): se reutiliza, no se redeclara.

describe('useGuardado — "Guardar cambios" (modo edición)', () => {
  it('"Guardar cambios" → "✓  Confirmar terminar" → PUT y, con filas y acciones nuevas, dos POST completa en ese orden con el idTec original', async () => {
    const { llamadas, onGuardado } = montarEdicion()
    await pulsar('sumar bat')
    await pulsar('sumar cam')
    await pulsar('añadir acción')
    await pulsar('escribir acción')
    expect(screen.getByTestId('guardar').textContent).toBe('Guardar cambios')
    await userEvent.click(screen.getByTestId('guardar'))
    expect(screen.getByTestId('guardar').textContent).toBe('✓  Confirmar terminar')
    expect(llamadas).toHaveLength(0)
    await userEvent.click(screen.getByTestId('guardar'))
    await waitFor(() => expect(onGuardado).toHaveBeenCalledTimes(1))
    // `conRegistro` anota `metodo` en mayúsculas y `ruta` = pathname.
    expect(llamadas.map((l) => `${l.metodo} ${l.ruta}`)).toEqual([
      'PUT /api/reparaciones/R20260916_5',
      'POST /api/reparaciones/completa',
      'POST /api/reparaciones/completa',
    ])
    expect(llamadas[0].cuerpo).toEqual({ idComNuevo: 101, esReutilizadoNuevo: false, observacionNueva: null, nNuevas: 2, updatedAt: '2026-09-16T07:02:00' })
    // Sesión: supertécnico con idTec 3. El trabajo nuevo va a nombre del técnico ORIGINAL (4), sin asignación ni incidencia.
    expect(llamadas[1].cuerpo).toMatchObject({ imei: '355400000000111', idTec: 4, idAsignacion: null, idRepAnterior: null, categoria: null, filas: [{ idCom: 121, cantidad: 1, reutilizado: false, prefijo: 'cam', esSolicitud: false }] })
    expect(llamadas[2].cuerpo).toMatchObject({ imei: '355400000000111', idTec: 4, idAsignacion: null, idRepAnterior: null, categoria: null, filas: [{ idCom: 161, cantidad: 0, prefijo: 'otro', observacion: 'Limpieza interna' }] })
  })

  it('edición de una G…: completa lleva categoria "G"', async () => {
    const { llamadas, onGuardado } = montarEdicion({ ...DATOS_EDITAR, idRep: 'G20260916_3', detalle: detalleEdicion({ idCom: 141 }) })
    await pulsar('sumar mc')
    await userEvent.click(screen.getByTestId('guardar'))
    await userEvent.click(screen.getByTestId('guardar'))
    await waitFor(() => expect(onGuardado).toHaveBeenCalledTimes(1))
    expect(llamadas).toHaveLength(1)
    expect(llamadas[0].cuerpo).toMatchObject({ categoria: 'G', idTec: 4, idAsignacion: null, filas: [{ idCom: 151, prefijo: 'mc' }] })
  })

  it('409: aviso literal de dos líneas, no se cierra, y hacen falta otros dos clics con el texto aún en "✓  Confirmar terminar"', async () => {
    const { llamadas, onGuardado } = montarEdicion()
    server.use(http.put('*/api/reparaciones/R20260916_5', () => HttpResponse.json({ message: 'El registro fue modificado por otro usuario' }, { status: 409 })))
    await pulsar('sumar bat')
    await userEvent.click(screen.getByTestId('guardar'))
    await userEvent.click(screen.getByTestId('guardar'))
    const aviso = await screen.findByRole('dialog', { name: 'Error' })
    expect(within(aviso).getByText(/otro usuario modificó/).textContent).toBe('No se pudo guardar: otro usuario modificó esta reparación.\nCierra y vuelve a abrir el formulario para ver los cambios actuales.')
    expect(onGuardado).not.toHaveBeenCalled()
    expect(llamadas).toHaveLength(0)
    await userEvent.click(within(aviso).getByRole('button', { name: 'Aceptar' }))
    expect(screen.getByTestId('guardar').textContent).toBe('✓  Confirmar terminar')
    server.use(http.put('*/api/reparaciones/R20260916_5', () => new HttpResponse(null, { status: 204 })))
    await userEvent.click(screen.getByTestId('guardar'))
    expect(onGuardado).not.toHaveBeenCalled()
    await userEvent.click(screen.getByTestId('guardar'))
    await waitFor(() => expect(onGuardado).toHaveBeenCalledTimes(1))
  })

  it('otro error: "No se pudo guardar: <mensaje>"; lo ya hecho no se deshace y los pasos siguientes no se ejecutan', async () => {
    const { llamadas, onGuardado } = montarEdicion()
    server.use(http.post('*/api/reparaciones/completa', () => HttpResponse.json({ message: 'Stock insuficiente para cami13' }, { status: 422 })))
    await pulsar('sumar bat')
    await pulsar('sumar cam')
    await pulsar('añadir acción')
    await pulsar('escribir acción')
    await userEvent.click(screen.getByTestId('guardar'))
    await userEvent.click(screen.getByTestId('guardar'))
    const aviso = await screen.findByRole('dialog', { name: 'Error' })
    expect(within(aviso).getByText(/No se pudo guardar/).textContent).toBe('No se pudo guardar: Stock insuficiente para cami13')
    // El PUT (paso 1) llegó al registro; el completa que falló lo atendió el handler de arriba y el de acciones no salió.
    expect(llamadas.map((l) => `${l.metodo} ${l.ruta}`)).toEqual(['PUT /api/reparaciones/R20260916_5'])
    expect(onGuardado).not.toHaveBeenCalled()
  })
})

// ── Claves de idempotencia: reintentos seguros ──────────────────────────────────────────────────────────────────────

/** Arnés con dos filas independientes (bati13 idCom 101, cami13 idCom 121): sirve para comprobar que cada una guarda con
 *  su propia clave, sin que se mezclen entre sí. */
function ArnesFilas() {
  const [estado, dispatch] = useReducer(reducir, DATOS, estadoInicial)
  const { guardarFila } = useGuardado({ estado, dispatch, onGuardado: () => {} })
  const bat = estado.filas.find((f) => f.prefijo === 'bat')
  const cam = estado.filas.find((f) => f.prefijo === 'cam')
  return (
    <div>
      <button onClick={() => dispatch(sumarOElegir(estado, 'bat'))}>sumar bat</button>
      <button onClick={() => dispatch(sumarOElegir(estado, 'cam'))}>sumar cam</button>
      <button onClick={() => guardarFila('bat')}>guardar bat</button>
      <button onClick={() => guardarFila('cam')}>guardar cam</button>
      <output data-testid="bat">{JSON.stringify({ guardando: bat?.guardando, guardada: bat?.guardada })}</output>
      <output data-testid="cam">{JSON.stringify({ guardando: cam?.guardando, guardada: cam?.guardada })}</output>
    </div>
  )
}

describe('useGuardado · claves de idempotencia · guardar fila', () => {
  it('el reintento con el mismo cuerpo reutiliza la clave; si el cuerpo cambia tras un rechazo, clave nueva; otra fila usa otra clave', async () => {
    const cabeceras: (string | null)[] = []
    server.use(...conRegistro().handlers)
    let intentos = 0
    server.use(
      http.post('*/api/reparaciones/:idAsignacion/filas', async ({ request }) => {
        cabeceras.push(request.headers.get('Idempotency-Key'))
        intentos++
        if (intentos === 1) return HttpResponse.json({ message: 'boom' }, { status: 500 })
        if (intentos === 2) return HttpResponse.json({ message: 'boom' }, { status: 422 })
        return HttpResponse.json({ value: 'R20260916_9' }, { status: 201 })
      }),
    )
    renderConProviders(<ArnesFilas />, { sesion: SESION_TEC })
    // Primer intento: falla (500 → ConexionError). El literal propio de la fila no se añade (lo gestiona el
    // mecanismo global), pero SÍ abre su diálogo de "Sin conexión": hay que cerrarlo para poder seguir interactuando.
    await pulsar('sumar bat')
    await pulsar('guardar bat')
    await pulsar('guardar bat')
    await waitFor(() => expect(cabeceras).toHaveLength(1))
    await userEvent.click(await screen.findByRole('button', { name: 'Aceptar' }))
    // Reintento sin cambios: misma clave.
    await pulsar('guardar bat')
    await pulsar('guardar bat')
    await waitFor(() => expect(cabeceras).toHaveLength(2))
    expect(cabeceras[1]).toBe(cabeceras[0])
    await userEvent.click(await screen.findByRole('button', { name: 'Aceptar' }))
    // El 422 dice que no se guardó. El cuerpo cambia (otra unidad) antes de reintentar: clave nueva.
    await pulsar('sumar bat')
    await pulsar('guardar bat')
    await pulsar('guardar bat')
    await waitFor(() => expect(cabeceras).toHaveLength(3))
    expect(cabeceras[2]).not.toBe(cabeceras[1])
    // Guardado correcto (tercer intento del servidor). Otra fila (cam) usa otra clave.
    await waitFor(() => expect(JSON.parse(screen.getByTestId('bat').textContent ?? '{}').guardada).not.toBeNull())
    await pulsar('sumar cam')
    await pulsar('guardar cam')
    await pulsar('guardar cam')
    await waitFor(() => expect(cabeceras).toHaveLength(4))
    expect(cabeceras[3]).not.toBe(cabeceras[2])
  })
})

/** Servidor con idempotencia y la red caída en los primeros `perdidas` POST /filas: escribe (una vez por clave) pero la
 *  respuesta no llega. Con `rechazo`, en vez de perderse, el primero da ese 409 y no escribe nada. */
function filasConRespuestaPerdida({ perdidas = 1, rechazo }: { perdidas?: number; rechazo?: string } = {}) {
  const { handlers, llamadas } = conRegistro()
  server.use(...handlers)
  const envios: { clave: string | null; cuerpo: unknown }[] = []
  const escritas = new Map<string | null, unknown>()
  server.use(
    http.post('*/api/reparaciones/:idAsignacion/filas', async ({ request }) => {
      const clave = request.headers.get('Idempotency-Key')
      const cuerpo = await request.json()
      envios.push({ clave, cuerpo })
      if (rechazo !== undefined && envios.length === 1) return HttpResponse.json({ message: rechazo }, { status: 409 })
      if (!escritas.has(clave)) escritas.set(clave, cuerpo)
      return envios.length <= perdidas ? HttpResponse.error() : HttpResponse.json({ value: 'R20260916_9' }, { status: 201 })
    }),
  )
  const completas = () => llamadas.filter((l) => l.ruta.endsWith('/completa')).map((l) => (l.cuerpo as { filas: unknown[] }).filas)
  return { envios, escritas, completas }
}
const aceptar = async () => userEvent.click(await screen.findByRole('button', { name: 'Aceptar' }))

describe('useGuardado · guardado dudoso y después "Terminar asignación"', () => {
  it('respuesta perdida: repite la fila con la misma clave y el mismo cuerpo y termina sin volver a mandarla', async () => {
    const { envios, escritas, completas } = filasConRespuestaPerdida()
    const onGuardado = vi.fn()
    renderConProviders(<ArnesAccion onGuardado={onGuardado} />, { sesion: SESION_TEC })
    await pulsar('sumar')
    await pulsar('guardar fila')
    await pulsar('guardar fila')
    await aceptar()
    await pulsar('terminar')
    await pulsar('terminar')
    await waitFor(() => expect(onGuardado).toHaveBeenCalledTimes(1))
    expect(envios).toHaveLength(2)
    expect(envios[1]).toEqual(envios[0])
    expect(escritas.size).toBe(1)
    expect(leer().guardada?.idRep).toBe('R20260916_9')
    expect(completas()).toEqual([[]])
  })

  it('una acción con la respuesta perdida, igual', async () => {
    const { envios, escritas, completas } = filasConRespuestaPerdida()
    const onGuardado = vi.fn()
    renderConProviders(<ArnesAccion onGuardado={onGuardado} />, { sesion: SESION_TEC })
    await pulsar('añadir')
    await pulsar('escribir')
    await pulsar('guardar acción')
    await pulsar('guardar acción')
    await aceptar()
    await pulsar('terminar')
    await pulsar('terminar')
    await waitFor(() => expect(onGuardado).toHaveBeenCalledTimes(1))
    expect(envios[1]).toEqual(envios[0])
    expect(escritas.size).toBe(1)
    expect(completas()).toEqual([[]])
  })

  it('si el reenvío también falla, no termina y lo dice; al volver a terminar, sigue con la misma clave', async () => {
    const { envios, escritas, completas } = filasConRespuestaPerdida({ perdidas: 2 })
    const onGuardado = vi.fn()
    renderConProviders(<ArnesAccion onGuardado={onGuardado} />, { sesion: SESION_TEC })
    await pulsar('sumar')
    await pulsar('guardar fila')
    await pulsar('guardar fila')
    await aceptar()
    await pulsar('terminar')
    await pulsar('terminar')
    expect(await screen.findByText(/no se sabe si se guardó «Batería»/)).toBeInTheDocument()
    expect(completas()).toEqual([])
    expect(onGuardado).not.toHaveBeenCalled()
    expect(leerGuardado()).toEqual({ clics: 0, textoConfirmacion: true, enCurso: false })
    await aceptar()
    await pulsar('terminar')
    await pulsar('terminar')
    await waitFor(() => expect(onGuardado).toHaveBeenCalledTimes(1))
    expect(envios.map((e) => e.clave)).toEqual([envios[0].clave, envios[0].clave, envios[0].clave])
    expect(escritas.size).toBe(1)
    expect(completas()).toEqual([[]])
  })

  it('un 409 no deja duda: terminar no reenvía la fila y la manda dentro de "completa", como siempre', async () => {
    const { envios, completas } = filasConRespuestaPerdida({ rechazo: 'Stock insuficiente' })
    const onGuardado = vi.fn()
    renderConProviders(<ArnesAccion onGuardado={onGuardado} />, { sesion: SESION_TEC })
    await pulsar('sumar')
    await pulsar('guardar fila')
    await pulsar('guardar fila')
    await aceptar()
    await pulsar('terminar')
    await pulsar('terminar')
    await waitFor(() => expect(onGuardado).toHaveBeenCalledTimes(1))
    expect(envios).toHaveLength(1)
    expect(completas()).toEqual([[FILA_BAT]])
  })

  it('fila cambiada tras el fallo: repite la original, avisa y no termina hasta que se vuelve a pulsar', async () => {
    const { envios, escritas, completas } = filasConRespuestaPerdida()
    const onGuardado = vi.fn()
    renderConProviders(<ArnesAccion onGuardado={onGuardado} />, { sesion: SESION_TEC })
    await pulsar('sumar')
    await pulsar('guardar fila')
    await pulsar('guardar fila')
    await aceptar()
    await pulsar('sumar')
    await pulsar('terminar')
    await pulsar('terminar')
    expect(await screen.findByText(/Ya consta guardado con los datos del primer intento: «Batería»/)).toBeInTheDocument()
    expect(envios[1]).toEqual(envios[0])
    expect(escritas.size).toBe(1)
    expect(leer().guardada?.idRep).toBe('R20260916_9')
    expect(completas()).toEqual([])
    expect(onGuardado).not.toHaveBeenCalled()
    await aceptar()
    await pulsar('terminar')
    await pulsar('terminar')
    await waitFor(() => expect(onGuardado).toHaveBeenCalledTimes(1))
    expect(completas()).toEqual([[]])
  })

  it('fila cambiada tras el fallo y otra vez "✓ Guardar fila": tampoco la escribe dos veces', async () => {
    const { envios, escritas } = filasConRespuestaPerdida()
    renderConProviders(<ArnesAccion onGuardado={() => {}} />, { sesion: SESION_TEC })
    await pulsar('sumar')
    await pulsar('guardar fila')
    await pulsar('guardar fila')
    await aceptar()
    await pulsar('sumar')
    await pulsar('guardar fila')
    await pulsar('guardar fila')
    expect(await screen.findByText(/Ya consta guardado con los datos del primer intento: «Batería»/)).toBeInTheDocument()
    expect(envios[1]).toEqual(envios[0])
    expect(escritas.size).toBe(1)
  })
})

/** Arnés de "Terminar asignación" con dos filas que ya tienen su agotado local confirmado (sin registrar: "Confirmar
 *  agotado" solo procede en `sinStock` o `límite`, así que primero hay que sumar hasta el stock: 1 para lcdi13, 2 para
 *  chai13negro) y una tercera fila activa normal (cam): sin ella `planTerminar` no envía "completa" (solo agotados =
 *  asignación queda abierta). */
function ArnesTerminarDosAgotados({ onGuardado }: { onGuardado: () => void }) {
  const [estado, dispatch] = useReducer(reducir, DATOS, estadoInicial)
  const { pulsarGuardar } = useGuardado({ estado, dispatch, onGuardado })
  const agotarLcd = () => {
    dispatch({ tipo: 'ELEGIR', prefijo: 'lcd', eleccion: 'nueva' })
    dispatch({ tipo: 'CONFIRMAR_AGOTADO', prefijo: 'lcd', descripcion: 'Sin stock' })
  }
  const agotarCha = () => {
    dispatch({ tipo: 'CAMBIAR_SKU', prefijo: 'cha', idCom: 131 })
    dispatch({ tipo: 'ELEGIR', prefijo: 'cha', eleccion: 'nueva' })
    dispatch({ tipo: 'SUMAR', prefijo: 'cha' })
    dispatch({ tipo: 'CONFIRMAR_AGOTADO', prefijo: 'cha', descripcion: 'Sin stock' })
  }
  return (
    <div>
      <button onClick={() => dispatch(sumarOElegir(estado, 'cam'))}>sumar cam</button>
      <button onClick={agotarLcd}>agotar lcd</button>
      <button onClick={agotarCha}>agotar cha</button>
      <button onClick={pulsarGuardar}>terminar</button>
    </div>
  )
}

describe('useGuardado · claves de idempotencia · terminar', () => {
  it('con dos agotados, si "completa" falla y se reintenta, los agotados no se reenvían y las dos peticiones "completa" comparten clave', async () => {
    const cabecerasCompleta: (string | null)[] = []
    const llamadasAgotar: string[] = []
    server.use(...conRegistro().handlers)
    server.use(
      http.post('*/api/reparaciones/:idAsignacion/agotar-componente', ({ request }) => {
        llamadasAgotar.push(new URL(request.url).pathname)
        return new HttpResponse(null, { status: 201 })
      }),
    )
    let fallaCompleta = true
    server.use(
      http.post('*/api/reparaciones/completa', ({ request }) => {
        cabecerasCompleta.push(request.headers.get('Idempotency-Key'))
        if (fallaCompleta) {
          fallaCompleta = false
          return HttpResponse.json({ message: 'boom' }, { status: 500 })
        }
        return new HttpResponse(null, { status: 201 })
      }),
    )
    const onGuardado = vi.fn()
    renderConProviders(<ArnesTerminarDosAgotados onGuardado={onGuardado} />, { sesion: SESION_TEC })
    await pulsar('sumar cam')
    await pulsar('agotar lcd')
    await pulsar('agotar cha')
    await pulsar('terminar')
    await pulsar('terminar')
    await waitFor(() => expect(cabecerasCompleta).toHaveLength(1))
    expect(llamadasAgotar).toHaveLength(2)
    await userEvent.click(await screen.findByRole('button', { name: 'Aceptar' }))
    // Reintento: FALLO_GUARDADO deja clics en 0, hacen falta otros dos clics.
    await pulsar('terminar')
    await pulsar('terminar')
    await waitFor(() => expect(onGuardado).toHaveBeenCalledTimes(1))
    expect(llamadasAgotar).toHaveLength(2) // los agotados, ya registrados localmente, no se reenvían
    expect(cabecerasCompleta).toHaveLength(2)
    expect(cabecerasCompleta[1]).toBe(cabecerasCompleta[0])
  })
})

describe('useGuardado · claves de idempotencia · guardar cambios (edición)', () => {
  it('con filas y acciones nuevas, si el paso de las acciones falla y se reintenta, el paso de las filas se reenvía con su misma clave y el de las acciones con la suya', async () => {
    const cabeceras: (string | null)[] = []
    // `montarEdicion` registra sus propios handlers por defecto con `server.use`: el de "completa" que captura las
    // cabeceras se registra DESPUÉS (gana el último `server.use`), no antes.
    const { onGuardado } = montarEdicion()
    let intentos = 0
    server.use(
      http.post('*/api/reparaciones/completa', ({ request }) => {
        cabeceras.push(request.headers.get('Idempotency-Key'))
        intentos++
        if (intentos === 2) return HttpResponse.json({ message: 'boom' }, { status: 500 })
        return new HttpResponse(null, { status: 201 })
      }),
    )
    await pulsar('sumar cam')
    await pulsar('añadir acción')
    await pulsar('escribir acción')
    await userEvent.click(screen.getByTestId('guardar'))
    await userEvent.click(screen.getByTestId('guardar'))
    await waitFor(() => expect(cabeceras).toHaveLength(2))
    await userEvent.click(await screen.findByRole('button', { name: 'Aceptar' }))
    // El paso de las acciones (2.º) falló: FALLO_GUARDADO deja clics en 0.
    await userEvent.click(screen.getByTestId('guardar'))
    await userEvent.click(screen.getByTestId('guardar'))
    await waitFor(() => expect(onGuardado).toHaveBeenCalledTimes(1))
    expect(cabeceras).toHaveLength(4)
    expect(cabeceras[2]).toBe(cabeceras[0]) // paso "filas nuevas" reenviado con la misma clave
    expect(cabeceras[3]).toBe(cabeceras[1]) // paso "acciones nuevas" reintentado con su propia clave
    expect(cabeceras[0]).not.toBe(cabeceras[1])
  })

  it('con una fila editada, el PUT reintentado tras un fallo lleva la misma clave', async () => {
    const cabeceras: (string | null)[] = []
    server.use(...conRegistro().handlers)
    let falla = true
    server.use(
      http.put('*/api/reparaciones/:idRep', ({ request }) => {
        cabeceras.push(request.headers.get('Idempotency-Key'))
        if (falla) {
          falla = false
          return HttpResponse.json({ message: 'boom' }, { status: 500 })
        }
        return new HttpResponse(null, { status: 200 })
      }),
    )
    const onGuardado = vi.fn()
    renderConProviders(<ArnesEdicion datos={DATOS_EDITAR} onGuardado={onGuardado} />, { sesion: SESION_SUPER })
    await pulsar('sumar bat')
    await userEvent.click(screen.getByTestId('guardar'))
    await userEvent.click(screen.getByTestId('guardar'))
    await waitFor(() => expect(cabeceras).toHaveLength(1))
    await userEvent.click(await screen.findByRole('button', { name: 'Aceptar' }))
    await userEvent.click(screen.getByTestId('guardar'))
    await userEvent.click(screen.getByTestId('guardar'))
    await waitFor(() => expect(onGuardado).toHaveBeenCalledTimes(1))
    expect(cabeceras).toHaveLength(2)
    expect(cabeceras[1]).toBe(cabeceras[0])
  })
})

/** Chasis elegido como Nueva sin color y batería Nueva (modelo 13). */
function ArnesSinColor() {
  const [estado, dispatch] = useReducer(reducir, DATOS, (d) =>
    ([
      { tipo: 'ELEGIR', prefijo: 'cha', eleccion: 'nueva' },
      { tipo: 'ELEGIR', prefijo: 'bat', eleccion: 'nueva' },
    ] satisfies AccionFormulario[]).reduce(reducir, estadoInicial(d)),
  )
  const { pulsarGuardar } = useGuardado({ estado, dispatch, onGuardado: () => {} })
  return <button data-testid="guardar" onClick={pulsarGuardar}>{textoBotonGuardar(estado)}</button>
}

describe('useGuardado · fila elegida sin SKU (0.9.19)', () => {
  it('no pasa a confirmar: avisa «Falta elegir el SKU de: Chasis.» y no escribe nada', async () => {
    const { handlers, llamadas } = conRegistro()
    server.use(...handlers)
    renderConProviders(<ArnesSinColor />, { sesion: SESION_TEC })
    await userEvent.click(screen.getByTestId('guardar'))
    const aviso = await screen.findByRole('dialog', { name: 'Error' })
    expect(within(aviso).getByText('Falta elegir el SKU de: Chasis.')).toBeInTheDocument()
    await userEvent.click(within(aviso).getByRole('button', { name: 'Aceptar' }))
    expect(screen.getByTestId('guardar')).toHaveTextContent('Terminar asignación')
    expect(escrituras(llamadas)).toEqual([])
  })

  it('en edicion: una fila nueva de chasis con Nueva y sin color avisa «Falta elegir el SKU de: Chasis.» y no escribe nada', async () => {
    const { llamadas } = montarEdicion()
    await pulsar('nueva cha')
    await userEvent.click(screen.getByTestId('guardar'))
    const aviso = await screen.findByRole('dialog', { name: 'Error' })
    expect(within(aviso).getByText('Falta elegir el SKU de: Chasis.')).toBeInTheDocument()
    expect(escrituras(llamadas)).toEqual([])
  })
})

/** Batería Nueva sobre un SKU sin stock y sin pedir (modelo 13 con bati13 a 0). */
function ArnesNuevaSinStock() {
  const [estado, dispatch] = useReducer(reducir, DATOS, (d) => {
    const catalogo = agrupados()
    catalogo.bat = [componente({ idCom: 101, tipo: 'bati13', stock: 0 })]
    return reducir(estadoInicial({ ...d, agrupados: catalogo }), { tipo: 'ELEGIR', prefijo: 'bat', eleccion: 'nueva' })
  })
  const { pulsarGuardar } = useGuardado({ estado, dispatch, onGuardado: () => {} })
  return <button data-testid="guardar" onClick={pulsarGuardar}>{textoBotonGuardar(estado)}</button>
}

describe('useGuardado · Nueva sin stock y sin pedir (0.9.19)', () => {
  it('no pasa a confirmar: avisa «Sin stock: Batería. …» y no escribe nada', async () => {
    const { handlers, llamadas } = conRegistro()
    server.use(...handlers)
    renderConProviders(<ArnesNuevaSinStock />, { sesion: SESION_TEC })
    await userEvent.click(screen.getByTestId('guardar'))
    const aviso = await screen.findByRole('dialog', { name: 'Error' })
    expect(within(aviso).getByText('Sin stock: Batería. Pídela con «Solicitar pieza» o quítala con la ×.')).toBeInTheDocument()
    await userEvent.click(within(aviso).getByRole('button', { name: 'Aceptar' }))
    expect(screen.getByTestId('guardar')).toHaveTextContent('Terminar asignación')
    expect(screen.getByTestId('guardar')).not.toHaveTextContent('Confirmar terminar')
    expect(escrituras(llamadas)).toEqual([])
  })
})

/** Arnés de glass: como ArnesAccion, con la línea «Pantalla rota» (1.17.3), sin marca guardada en la AG y la fila de glass `g` (gi13). */
function ArnesGlass({ onGuardado }: { onGuardado: () => void }) {
  const [estado, dispatch] = useReducer(reducir, { ...DATOS, modo: 'glass', idAsignacion: 'AG20260916_2', pantallaRota: null } as DatosNuevo, estadoInicial)
  const { guardarFila, pulsarGuardar } = useGuardado({ estado, dispatch, onGuardado })
  return (
    <div>
      <button onClick={() => dispatch(sumarOElegir(estado, 'g'))}>sumar</button>
      <button onClick={() => guardarFila('g')}>guardar fila</button>
      <button onClick={() => dispatch({ tipo: 'MARCAR_PANTALLA_ROTA', valor: 'GLASS' })}>rota en glass</button>
      <button onClick={pulsarGuardar}>terminar</button>
    </div>
  )
}

describe('useGuardado · guardado dudoso y «Pantalla rota» al terminar (1.17.2 + 1.17.3)', () => {
  it('primero repite la fila dudosa con la misma clave, después manda la marca una sola vez y al final "completa"', async () => {
    const { envios, escritas, completas } = filasConRespuestaPerdida()
    const marcas: unknown[] = []
    const orden: string[] = []
    server.use(
      http.patch('*/api/reparaciones/asignaciones/:idRep/pantalla-rota', async ({ request }) => {
        marcas.push(await request.json())
        orden.push('marca')
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const onGuardado = vi.fn()
    renderConProviders(<ArnesGlass onGuardado={onGuardado} />, { sesion: SESION_TEC })
    await pulsar('sumar')
    await pulsar('guardar fila')
    await pulsar('guardar fila')
    await aceptar()
    orden.push(`filas:${envios.length}`)
    await pulsar('rota en glass')
    await pulsar('terminar')
    await pulsar('terminar')
    await waitFor(() => expect(onGuardado).toHaveBeenCalledTimes(1))
    expect(envios).toHaveLength(2)
    expect(envios[1]).toEqual(envios[0])
    expect(escritas.size).toBe(1)
    expect(marcas).toEqual([{ pantallaRota: 'GLASS' }])
    expect(orden).toEqual(['filas:1', 'marca'])
    expect(completas()).toEqual([[]])
  })

  it('si el reenvío de la fila dudosa falla, no manda la marca; al volver a terminar, la manda una vez', async () => {
    const { envios, completas } = filasConRespuestaPerdida({ perdidas: 2 })
    const marcas: unknown[] = []
    server.use(
      http.patch('*/api/reparaciones/asignaciones/:idRep/pantalla-rota', async ({ request }) => {
        marcas.push(await request.json())
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const onGuardado = vi.fn()
    renderConProviders(<ArnesGlass onGuardado={onGuardado} />, { sesion: SESION_TEC })
    await pulsar('sumar')
    await pulsar('guardar fila')
    await pulsar('guardar fila')
    await aceptar()
    await pulsar('rota en glass')
    await pulsar('terminar')
    await pulsar('terminar')
    expect(await screen.findByText(/no se sabe si se guardó/)).toBeInTheDocument()
    expect(marcas).toEqual([])
    expect(completas()).toEqual([])
    await aceptar()
    await pulsar('terminar')
    await pulsar('terminar')
    await waitFor(() => expect(onGuardado).toHaveBeenCalledTimes(1))
    expect(envios).toHaveLength(3)
    expect(marcas).toEqual([{ pantallaRota: 'GLASS' }])
    expect(completas()).toEqual([[]])
  })
})
