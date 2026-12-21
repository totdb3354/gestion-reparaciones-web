import { useLayoutEffect, useRef } from 'react'
import { observeElementRect, useVirtualizer } from '@tanstack/react-virtual'
import type { FilaVista } from '@/shared/api/client'
import { useStore } from '@/shared/lib/store'
import { estadoPedidos } from './estado'
import { TarjetaPedido } from './TarjetaPedido'

/** Con más tarjetas que estas, se pintan solo las que se ven (más un margen). Por debajo, todas (y el buscador del navegador las ve). */
export const UMBRAL_TARJETAS = 200
/** Alto estimado de una tarjeta mientras no se mide, y tarjetas de margen. Sin maquetación (jsdom), el contenedor mide 0: con el
 *  rectángulo de reserva se pinta un puñado, no ninguna (como `TablaFilas`). */
const ALTO_TARJETA = 120
const MARGEN = 6
const RECT_DE_RESERVA = { width: 390, height: 700 }

type Props = { filas: FilaVista[]; numeros: Map<number, string>; hoy: string; onAbrir: (idFila: number) => void }

/** Las tarjetas de Pedidos en el móvil, en el orden de la tabla. Como la tabla, empieza al final (lo más reciente); al volver del
 *  detalle, en la tarjeta de «la fila en la que estás». */
export function ListaPedidosMovil({ filas, numeros, hoy, onAbrir }: Props) {
  const [{ filaAqui, fallosImei, noValidos }] = useStore(estadoPedidos)
  const contenedor = useRef<HTMLDivElement>(null)
  const ventana = filas.length > UMBRAL_TARJETAS
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Virtual devuelve funciones no memoizables; aviso conocido del React Compiler (como en TablaFilas)
  const virtualizador = useVirtualizer({
    count: ventana ? filas.length : 0,
    getScrollElement: () => contenedor.current,
    estimateSize: () => ALTO_TARJETA,
    overscan: MARGEN,
    enabled: ventana,
    getItemKey: (i) => filas[i]?.idFila ?? i,
    initialRect: RECT_DE_RESERVA,
    observeElementRect: (v, cb) => observeElementRect(v, (r) => cb(r.height > 0 ? r : RECT_DE_RESERVA)),
  })
  // Una vez al montar: a «la fila en la que estás» si se ve, si no al final.
  const colocada = useRef(false)
  useLayoutEffect(() => {
    if (colocada.current || filas.length === 0) return
    colocada.current = true
    const i = filaAqui === null ? -1 : filas.findIndex((f) => f.idFila === filaAqui)
    const c = contenedor.current
    if (ventana) { virtualizador.scrollToIndex(i >= 0 ? i : filas.length - 1, { align: i >= 0 ? 'center' : 'end' }); return }
    if (!c) return
    const destino = i >= 0 ? c.querySelector<HTMLElement>(`[data-id-fila="${filas[i].idFila}"]`) : null
    if (destino) destino.scrollIntoView({ block: 'center' })
    else c.scrollTop = c.scrollHeight
  }, [filas, filaAqui, ventana, virtualizador])

  const tarjeta = (f: FilaVista) => (
    <TarjetaPedido fila={f} numero={numeros.get(f.idFila)} hoy={hoy} aqui={filaAqui === f.idFila}
      fallo={fallosImei[f.idFila]} noValido={noValidos[f.idFila]} onAbrir={onAbrir} />
  )
  return (
    <div ref={contenedor} role="region" aria-label="Lista de pedidos" className="min-h-0 flex-1 overflow-y-auto px-3 py-2 [overflow-anchor:none]">
      {ventana ? (
        <div className="relative w-full" style={{ height: virtualizador.getTotalSize() }}>
          {virtualizador.getVirtualItems().map((it) => {
            const f = filas[it.index]
            return (
              <div key={it.key} data-index={it.index} data-id-fila={f.idFila} ref={virtualizador.measureElement}
                className="absolute inset-x-0 pb-2" style={{ transform: `translateY(${it.start}px)` }}>{tarjeta(f)}</div>
            )
          })}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filas.map((f) => <div key={f.idFila} data-id-fila={f.idFila}>{tarjeta(f)}</div>)}
        </div>
      )}
    </div>
  )
}
