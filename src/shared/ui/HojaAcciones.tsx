import { Dialog as DialogPrimitive } from 'radix-ui'
import { cn } from '@/shared/lib/utils'

export type OpcionHoja = { clave: string; texto: string; peligro?: boolean }

type Props = { abierta: boolean; titulo: string; subtitulo?: string; opciones: OpcionHoja[]; onElegir: (clave: string) => void; onCerrar: () => void; devolverFocoA?: HTMLElement | null }

/** Hoja de acciones que sube desde abajo (1.9.0, móvil): el «⋯» de las tarjetas. Opciones grandes (≥ 48 px) para el dedo.
 *  Se cierra al elegir, al tocar fuera, con Escape o con «Cancelar». Es un `Dialog` de Radix: el resto de la página queda
 *  inerte mientras está abierta, y su fondo lleva `data-slot="dialog-overlay"` como las ventanas (el panel de carga se queda
 *  debajo). Sin `Trigger` de Radix, al cerrar el foco no sabe adónde volver: `devolverFocoA` es el botón que la abrió. Común: la reutilizan las pantallas que se adapten después. */
export function HojaAcciones({ abierta, titulo, subtitulo, opciones, onElegir, onCerrar, devolverFocoA }: Props) {
  return (
    <DialogPrimitive.Root open={abierta} onOpenChange={(v) => { if (!v) onCerrar() }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay data-slot="dialog-overlay" className="fixed inset-0 z-50 bg-black/45" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(e) => { if (devolverFocoA) { e.preventDefault(); devolverFocoA.focus() } }}
          className="fixed inset-x-0 bottom-0 z-50 max-h-[75dvh] overflow-y-auto rounded-t-2xl bg-superficie pt-2 pb-4 shadow-lg"
        >
          <div aria-hidden className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-pill-borde" />
          <div className="border-b border-pill-bg px-[18px] pt-1 pb-2.5">
            <DialogPrimitive.Title className="text-[15px] font-bold text-azul-noche">{titulo}</DialogPrimitive.Title>
            {subtitulo && <p className="mt-0.5 text-[12px] text-azul-gris">{subtitulo}</p>}
          </div>
          <ul>
            {opciones.map((o) => (
              <li key={o.clave}>
                <button
                  type="button"
                  onClick={() => { onCerrar(); onElegir(o.clave) }}
                  className={cn('block min-h-12 w-full cursor-pointer border-b border-pill-bg px-[18px] py-3.5 text-left text-[15px] text-azul-medio active:bg-seleccion-suave', o.peligro && 'text-texto-error')}
                >
                  {o.texto}
                </button>
              </li>
            ))}
          </ul>
          <DialogPrimitive.Close className="block min-h-12 w-full cursor-pointer py-3.5 text-center text-[15px] text-azul-gris">Cancelar</DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
