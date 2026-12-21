import type { ReactNode } from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'

type Props = { abierta: boolean; onCerrar: () => void; titulo: string; children: ReactNode; pie?: ReactNode }

/** Hoja que sube desde abajo con título, cuerpo que desplaza y pie fijo (móvil): el marco de las hojas «Filtros» de Stock (1.15.0) y de
 *  Pedidos. Es un `Dialog` de Radix, como `HojaAcciones`: el resto queda inerte y su fondo lleva `data-slot="dialog-overlay"`. Un
 *  `DialogPrimitive.Close` dentro del pie la cierra. */
export function HojaInferior({ abierta, onCerrar, titulo, children, pie }: Props) {
  return (
    <DialogPrimitive.Root open={abierta} onOpenChange={(v) => { if (!v) onCerrar() }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay data-slot="dialog-overlay" className="fixed inset-0 z-50 bg-black/45" />
        <DialogPrimitive.Content aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-2xl bg-superficie shadow-lg">
          <div aria-hidden className="mx-auto mt-2 mb-1 h-1.5 w-10 shrink-0 rounded-full bg-pill-borde" />
          <DialogPrimitive.Title className="shrink-0 border-b border-pill-bg px-[18px] pt-1 pb-2.5 text-[15px] font-bold text-azul-noche">{titulo}</DialogPrimitive.Title>
          <div className="min-h-0 flex-1 overflow-y-auto px-[18px] py-3">{children}</div>
          {pie && <div className="flex shrink-0 gap-2 border-t border-pill-bg px-[18px] py-3">{pie}</div>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
