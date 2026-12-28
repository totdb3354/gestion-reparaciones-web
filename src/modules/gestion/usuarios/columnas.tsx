import type { ColumnDef } from '@tanstack/react-table'
import { CalendarX, Clock, KeyRound, UserCog } from 'lucide-react'
import type { UsuarioVista } from '@/shared/api/client'
import { ComboNavy } from '@/shared/ui/ComboNavy'
import { chipAusencia } from './ausencias'
import { BadgeEstadoUsuario } from './BadgeEstadoUsuario'
import { ChipHorario } from './ChipHorario'
import { EtiquetasRoles } from './EtiquetasRoles'
import { TOOLTIP_ACTIVAR, TOOLTIP_DESACTIVAR, TOOLTIP_HORARIO, TOOLTIP_RESTABLECER, TOOLTIP_ROLES } from './textos'
import { ETIQUETA_GRUPO, GRUPOS, type Grupo } from './validacion'

/** prefWidth de RegisterView.fxml :105-109, con la columna Roles (1.4.0) en el hueco de la de Rol. La de acciones es la
 *  última: absorbe el sobrante (CONSTRAINED_RESIZE_POLICY_FLEX_LAST_COLUMN), con `ajuste="ultima"` desde la 0.8.0. */
export const ANCHOS_USUARIOS = { nombre: 160, usuario: 130, roles: 170, grupo: 110, estado: 90, acciones: 160 } as const

/** Ancho del desplegable de Grupo: la columna (110) menos el padding de la celda, como el de Técnico en Asignaciones. */
const ANCHO_COMBO_GRUPO = 96

type Acciones = {
  onCambiarRoles: (u: UsuarioVista) => void
  onHorario: (u: UsuarioVista) => void
  /** El grupo del técnico, Taller o Apoyo: el único sitio donde se cambia (solo el administrador). */
  onCambiarGrupo: (u: UsuarioVista, grupo: Grupo) => void
  onToggle: (u: UsuarioVista) => void
  onEliminar: (u: UsuarioVista) => void
  /** Contraseña temporal: solo el administrador la entrega (spec sp7b §5.4); null deja la fila sin ese botón. */
  onRestablecer: ((u: UsuarioVista) => void) | null
  /** RENDIMIENTO sin ADMIN (carga por puntos, spec 2026-12-17 §9.2): solo el reloj de los técnicos; nada en el resto. */
  soloHorario?: boolean
}

/** Columnas de «Usuarios registrados» (antes «Técnicos registrados», RegisterController.configurarTabla :97-186). Roles:
 *  una etiqueta por rol. Acciones: «Cambiar roles» (1.4.0), el candado transparente de 18 px (abierto = tiene acceso) con
 *  tooltip, la papelera de 22 px sin tooltip (el historial se comprueba al pulsar) y la llave de la contraseña temporal,
 *  que solo ve el administrador. El clic también selecciona la fila, como en el JavaFX. */
