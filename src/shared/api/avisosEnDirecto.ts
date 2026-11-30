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

export function abrirCanal({ alAviso, esperar = esperaPorDefecto, ahora = Date.now }: {
  alAviso: () => void
  esperar?: (ms: number, signal: AbortSignal) => Promise<void>
  /** Reloj, inyectable en los tests. */
  ahora?: () => number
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
      let cerradoBien = false
      try {
        const res = await fetch(`${ORIGEN}${RUTA_EVENTOS}`, {
          headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
          cache: 'no-store',
          signal,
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
          const abierto = ahora()
          estadoCanal.set('conectado')
          if (conectadoAntes) avisar()
          conectadoAntes = true
          const lector = crearLectorSse((e) => { if (e.evento === EVENTO_TALLER) avisar() })
          const texto = new TextDecoder()
          const reader = res.body.getReader()
          for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            lector(texto.decode(value, { stream: true }))
          }
          cerradoBien = ahora() - abierto >= VIDA_MINIMA_MS
        }
      } catch {
        // red caída, backend reiniciándose o cierre al desmontar: se decide abajo
      }
      if (signal.aborted) return
      estadoCanal.set('desconectado')
      if (cerradoBien) fallos = 0
      const espera = ESPERAS_MS[Math.min(fallos, ESPERAS_MS.length - 1)]
      if (!cerradoBien) fallos++
      await esperar(espera, signal)
    }
  }

  void bucle()
  return () => {
    control.abort()
    estadoCanal.set('desconectado')
  }
}
