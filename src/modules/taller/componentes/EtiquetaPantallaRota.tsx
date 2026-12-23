import { cn } from '@/shared/lib/utils'
import { CLASES_PILDORA } from '@/shared/ui/pildora'
import { CLASES_PANTALLA_ROTA, TEXTO_PANTALLA_ROTA, type PantallaRota } from '../lib/pantallaRota'

/** Etiqueta «Pantalla rota · en glass / al abrir» con el estilo de las otras de la fila («Urgente», «Llegó…»). Sin marca no pinta
 *  nada. Se parte en dos líneas si no cabe (columna Estado de 100 px, tarjeta del móvil). */
export function EtiquetaPantallaRota({ pantallaRota, className }: { pantallaRota: PantallaRota | null | undefined; className?: string }) {
  if (!pantallaRota) return null
  return <span data-testid="etiqueta-pantalla-rota" className={cn(CLASES_PILDORA, CLASES_PANTALLA_ROTA, className)}>{TEXTO_PANTALLA_ROTA[pantallaRota]}</span>
}
