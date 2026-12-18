import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'

type Props = {
  abierto: boolean
  lineas: string[]
  aviso: string
  guardando: boolean
  error: string | null
  onConfirmar: () => void
  onCancelar: () => void
}

/** «¿Guardar estos cambios?»: la lista de lo que cambia y lo que provoca. Un rechazo del servidor sale dentro y el diálogo sigue abierto. */
export function DialogoConfirmarCambios({ abierto, lineas, aviso, guardando, error, onConfirmar, onCancelar }: Props) {
  return (
    <Dialog open={abierto} onOpenChange={(o) => { if (!o) onCancelar() }}>
      <DialogContent className="max-w-[min(480px,calc(100%-2rem))] gap-3.5 p-6">
        <DialogHeader>
          <DialogTitle className="text-[16px] font-bold text-azul-medio">¿Guardar estos cambios?</DialogTitle>
          <DialogDescription className="sr-only">Lista de los cambios que se van a guardar</DialogDescription>
        </DialogHeader>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-[13px] text-azul-medio">
          {lineas.map((l) => <li key={l}>{l}</li>)}
        </ul>
        <p className="text-[12px] text-azul-gris">{aviso}</p>
        <p role="alert" className="min-h-4 text-[12px] font-semibold text-texto-error">{error ?? ''}</p>
        <DialogFooter className="gap-2.5">
          <Button variant="outline" className="h-auto rounded border-azul-gris bg-crema px-4 py-2 text-[12px] text-azul-gris shadow-none hover:bg-crema hover:text-azul-gris" onClick={onCancelar}>
            Cancelar
          </Button>
          <Button disabled={guardando} className="h-auto rounded bg-azul-noche px-5 py-2 text-[12px] font-bold text-crema hover:bg-azul-noche-hover disabled:opacity-50" onClick={onConfirmar}>
            Confirmar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
