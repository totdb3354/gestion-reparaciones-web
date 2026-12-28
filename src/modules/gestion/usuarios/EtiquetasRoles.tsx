import { cn } from '@/shared/lib/utils'
import { ETIQUETA_ROL, rolesDePantalla, type RolPantalla } from './validacion'

const COLOR: Record<RolPantalla, string> = {
  TECNICO: 'bg-blue-100 text-blue-800',
  LOGISTICA: 'bg-amber-100 text-amber-800',
  RENDIMIENTO: 'bg-violet-100 text-violet-800',
}

/** Una etiqueta por rol (1.4.0), en el orden de la pantalla. Sin roles, un guion. */
export function EtiquetasRoles({ roles }: { roles: readonly string[] }) {
  const lista = rolesDePantalla(roles)
  if (lista.length === 0) return <span className="text-azul-gris">—</span>
  return (
    <span className="inline-flex flex-wrap gap-1">
      {lista.map((r) => (
        <span key={r} className={cn('inline-block rounded-[10px] px-2.5 py-[2px] text-[11px] font-bold', COLOR[r])}>
          {ETIQUETA_ROL[r]}
        </span>
      ))}
    </span>
  )
}
