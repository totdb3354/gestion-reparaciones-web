import { useId } from 'react'
import { cn } from '@/shared/lib/utils'
import { ETIQUETA_ROL, ROLES_PANTALLA, type RolPantalla } from './validacion'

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
 *  Los tres roles se pueden marcar juntos (un técnico también puede tener Rendimiento). */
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
        return (
          <label
            key={rol}
            htmlFor={id}
            className={cn('flex cursor-pointer items-center gap-1.5 text-[13px] font-semibold text-azul-medio select-none')}
          >
            <input
              id={id}
              type="checkbox"
              checked={valor.includes(rol)}
              disabled={deshabilitado}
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
