import { crearStore, useStore } from '@/shared/lib/store'
import { esSesionDeEstaPestana, tokenDeEstaPestana } from '@/shared/session/storage'
import { crearLectorSse } from './sse'

/**
 * Canal de avisos en directo del taller (spec 2026-11-30 §4.1). Una conexión por pestaña a GET /api/eventos con `fetch`
 * directo y el token de ESTA pestaña: ni EventSource (no admite cabeceras) ni el cliente de la API (su límite de 15 s
 * cortaría el canal; ese límite sigue intacto para todo lo demás). No informa al banner de conexión: lo gobiernan las
 * peticiones normales.
 */

export type EstadoCanal = 'conectado' | 'desconectado' | 'apagado'

export const RUTA_EVENTOS = '/api/eventos'
export const EVENTO_TALLER = 'taller-cambiado'
/** Espera antes de cada reintento: la primera, inmediata; tope de 30 s. Un cierre normal (los 10 min del servidor) vuelve
 *  a la primera. */
export const ESPERAS_MS = [0, 1000, 2000, 5000, 10000, 30000]
/** Un flujo 2xx que se cierra antes de esto cuenta como fallo (con espera creciente): evita reconectar en bucle, y avisar
 *  en cada vuelta, si un proxy o el servidor cierran el canal nada más abrirlo. El cierre normal del servidor es a los 10 min. */
export const VIDA_MINIMA_MS = 10_000
/** Vigilante de vida: el servidor manda `: ok` al abrir y `: ping` cada 25 s; si pasan 3 latidos sin recibir nada, la
 *  conexión se da por muerta (proxy o red que la dejan colgada sin cerrarla) y se reintenta como un fallo. */
export const SILENCIO_MAXIMO_MS = 75_000

/** Origen de la API: vacío en producción (misma origin); absoluto en los tests (el fetch de jsdom no admite rutas
 *  relativas), como `baseUrl` de client.ts. */
const ORIGEN = import.meta.env.MODE === 'test' ? 'http://localhost' : ''

export const estadoCanal = crearStore<EstadoCanal>('desconectado')
/** Sube con cada «taller-cambiado» y con cada reconexión (por si se perdió alguno). Lo escuchan las vistas que no pueden
 *  recargar a cualquier hora (Asignaciones y su congelado D4). */
export const avisosTaller = crearStore<number>(0)

export function useCanalConectado(): boolean {
  return useStore(estadoCanal)[0] === 'conectado'
}

/** Sin estos, no hay canal hasta la próxima sesión o recarga: 204 = apagado por el interruptor; 404 = servidor anterior;
 *  401/403 = sin sesión válida (la caducidad la gestiona la siguiente petición normal). */
const SIN_REINTENTO = new Set([204, 401, 403, 404])

function esperaPorDefecto(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (ms === 0 || signal.aborted) return resolve()
    const t = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => { clearTimeout(t); resolve() }, { once: true })
  })
}

function programarPorDefecto(fn: () => void, ms: number): () => void {
  const t = setTimeout(fn, ms)
  return () => clearTimeout(t)
}

export function abrirCanal({ alAviso, esperar = esperaPorDefecto, ahora = Date.now, programar = programarPorDefecto }: {
  alAviso: () => void
  esperar?: (ms: number, signal: AbortSignal) => Promise<void>
  /** Reloj, inyectable en los tests. */
  ahora?: () => number
  /** Temporizador del vigilante de silencio (devuelve su cancelación), inyectable en los tests. */
  programar?: (fn: () => void, ms: number) => () => void
}): () => void {
  const control = new AbortController()
  const { signal } = control

  const avisar = () => {
    avisosTaller.set((n) => n + 1)
    alAviso()
  }

  async function bucle() {
    let fallos = 0
    let conectadoAntes = false
    while (!signal.aborted) {
      const token = tokenDeEstaPestana()
      if (!token || !esSesionDeEstaPestana()) {
        estadoCanal.set('apagado')
        return
      }
      const intento = new AbortController()
      const alCerrar = () => intento.abort()
      signal.addEventListener('abort', alCerrar, { once: true })
      let cancelarVigilante = () => {}
      let porSilencio = false
      const armar = () => {
        cancelarVigilante()
        cancelarVigilante = programar(() => { porSilencio = true; intento.abort() }, SILENCIO_MAXIMO_MS)
      }
      let abierto: number | undefined
      let terminoBien = false
      try {
        armar()
        const res = await fetch(`${ORIGEN}${RUTA_EVENTOS}`, {
          headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
          cache: 'no-store',
          signal: intento.signal,
        })
        if (signal.aborted) return
        if (SIN_REINTENTO.has(res.status)) {
          void res.body?.cancel()
          estadoCanal.set('apagado')
          return
        }
        if (!res.ok || !res.body) {
          void res.body?.cancel()
        } else {
          abierto = ahora()
          estadoCanal.set('conectado')
          if (conectadoAntes) avisar()
          conectadoAntes = true
          const lector = crearLectorSse((e) => { if (e.evento === EVENTO_TALLER) avisar() })
          const texto = new TextDecoder()
          const reader = res.body.getReader()
          // Abortar el fetch no siempre rechaza una lectura pendiente: se cancela el lector para que termine.
          intento.signal.addEventListener('abort', () => { void reader.cancel().catch(() => {}) }, { once: true })
          for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            armar()
            lector(texto.decode(value, { stream: true }))
          }
          terminoBien = !porSilencio
        }
      } catch {
        // red caída, backend reiniciándose, silencio del vigilante o cierre al desmontar: se decide abajo
      } finally {
        cancelarVigilante()
        signal.removeEventListener('abort', alCerrar)
      }
      if (signal.aborted) return
      estadoCanal.set('desconectado')
      // Una conexión que vivió lo normal reinicia los fallos, acabe como acabe; el cierre normal no cuenta como fallo.
      const vivio = abierto !== undefined && ahora() - abierto >= VIDA_MINIMA_MS
      if (vivio) fallos = 0
      const espera = ESPERAS_MS[Math.min(fallos, ESPERAS_MS.length - 1)]
      if (!(vivio && terminoBien)) fallos++
      await esperar(espera, signal)
    }
  }

  void bucle()
  return () => {
    control.abort()
    estadoCanal.set('desconectado')
  }
}
