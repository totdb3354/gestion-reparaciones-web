import type { SortingState } from '@tanstack/react-table'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { cn } from '@/shared/lib/utils'
import { InterruptoresStock, type PropsInterruptores } from './InterruptoresStock'
import { opciones, type Dimension, type Filtros, type Movil } from './modelo'
import { COLUMNAS_ORDEN, ordenDeColumna } from './ordenMoviles'

type Props = {
  abierta: boolean; onCerrar: () => void
  /** Los móviles del modelo con la pestaña, la SIM y el SKU de ahora (los de la tabla color × grado). */
  moviles: Movil[]; filtros: Filtros; onCambiar: (f: Filtros) => void
  activos: number; onQuitar: () => void; nVisibles: number
  orden: SortingState; onOrden: (o: SortingState) => void; conCapacidad: boolean
  interruptores: PropsInterruptores
}

const SECCIONES: [Dimension, string][] = [['color', 'Color'], ['grado', 'Grado'], ['bateria', 'Batería'], ['ubicacion', 'Ubicación'], ['tecnico', 'Técnico']]
const TITULO = 'mb-1.5 text-[12px] font-bold tracking-wide text-azul-gris uppercase'

/** La hoja «Filtros» del móvil (spec «Stock de teléfonos en el móvil»): sube desde abajo, como `HojaAcciones` (1.9.0). «Mostrar» (los
 *  dos interruptores), los mismos filtros que `FiltrosMoviles` y la tabla color × grado, como chips con su número (las mismas
 *  opciones y cuentas, `opciones` de modelo.ts; aquí sí se pueden juntar varios: no hay Ctrl), «Ordenar por» (el `ordenMoviles` de la
 *  tabla) y al pie «Quitar filtros» y «Ver N móviles», que cierra. */
export function HojaFiltros({ abierta, onCerrar, moviles, filtros, onCambiar, activos, onQuitar, nVisibles, orden, onOrden, conCapacidad, interruptores }: Props) {
  const tocar = (dim: Dimension, valor: string) => {
    const s = new Set(filtros[dim])
    if (s.has(valor)) s.delete(valor)
    else s.add(valor)
    onCambiar({ ...filtros, [dim]: s })
  }
  return (
    <DialogPrimitive.Root open={abierta} onOpenChange={(v) => { if (!v) onCerrar() }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay data-slot="dialog-overlay" className="fixed inset-0 z-50 bg-black/45" />
        <DialogPrimitive.Content aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-2xl bg-superficie shadow-lg">
          <div aria-hidden className="mx-auto mt-2 mb-1 h-1.5 w-10 shrink-0 rounded-full bg-pill-borde" />
          <DialogPrimitive.Title className="shrink-0 border-b border-pill-bg px-[18px] pt-1 pb-2.5 text-[15px] font-bold text-azul-noche">Filtros</DialogPrimitive.Title>
          <div className="min-h-0 flex-1 overflow-y-auto px-[18px] py-3">
            <section aria-label="Mostrar" className="mb-4">
              <h3 className={TITULO}>Mostrar</h3>
              <div className="flex flex-col gap-1">
                <InterruptoresStock {...interruptores} clase="min-h-11 w-full text-[14px]" />
              </div>
            </section>
            {SECCIONES.map(([dim, titulo]) => {
              const lista = opciones(moviles, dim, filtros)
              if (lista.length === 0) return null
              return (
                <section key={dim} aria-label={titulo} className="mb-4">
                  <h3 className={TITULO}>{titulo}</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {lista.map((o) => {
                      const on = filtros[dim].has(o.valor)
                      return (
                        <button key={o.valor} type="button" aria-pressed={on} onClick={() => tocar(dim, o.valor)}
                          className={cn('min-h-11 cursor-pointer rounded-full border px-3.5 text-[14px] font-semibold',
                            on ? 'border-azul-noche bg-azul-noche text-superficie' : 'border-pill-borde bg-pill-bg text-azul-medio')}>
                          {o.valor}{' '}<span className={on ? 'text-[#c9d3e6]' : 'text-azul-gris'}>{`(${o.cuenta})`}</span>
                        </button>
                      )
                    })}
                  </div>
                </section>
              )
            })}
            <label className="block">
              <span className={TITULO}>Ordenar por</span>
              <select aria-label="Ordenar por" value={orden[0]?.id ?? ''} onChange={(e) => onOrden(ordenDeColumna(e.target.value))}
                className="mt-1 h-11 w-full rounded-md border border-borde-input bg-superficie px-2.5 text-base text-azul-medio">
                <option value="">El de siempre</option>
                {COLUMNAS_ORDEN.filter((c) => conCapacidad || c.id !== 'capacidad').map((c) => <option key={c.id} value={c.id}>{c.texto}</option>)}
              </select>
            </label>
          </div>
          <div className="flex shrink-0 gap-2 border-t border-pill-bg px-[18px] py-3">
            <button type="button" disabled={activos === 0} onClick={onQuitar}
              className="h-11 flex-1 cursor-pointer rounded-lg border border-borde-input bg-superficie text-[14px] font-semibold text-azul-medio disabled:cursor-not-allowed disabled:opacity-40">
              Quitar filtros
            </button>
            <DialogPrimitive.Close className="h-11 flex-[2] cursor-pointer rounded-lg bg-azul-noche text-[14px] font-bold text-superficie">
              {`Ver ${nVisibles} ${nVisibles === 1 ? 'móvil' : 'móviles'}`}
            </DialogPrimitive.Close>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
