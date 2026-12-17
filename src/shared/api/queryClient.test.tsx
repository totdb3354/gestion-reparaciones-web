import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/test/server'
import { renderConProviders, SESION_TEC } from '@/test/render'
import { api } from './client'
import { CLAVE_CARGA_TECNICOS } from './cargaTecnicos'
import { estaConectado, reportarExito } from './conexion'
import { crearQueryClient } from './queryClient'

/** Botón que dispara una mutación real (POST /api/clientes). El aviso al usuario, si toca, lo pone el
 *  MutationCache del QueryClient; el "FALLO" solo marca que la mutación ya terminó (el onError propio
 *  corre después del de la caché), para poder comprobar si hay diálogo o no sin carreras. */
function BotonMutacion({ silenciar = false, silenciarConexion = false }: { silenciar?: boolean; silenciarConexion?: boolean }) {
  const [fallo, setFallo] = useState(false)
  const m = useMutation({
    mutationFn: (nombre: string) => api.POST('/api/clientes', { body: { nombre } }),
    meta: silenciar || silenciarConexion ? { silenciarError: silenciar, silenciarConexion } : undefined,
    onError: () => setFallo(true),
  })
  return (
    <>
      <button onClick={() => m.mutate('x')}>Enviar</button>
      {fallo && <p>FALLO</p>}
    </>
  )
}

/** Vista con una consulta real: la primera carga la provoca navegar hasta ella y "Refrescar" imita el
 *  refresco de fondo (el poller, el `refetchOnWindowFocus` al volver a la pestaña o un `refetchInterval`).
 *  "INTENTOS" expone `errorUpdateCount`, que es el contador en el que se apoya la política del diálogo. */
function VistaConsulta({ silenciar = false }: { silenciar?: boolean }) {
  const q = useQuery({
    queryKey: ['clientes'],
    queryFn: async () => (await api.GET('/api/clientes')).data ?? [],
    meta: silenciar ? { silenciarError: true } : undefined,
  })
  return (
    <>
      <button onClick={() => void q.refetch()}>Refrescar</button>
      {q.isError && <p>FALLO</p>}
      {q.data && <p>DATOS {q.data.length}</p>}
      <p>INTENTOS {q.errorUpdateCount}</p>
    </>
  )
}

