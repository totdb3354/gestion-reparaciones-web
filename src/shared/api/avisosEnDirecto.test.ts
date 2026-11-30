import { HttpResponse, http } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/test/server'
import { adoptarSesionGuardada, guardarSesion } from '@/shared/session/storage'
import { reportarExito, estaConectado } from './conexion'
import { abrirCanal, avisosTaller, estadoCanal, SILENCIO_MAXIMO_MS, VIDA_MINIMA_MS } from './avisosEnDirecto'
import { SESION_TEC } from '@/test/render'

const codificar = new TextEncoder()

/** Respuesta SSE con estos trozos; `abierta` deja el flujo sin cerrar (como el servidor real entre avisos). */
function flujo(trozos: string[], { abierta = false } = {}) {
  const cuerpo = new ReadableStream<Uint8Array>({
    start(c) {
      trozos.forEach((t) => c.enqueue(codificar.encode(t)))
      if (!abierta) c.close()
    },
  })
  return new HttpResponse(cuerpo, { headers: { 'Content-Type': 'text/event-stream' } })
}

function conSesion() {
  guardarSesion(SESION_TEC)
  adoptarSesionGuardada()
}

let cerrar: (() => void) | undefined
afterEach(() => {
  cerrar?.()
  cerrar = undefined
  reportarExito()
})

