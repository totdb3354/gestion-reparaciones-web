import { cn } from '@/shared/lib/utils'
import { CLASES_PILDORA } from '@/shared/ui/pildora'
import { CLASES_PANTALLA_ROTA, TEXTO_PANTALLA_ROTA, type PantallaRota } from '../lib/pantallaRota'

/** Etiqueta «P.rota glass» / «P.rota taller» con la forma de las otras de la fila («Urgente», «Llegó…») y color propio (lila).
 *  Sin marca no pinta nada. */
export function EtiquetaPantallaRota({ pantallaRota, className }: { pantallaRota: PantallaRota | null | undefined; className?: string }) {
  if (!pantallaRota) return null
  return <span data-testid="etiqueta-pantalla-rota" className={cn(CLASES_PILDORA, CLASES_PANTALLA_ROTA, className)}>{TEXTO_PANTALLA_ROTA[pantallaRota]}</span>
}
