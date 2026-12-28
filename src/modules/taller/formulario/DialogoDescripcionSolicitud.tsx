import { useLayoutEffect, useRef, useState } from 'react'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogTitle } from '@/shared/ui/dialog'

type Props = { abierto: boolean; inicial: string; onGuardar: (descripcion: string) => void; onCancelarSolicitud: () => void; onCancelar: () => void }

/** Diálogo "Editar descripción de solicitud" (440 px) de una solicitud LOCAL aún sin enviar. No tiene cabecera visible: el título
 *  va en sr-only para que el diálogo tenga nombre accesible; en el móvil hay además una cabecera fija con título
 *  y ✕. Tres botones, en este orden: "Guardar descripción" (ámbar),
 *  "Cancelar solicitud" (rojo) y "Cancelar" (cierra sin cambios). */
export function DialogoDescripcionSolicitud({ abierto, inicial, onGuardar, onCancelarSolicitud, onCancelar }: Props) {
  const [texto, setTexto] = useState(inicial)
  const cuadro = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- precarga la descripción actual cada vez que se abre
    if (abierto) setTexto(inicial)
  }, [abierto, inicial])
  const claseBoton = 'h-auto w-full rounded py-2 text-[12px] text-superficie max-md:min-h-11'
  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && onCancelar()}>
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={false}
        className="max-w-[min(440px,calc(100%-2rem))] gap-2 bg-fondo-input p-4 max-md:flex max-md:flex-col"
        // El foco entra en el cuadro de texto: sin esto, en el móvil se quedaría en la ✕, que va antes.
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          cuadro.current?.focus({ preventScroll: true })
        }}
      >
        <DialogTitle className="sr-only">Editar descripción de solicitud</DialogTitle>
        {/* Solo en el móvil (1.20.1): título a la vista y ✕ de 44 px, fijos arriba. El nombre accesible sigue siendo el DialogTitle.
            `-top-4` y no `top-0`: el tope de un `sticky` se cuenta desde dentro del `p-4` de la ventana. */}
        <div className="sticky -top-4 z-10 -mx-4 -mt-4 flex shrink-0 items-center gap-2 border-b border-fila-sep bg-fondo-input py-1 pr-1 pl-4 md:hidden">
          <span aria-hidden="true" className="min-w-0 flex-1 text-[14px] font-bold text-azul-medio">Descripción de la solicitud</span>
          <DialogClose asChild>
            <button type="button" aria-label="Cerrar" className="size-11 shrink-0 cursor-pointer text-[20px] leading-none font-bold text-azul-gris">✕</button>
          </DialogClose>
        </div>
        <textarea
          ref={cuadro}
          aria-label="Descripción de la pieza"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Describe la pieza que necesitas (opcional)..."
          rows={4}
          className="w-full resize-none rounded border border-gris-borde bg-superficie p-2 text-[13px] max-md:shrink-0 max-md:text-[16px]"
        />
        <Button onClick={() => onGuardar(texto.trim())} className={`${claseBoton} bg-ambar hover:bg-ambar/90`}>Guardar descripción</Button>
        <Button onClick={onCancelarSolicitud} className={`${claseBoton} bg-rojo-cancelar hover:bg-rojo-cancelar/90`}>Cancelar solicitud</Button>
        <DialogFooter>
          <Button variant="outline" className="max-md:min-h-11" onClick={onCancelar}>Cancelar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