describe('abrirCanal', () => {
  it('manda el token de la pestaña y avisa con cada taller-cambiado', async () => {
    conSesion()
    let cabecera: string | null = null
    server.use(http.get('*/api/eventos', ({ request }) => {
      cabecera = request.headers.get('Authorization')
      return flujo([':ping\n\n', 'event:taller-cambiado\ndata:\n\n', 'event:taller-cambiado\ndata:\n\n'], { abierta: true })
    }))
    const alAviso = vi.fn()
    cerrar = abrirCanal({ alAviso })
    await vi.waitFor(() => expect(alAviso).toHaveBeenCalledTimes(2))
    expect(cabecera).toBe(`Bearer ${SESION_TEC.token}`)
    expect(estadoCanal.get()).toBe('conectado')
  })

  it('al cerrarse un flujo que vivió lo normal reconecta sin esperar y la reconexión cuenta como aviso', async () => {
    conSesion()
    let conexiones = 0
    server.use(http.get('*/api/eventos', () => {
      conexiones++
      return flujo([], { abierta: conexiones > 1 })
    }))
    const alAviso = vi.fn()
    const esperas: number[] = []
    let reloj = 0
    // Cada lectura del reloj avanza VIDA_MINIMA_MS: el flujo «vivió» lo suficiente.
    cerrar = abrirCanal({ alAviso, esperar: async (ms) => { esperas.push(ms) }, ahora: () => (reloj += VIDA_MINIMA_MS) })
    await vi.waitFor(() => expect(conexiones).toBe(2))
    await vi.waitFor(() => expect(alAviso).toHaveBeenCalledTimes(1))
    expect(esperas).toEqual([0])
    expect(avisosTaller.get()).toBe(1)
  })

  it('un flujo 2xx que se cierra enseguida, una y otra vez, espera cada vez más', async () => {
    conSesion()
    let conexiones = 0
    server.use(http.get('*/api/eventos', () => {
      conexiones++
      return conexiones < 8 ? flujo([]) : flujo([], { abierta: true })
    }))
    const esperas: number[] = []
    cerrar = abrirCanal({ alAviso: vi.fn(), esperar: async (ms) => { esperas.push(ms) }, ahora: () => 0 })
    await vi.waitFor(() => expect(conexiones).toBe(8))
    expect(esperas).toEqual([0, 1000, 2000, 5000, 10000, 30000, 30000])
  })

  it('al cerrar el canal queda desconectado y no vuelve a conectar ni a avisar', async () => {
    conSesion()
    let conexiones = 0
    server.use(http.get('*/api/eventos', () => {
      conexiones++
      return flujo([': ok\n\n'], { abierta: true })
    }))
    const alAviso = vi.fn()
    const cierre = abrirCanal({ alAviso })
    await vi.waitFor(() => expect(estadoCanal.get()).toBe('conectado'))
    cierre()
    expect(estadoCanal.get()).toBe('desconectado')
    await new Promise((r) => setTimeout(r, 30))
    expect(conexiones).toBe(1)
    expect(alAviso).not.toHaveBeenCalled()
    expect(estadoCanal.get()).toBe('desconectado')
  })

  it('ante errores espera cada vez más, hasta 30 s', async () => {
    conSesion()
    let conexiones = 0
    server.use(http.get('*/api/eventos', () => {
      conexiones++
      return conexiones < 8 ? new HttpResponse(null, { status: 502 }) : flujo([], { abierta: true })
    }))
    const esperas: number[] = []
    cerrar = abrirCanal({ alAviso: vi.fn(), esperar: async (ms) => { esperas.push(ms) } })
    await vi.waitFor(() => expect(estadoCanal.get()).toBe('conectado'))
    expect(esperas).toEqual([0, 1000, 2000, 5000, 10000, 30000, 30000])
  })

  it.each([204, 401, 403, 404])('con %i no reintenta y queda apagado', async (status) => {
    conSesion()
    let conexiones = 0
    server.use(http.get('*/api/eventos', () => {
      conexiones++
      return new HttpResponse(null, { status })
    }))
    cerrar = abrirCanal({ alAviso: vi.fn(), esperar: async () => {} })
    await vi.waitFor(() => expect(estadoCanal.get()).toBe('apagado'))
    expect(conexiones).toBe(1)
  })

  it('un fallo del canal no enciende el banner de conexión', async () => {
    conSesion()
    server.use(http.get('*/api/eventos', () => HttpResponse.error()))
    let intentos = 0
    // Cede un turno del bucle de eventos: MSW rechaza HttpResponse.error() sin salir de las microtareas y, sin ceder, el
    // bucle de reintentos dejaría sin turno a vi.waitFor.
    cerrar = abrirCanal({ alAviso: vi.fn(), esperar: async () => { intentos++; await new Promise((r) => setTimeout(r, 0)) } })
    await vi.waitFor(() => expect(intentos).toBeGreaterThan(1))
    expect(estaConectado()).toBe(true)
  })

  it('sin sesión en la pestaña no conecta', async () => {
    const pedido = vi.fn()
    server.use(http.get('*/api/eventos', () => { pedido(); return flujo([]) }))
    cerrar = abrirCanal({ alAviso: vi.fn() })
    await new Promise((r) => setTimeout(r, 20))
    expect(pedido).not.toHaveBeenCalled()
    expect(estadoCanal.get()).toBe('apagado')
  })

  it('un flujo que vivió >= VIDA_MINIMA_MS y acaba con error reinicia los fallos: la espera es 0', async () => {
    conSesion()
    let conexiones = 0
    server.use(http.get('*/api/eventos', () => {
      conexiones++
      if (conexiones === 1) return new HttpResponse(null, { status: 502 })
      if (conexiones === 2) return new HttpResponse(null, { status: 502 })
      if (conexiones === 3) {
        const cuerpo = new ReadableStream<Uint8Array>({
          start(c) { c.enqueue(codificar.encode(': ok\n\n')) },
          pull(c) { c.error(new Error('corte')) },
        })
        return new HttpResponse(cuerpo, { headers: { 'Content-Type': 'text/event-stream' } })
      }
      return flujo([], { abierta: true })
    }))
    const esperas: number[] = []
    let reloj = 0
    // Cada lectura del reloj avanza VIDA_MINIMA_MS: el flujo 3 «vivió» lo suficiente antes de fallar.
    cerrar = abrirCanal({ alAviso: vi.fn(), esperar: async (ms) => { esperas.push(ms) }, ahora: () => (reloj += VIDA_MINIMA_MS) })
    await vi.waitFor(() => expect(conexiones).toBe(4))
    expect(esperas).toEqual([0, 1000, 0])
  })

  it('un canal abierto que no manda nada en SILENCIO_MAXIMO_MS se da por caído y reconecta con espera', async () => {
    conSesion()
    let conexiones = 0
    server.use(http.get('*/api/eventos', () => {
      conexiones++
      return flujo([': ok\n\n'], { abierta: true })
    }))
    const pendientes = new Map<number, { fn: () => void; ms: number }>()
    let id = 0
    const programar = (fn: () => void, ms: number) => {
      const mio = ++id
      pendientes.set(mio, { fn, ms })
      return () => { pendientes.delete(mio) }
    }
    const esperas: number[] = []
    const estados: string[] = []
    const baja = estadoCanal.subscribe(() => estados.push(estadoCanal.get()))
    cerrar = abrirCanal({ alAviso: vi.fn(), programar, esperar: async (ms) => { esperas.push(ms) } })
    await vi.waitFor(() => expect(estadoCanal.get()).toBe('conectado'))
    await new Promise((r) => setTimeout(r, 20)) // el trozo «: ok» ya llegó y rearmó el vigilante
    const vivo = [...pendientes.values()]
    expect(vivo).toHaveLength(1)
    expect(vivo[0].ms).toBe(SILENCIO_MAXIMO_MS)
    vivo[0].fn()
    await vi.waitFor(() => expect(conexiones).toBe(2))
    expect(esperas).toEqual([0])
    expect(estados).toContain('desconectado')
    baja()
  })
})
