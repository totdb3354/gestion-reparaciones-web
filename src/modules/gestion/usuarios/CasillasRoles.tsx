import { useId } from 'react'
import { cn } from '@/shared/lib/utils'
import { ETIQUETA_ROL, motivoIncompatible, ROLES_PANTALLA, type RolPantalla } from './validacion'

type Props = {
  valor: readonly RolPantalla[]
  onCambio: (roles: RolPantalla[]) => void
  deshabilitado?: boolean
  /** Nombre accesible del grupo («Roles del nuevo usuario», «Roles»). */
  etiqueta: string
  className?: string
}

/** Casillas de los roles que se marcan en la pantalla (1.4.0): Técnico, Logística y Rendimiento. Controlado; el resultado sale en el
 *  orden de ROLES_PANTALLA. Marcar las dos es lo que antes era el supertécnico (sin atajo, D3).
 *  Técnico y Rendimiento se excluyen: la otra casilla queda desactivada con el motivo. */
export function CasillasRoles({ valor, onCambio, deshabilitado, etiqueta, className }: Props) {
  const idBase = useId()
  function cambiar(rol: RolPantalla, marcado: boolean) {
    const s = new Set(valor)
    if (marcado) s.add(rol)
    else s.delete(rol)
    onCambio(ROLES_PANTALLA.filter((r) => s.has(r)))
  }
  return (
    <div role="group" aria-label={etiqueta} className={cn('flex flex-wrap items-center gap-x-4 gap-y-1', className)}>
      {ROLES_PANTALLA.map((rol) => {
        const id = `${idBase}-${rol}`
        const motivo = motivoIncompatible(rol, valor)
        const bloqueada = motivo !== null && !valor.includes(rol)
        return (
          <label
            key={rol}
            htmlFor={id}
            title={motivo ?? undefined}
            className={cn('flex cursor-pointer items-center gap-1.5 text-[13px] font-semibold text-azul-medio select-none', bloqueada && 'cursor-not-allowed opacity-50')}
          >
            <input
              id={id}
              type="checkbox"
              checked={valor.includes(rol)}
              disabled={deshabilitado || bloqueada}
              onChange={(e) => cambiar(rol, e.target.checked)}
              className="size-4 cursor-pointer accent-azul-noche"
            />
            {ETIQUETA_ROL[rol]}
          </label>
        )
      })}
    </div>
  )
}