export function columnasUsuarios({ onCambiarRoles, onHorario, onCambiarGrupo, onToggle, onEliminar, onRestablecer, soloHorario }: Acciones): ColumnDef<UsuarioVista>[] {
  return [
    {
      id: 'nombre', header: 'Nombre', size: ANCHOS_USUARIOS.nombre, accessorFn: (u) => u.nombre,
      cell: ({ row }) => {
        const u = row.original
        const conHorario = Boolean(u.horarioDias && u.horarioDesde)
        const ausencia = chipAusencia(u)
        if (!conHorario && ausencia === null) return u.nombre
        // Bajo el nombre, el horario propio (con su tooltip) y los días que no viene (carga por puntos, §12.3).
        return (
          <span className="flex flex-col items-start gap-0.5">
            <span>{u.nombre}</span>
            <span className="flex flex-wrap gap-1">
              {conHorario && <ChipHorario u={u} />}
              {ausencia !== null && (
                <span title={u.ausenteHoy ? undefined : 'Próximos días que no viene'}
                  className="inline-flex items-center gap-1 rounded-full bg-[#fde4d3] px-2 text-[10.5px] font-bold whitespace-nowrap text-[#9a3412]">
                  <CalendarX aria-hidden className="size-[11px]" />{ausencia}
                </span>
              )}
            </span>
          </span>
        )
      },
    },
    { id: 'usuario', header: 'Usuario', size: ANCHOS_USUARIOS.usuario, accessorFn: (u) => u.nombreUsuario },
    { id: 'roles', header: 'Roles', size: ANCHOS_USUARIOS.roles, cell: ({ row }) => <EtiquetasRoles roles={row.original.roles} /> },
    {
      id: 'grupo',
      header: 'Grupo',
      size: ANCHOS_USUARIOS.grupo,
      cell: ({ row }) => {
        const u = row.original
        if (u.idTec == null || u.papelEstadistica == null) return <span className="text-texto-sub">sin rol Técnico</span>
        // RENDIMIENTO sin ADMIN lo ve pero no lo cambia (el PUT es solo del admin, spec §9.3).
        if (soloHorario) return ETIQUETA_GRUPO[u.papelEstadistica]
        return (
          <ComboNavy
            valor={u.papelEstadistica}
            opciones={GRUPOS.map((g) => ({ valor: g, etiqueta: ETIQUETA_GRUPO[g] }))}
            onChange={(g) => onCambiarGrupo(u, g as Grupo)}
            textoVacio={ETIQUETA_GRUPO[u.papelEstadistica]}
            ancho={ANCHO_COMBO_GRUPO}
            tamanoTexto={11}
            aria-label={`Grupo de ${u.nombre}`}
          />
        )
      },
    },
    { id: 'estado', header: 'Estado', size: ANCHOS_USUARIOS.estado, cell: ({ row }) => <BadgeEstadoUsuario activo={row.original.activo} /> },
    {
      id: 'acciones',
      header: '',
      size: ANCHOS_USUARIOS.acciones,
      cell: ({ row }) => {
        const u = row.original
        const tooltip = u.activo ? TOOLTIP_DESACTIVAR : TOOLTIP_ACTIVAR
        const reloj = u.roles.includes('TECNICO') && (
          <button type="button" aria-label={TOOLTIP_HORARIO} title={TOOLTIP_HORARIO} onClick={() => onHorario(u)} className="shrink-0 cursor-pointer px-1.5 py-1">
            <Clock aria-hidden className="size-[18px] text-azul-gris" />
          </button>
        )
        if (soloHorario) return <div className="flex items-center justify-center gap-1">{reloj}</div>
        return (
          <div className="flex items-center justify-center gap-1">
            <button type="button" aria-label={TOOLTIP_ROLES} title={TOOLTIP_ROLES} onClick={() => onCambiarRoles(u)} className="shrink-0 cursor-pointer px-1.5 py-1">
              <UserCog aria-hidden className="size-[18px] text-azul-gris" />
            </button>
            {reloj || <span aria-hidden className="inline-block w-[30px] shrink-0" />}
            <button type="button" aria-label={tooltip} title={tooltip} onClick={() => onToggle(u)} className="shrink-0 cursor-pointer px-1.5 py-1">
              <img src={u.activo ? '/Unlock.png' : '/Lock.png'} alt="" className="h-[18px] w-[18px]" />
            </button>
            <button type="button" aria-label="Eliminar" onClick={() => onEliminar(u)} className="shrink-0 cursor-pointer">
              <img src="/borrar.png" alt="" className="h-[22px] w-[22px]" />
            </button>
            {onRestablecer !== null && (
              <button
                type="button"
                aria-label={TOOLTIP_RESTABLECER}
                title={TOOLTIP_RESTABLECER}
                onClick={() => onRestablecer(u)}
                className="shrink-0 cursor-pointer px-1.5 py-1"
              >
                <KeyRound aria-hidden className="size-[18px] text-azul-gris" />
              </button>
            )}
          </div>
        )
      },
    },
  ]
}