describe('crearQueryClient: errores de mutaciones', () => {
  beforeEach(() => reportarExito())

  it('un fallo de conexión abre el diálogo además del banner (es una acción del usuario)', async () => {
    server.use(http.post('*/api/clientes', () => HttpResponse.error()))
    renderConProviders(<BotonMutacion />)
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByRole('dialog', { name: 'Error' })).toBeInTheDocument()
    expect(screen.getByText(/^Sin conexión con el servidor: .+/)).toBeInTheDocument()
    expect(estaConectado()).toBe(false)
  })

  it('el fallo de conexión avisa aunque la vista silencie sus errores', async () => {
    server.use(http.post('*/api/clientes', () => HttpResponse.text('boom', { status: 503 })))
    renderConProviders(<BotonMutacion silenciar />)
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByRole('dialog', { name: 'Error' })).toBeInTheDocument()
    expect(screen.getByText('Sin conexión con el servidor: HTTP 503')).toBeInTheDocument()
  })

  it('con meta.silenciarConexion tampoco abre el diálogo ante un corte de conexión: lo avisa la vista (Pedidos)', async () => {
    server.use(http.post('*/api/clientes', () => HttpResponse.text('boom', { status: 503 })))
    renderConProviders(<BotonMutacion silenciar silenciarConexion />)
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByText('FALLO')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Error' })).not.toBeInTheDocument()
  })

  it('un 422 abre el diálogo de error con el mensaje del servidor', async () => {
    server.use(http.post('*/api/clientes', () => HttpResponse.json({ message: 'Nombre duplicado' }, { status: 422 })))
    renderConProviders(<BotonMutacion />)
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByRole('dialog', { name: 'Error' })).toBeInTheDocument()
    expect(screen.getByText('Nombre duplicado')).toBeInTheDocument()
  })

  it('con meta.silenciarError el diálogo global se calla ante un 409 (lo pone la vista)', async () => {
    server.use(http.post('*/api/clientes', () => HttpResponse.json({ message: 'Modificado' }, { status: 409 })))
    renderConProviders(<BotonMutacion silenciar />)
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByText('FALLO')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('crearQueryClient: errores de consultas', () => {
  beforeEach(() => reportarExito())

  it('la carga inicial sin conexión abre el diálogo además del banner', async () => {
    server.use(http.get('*/api/clientes', () => HttpResponse.text('boom', { status: 503 })))
    renderConProviders(<VistaConsulta />)
    expect(await screen.findByRole('dialog', { name: 'Error' })).toBeInTheDocument()
    expect(screen.getByText('Sin conexión con el servidor: HTTP 503')).toBeInTheDocument()
    // Fija empíricamente el contador en el que se apoya la política: en el primer fallo ya vale 1 (TanStack
    // despacha el estado de error antes de llamar a QueryCache.onError), no 0.
    expect(screen.getByText('INTENTOS 1')).toBeInTheDocument()
  })

  it('un refresco automático posterior de una vista sin datos no vuelve a abrir el diálogo', async () => {
    server.use(http.get('*/api/clientes', () => HttpResponse.text('boom', { status: 503 })))
    renderConProviders(<VistaConsulta />)
    expect(await screen.findByRole('dialog', { name: 'Error' })).toBeInTheDocument()
    // El usuario cierra el diálogo y sigue sin conexión: el refetch automático (foco, intervalo) reintenta
    // sobre una vista que nunca tuvo datos y solo debe dejar el banner, sin volver a interrumpir.
    await userEvent.click(screen.getByRole('button', { name: 'Aceptar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Refrescar' }))
    expect(await screen.findByText('INTENTOS 2')).toBeInTheDocument()
    expect(estaConectado()).toBe(false)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('un refresco de fondo con datos en pantalla solo enciende el banner', async () => {
    server.use(http.get('*/api/clientes', () => HttpResponse.json([])))
    renderConProviders(<VistaConsulta />)
    expect(await screen.findByText('DATOS 0')).toBeInTheDocument()
    server.use(http.get('*/api/clientes', () => HttpResponse.text('boom', { status: 503 })))
    await userEvent.click(screen.getByRole('button', { name: 'Refrescar' }))
    expect(await screen.findByText('FALLO')).toBeInTheDocument()
    expect(estaConectado()).toBe(false)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('una consulta con meta.silenciarError no emite aviso por un 4xx (lo pone la vista)', async () => {
    server.use(http.get('*/api/clientes', () => new HttpResponse(null, { status: 403 })))
    renderConProviders(<VistaConsulta silenciar />)
    expect(await screen.findByText('FALLO')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('una consulta con meta.silenciarError tampoco abre el diálogo de conexión: basta el banner', async () => {
    server.use(http.get('*/api/clientes', () => HttpResponse.text('boom', { status: 503 })))
    renderConProviders(<VistaConsulta silenciar />)
    expect(await screen.findByText('FALLO')).toBeInTheDocument()
    expect(estaConectado()).toBe(false)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('crearQueryClient: la sesión guardada ya no es la de esta pestaña', () => {
  beforeEach(() => reportarExito())
  afterEach(() => vi.unstubAllGlobals())

  it('una mutación lanzada después de que otra pestaña entrase con otra sesión no sale y no muestra nada', async () => {
    // El aviso entre pestañas recargaría la página: aquí no se dispara el evento, solo cambia lo guardado.
    vi.stubGlobal('location', { ...window.location, replace: vi.fn() })
    let peticiones = 0
    server.use(http.post('*/api/clientes', () => {
      peticiones++
      return HttpResponse.json({ idCli: 1 })
    }))
    renderConProviders(<BotonMutacion />, { sesion: SESION_TEC })
    localStorage.setItem('fsgr.sesion', JSON.stringify({ ...SESION_TEC, idUsu: 99, nombreUsuario: 'otro', token: 'jwt-otro' }))
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByText('FALLO')).toBeInTheDocument()
    expect(peticiones).toBe(0)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(estaConectado()).toBe(true)
  })

  it('una consulta tras cerrarse la sesión en otra pestaña no sale y no muestra nada', async () => {
    let peticiones = 0
    server.use(http.get('*/api/clientes', () => {
      peticiones++
      return HttpResponse.json([])
    }))
    renderConProviders(<VistaConsulta />, { sesion: SESION_TEC })
    expect(await screen.findByText('DATOS 0')).toBeInTheDocument()
    localStorage.removeItem('fsgr.sesion')
    await userEvent.click(screen.getByRole('button', { name: 'Refrescar' }))
    expect(await screen.findByText('FALLO')).toBeInTheDocument()
    expect(peticiones).toBe(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(estaConectado()).toBe(true)
  })
})

/** Cuenta las peticiones a GET /api/clientes y responde, por orden, con lo que digan `respuestas` (la última se repite). */
function contarClientes(...respuestas: Array<() => Response>) {
  const peticiones = { n: 0 }
  server.use(
    http.get('*/api/clientes', () => {
      peticiones.n += 1
      return respuestas[Math.min(peticiones.n, respuestas.length) - 1]()
    }),
  )
  return peticiones
}
const ok = () => HttpResponse.json([])
const caido = () => HttpResponse.text('boom', { status: 503 })

/** Como VistaConsulta, con `isRefetchError` (lo que pinta la etiqueta en ámbar). */
function VistaRefresco() {
  const q = useQuery({ queryKey: ['clientes'], queryFn: async () => (await api.GET('/api/clientes')).data ?? [] })
  return (
    <>
      <button onClick={() => void q.refetch()}>Refrescar</button>
      {q.data && <p>DATOS {q.data.length}</p>}
      <p>{q.isRefetchError ? 'SIN ACTUALIZAR' : 'AL DÍA'}</p>
      <p>{q.isFetching ? 'PIDIENDO' : 'QUIETA'}</p>
    </>
  )
}

// Decisión del 17/12 (spec aviso «Sin actualizar» §4): en producción las consultas reintentan UNA vez y solo ante un corte.
// Estos tests usan el cliente de producción (sin `retry: false`); TanStack espera 1 s antes del reintento.
describe('crearQueryClient: un reintento de las consultas, solo ante un corte', () => {
  beforeEach(() => reportarExito())
  const produccion = () => ({ queryClient: crearQueryClient() })

  it('un corte seguido de un acierto: dos peticiones, datos y ningún diálogo', async () => {
    const peticiones = contarClientes(caido, ok)
    renderConProviders(<VistaConsulta />, produccion())
    expect(await screen.findByText('DATOS 0', undefined, { timeout: 3000 })).toBeInTheDocument()
    expect(peticiones.n).toBe(2)
    expect(screen.getByText('INTENTOS 0')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(estaConectado()).toBe(true)
  })

  it('la carga inicial que falla dos veces abre el diálogo UNA vez, al agotar el reintento', async () => {
    const peticiones = contarClientes(caido)
    renderConProviders(<VistaConsulta />, produccion())
    expect(await screen.findByRole('dialog', { name: 'Error' }, { timeout: 3000 })).toBeInTheDocument()
    expect(peticiones.n).toBe(2)
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(screen.getByText('Sin conexión con el servidor: HTTP 503')).toBeInTheDocument()
    // Los reintentos van dentro del mismo fetch: el estado de error (y QueryCache.onError) llega una sola vez.
    expect(screen.getByText('INTENTOS 1')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Aceptar' }))
    await new Promise((r) => setTimeout(r, 1200))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(peticiones.n).toBe(2)
  })

  it('con datos, un refresco que falla una vez y acierta no deja la lista «sin actualizar»', async () => {
    const peticiones = contarClientes(ok, caido, ok)
    renderConProviders(<VistaRefresco />, produccion())
    expect(await screen.findByText('DATOS 0')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Refrescar' }))
    await waitFor(() => expect(peticiones.n).toBe(3), { timeout: 3000 })
    expect(await screen.findByText('QUIETA')).toBeInTheDocument()
    expect(screen.getByText('AL DÍA')).toBeInTheDocument()
  })

  it('con datos, un refresco que falla dos veces deja la lista «sin actualizar» (y sin diálogo)', async () => {
    const peticiones = contarClientes(ok, caido)
    renderConProviders(<VistaRefresco />, produccion())
    expect(await screen.findByText('DATOS 0')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Refrescar' }))
    expect(await screen.findByText('SIN ACTUALIZAR', undefined, { timeout: 3000 })).toBeInTheDocument()
    expect(peticiones.n).toBe(3)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it.each([
    ['422', () => HttpResponse.json({ message: 'No' }, { status: 422 })],
    ['403', () => new HttpResponse(null, { status: 403 })],
  ])('un %s no se reintenta: una sola petición', async (_codigo, respuesta) => {
    const peticiones = contarClientes(respuesta)
    renderConProviders(<VistaConsulta />, produccion())
    expect(await screen.findByRole('dialog', { name: 'Error' })).toBeInTheDocument()
    await new Promise((r) => setTimeout(r, 1200))
    expect(peticiones.n).toBe(1)
  })

  it('las mutaciones no se reintentan: un corte es una sola petición, y el diálogo lo dice', async () => {
    let peticiones = 0
    server.use(http.post('*/api/clientes', () => {
      peticiones += 1
      return HttpResponse.text('boom', { status: 503 })
    }))
    renderConProviders(<BotonMutacion />, produccion())
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByText('FALLO')).toBeInTheDocument()
    expect(await screen.findByRole('dialog', { name: 'Error' })).toBeInTheDocument()
    expect(screen.getByText('Sin conexión con el servidor: HTTP 503')).toBeInTheDocument()
    await new Promise((r) => setTimeout(r, 1200))
    expect(peticiones).toBe(1)
  })

  describe('las otras dos clases de corte también se reintentan una vez', () => {
    afterEach(() => vi.restoreAllMocks())
    /** El `fetch` del navegador rechaza la primera petición con `error`; las siguientes van a msw. */
    function primerFetchRechaza(error: Error) {
      return vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(error)
    }
    const errorDeNombre = (nombre: string) => Object.assign(new Error(nombre), { name: nombre })
    const llamadasAClientes = (espia: ReturnType<typeof primerFetchRechaza>) =>
      espia.mock.calls.filter(([peticion]) => String(peticion instanceof Request ? peticion.url : peticion).includes('/api/clientes')).length

    it('corte de red (el fetch rechaza con TypeError) y luego acierto: datos y ningún diálogo', async () => {
      const peticiones = contarClientes(ok)
      const espia = primerFetchRechaza(new TypeError('Failed to fetch'))
      renderConProviders(<VistaConsulta />, produccion())
      expect(await screen.findByText('DATOS 0', undefined, { timeout: 3000 })).toBeInTheDocument()
      expect(llamadasAClientes(espia)).toBe(2)
      expect(peticiones.n).toBe(1)
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('timeout de 15 s y luego acierto: datos y ningún diálogo', async () => {
      const peticiones = contarClientes(ok)
      const espia = primerFetchRechaza(errorDeNombre('TimeoutError'))
      renderConProviders(<VistaConsulta />, produccion())
      expect(await screen.findByText('DATOS 0', undefined, { timeout: 3000 })).toBeInTheDocument()
      expect(llamadasAClientes(espia)).toBe(2)
      expect(peticiones.n).toBe(1)
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('dos timeouts en la carga inicial: un solo diálogo, con el detalle del timeout', async () => {
      const espia = vi.spyOn(globalThis, 'fetch').mockRejectedValue(errorDeNombre('TimeoutError'))
      renderConProviders(<VistaConsulta />, produccion())
      expect(await screen.findByRole('dialog', { name: 'Error' }, { timeout: 3000 })).toBeInTheDocument()
      expect(screen.getByText('Sin conexión con el servidor: tiempo de espera agotado')).toBeInTheDocument()
      expect(screen.getAllByRole('dialog')).toHaveLength(1)
      expect(llamadasAClientes(espia)).toBe(2)
      expect(screen.getByText('INTENTOS 1')).toBeInTheDocument()
    })
  })

  it('los tests siguen pudiendo apagarlo: con retry: false, un corte es una sola petición', async () => {
    const peticiones = contarClientes(caido)
    renderConProviders(<VistaConsulta />, { queryClient: crearQueryClient({ retry: false }) })
    expect(await screen.findByRole('dialog', { name: 'Error' })).toBeInTheDocument()
    await new Promise((r) => setTimeout(r, 1200))
    expect(peticiones.n).toBe(1)
  })
})

/** Mira la carga de técnicos como el panel: un observador activo de su clave. */
function VistaCargaTecnicos() {
  useQuery({ queryKey: CLAVE_CARGA_TECNICOS, queryFn: async () => (await api.GET('/api/reparaciones/carga-tecnicos')).data ?? null })
  return null
}

function contarCargasTecnicos() {
  const cargas = { n: 0 }
  server.use(
    http.get('*/api/reparaciones/carga-tecnicos', () => {
      cargas.n += 1
      return HttpResponse.json({ pedidos: [], total: [] })
    }),
  )
  return cargas
}

describe('crearQueryClient: cada escritura vuelve a pedir la carga de técnicos (0.9.20)', () => {
  beforeEach(() => reportarExito())

  it('una escritura que sale bien la vuelve a pedir', async () => {
    const cargas = contarCargasTecnicos()
    server.use(http.post('*/api/clientes', () => HttpResponse.json({ idCli: 1, nombre: 'x', activo: true })))
    renderConProviders(
      <>
        <VistaCargaTecnicos />
        <BotonMutacion />
      </>,
    )
    await waitFor(() => expect(cargas.n).toBe(1))
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    await waitFor(() => expect(cargas.n).toBe(2))
  })

  it('una que falla, también: un 409 es que algo ha cambiado por debajo', async () => {
    const cargas = contarCargasTecnicos()
    server.use(http.post('*/api/clientes', () => HttpResponse.json({ message: 'Modificado' }, { status: 409 })))
    renderConProviders(
      <>
        <VistaCargaTecnicos />
        <BotonMutacion />
      </>,
    )
    await waitFor(() => expect(cargas.n).toBe(1))
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByText('FALLO')).toBeInTheDocument()
    await waitFor(() => expect(cargas.n).toBe(2))
  })

  it('sin nadie mirando la carga, ninguna petición', async () => {
    const cargas = contarCargasTecnicos()
    let escrito = false
    server.use(
      http.post('*/api/clientes', () => {
        escrito = true
        return HttpResponse.json({ idCli: 1, nombre: 'x', activo: true })
      }),
    )
    renderConProviders(<BotonMutacion />)
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    await waitFor(() => expect(escrito).toBe(true))
    await new Promise((r) => setTimeout(r, 50))
    expect(cargas.n).toBe(0)
  })
})
