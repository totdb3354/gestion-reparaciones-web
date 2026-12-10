import { cn } from '@/shared/lib/utils'
import { useContadorIncidencias } from './api'

/** Badge de «Incidencias»: incidencias con aviso. Mismo aspecto que BadgePendientes (BadgeLateral de taller; copiado
 *  porque un módulo no importa de otro): oculto a 0 o sin dato, tope 99+, rojo (como el resto de contadores de avisos) en los demás y blanco con el número rojo sobre el enlace activo.
 *  `compacto`: columna plegada. */
export function BadgeIncidencias({ activo, compacto = false }: { activo: boolean; compacto?: boolean }) {
  const { data } = useContadorIncidencias(true)
  const total = data?.avisos
  if (!total || total <= 0) return null
  return (
    <span
      className={cn(
        'inline-block rounded-lg text-center font-bold',
        compacto ? 'absolute top-px right-[3px] min-w-[13px] px-1 text-[8.5px]' : 'ml-2 min-w-[14px] px-[5px] py-px text-[9px]',
        activo ? 'bg-superficie text-rojo-accion' : 'bg-rojo-accion text-superficie',
      )}
    >
      {total > 99 ? '99+' : String(total)}
    </span>
  )
}
