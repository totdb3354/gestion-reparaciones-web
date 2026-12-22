import type { LucideIcon } from 'lucide-react'

/** Entrada de la columna lateral (SubNav). Vive en shared desde el sub-proyecto 4a porque la usan taller y almacén, y un
 *  módulo no importa de otro. `end`: NavLink solo activo en la ruta exacta. `icono` (0.9.10): va delante del nombre y es
 *  lo único que se ve con la columna plegada. */
export type Enlace = {
  to: string
  label: string
  icono: LucideIcon
  badge?: 'pendientes' | 'asignaciones'
  end?: boolean
  /** Rutas (con sus hijas) bajo `to` en las que el enlace no sale activo: allí se pinta como si tuviera `end`. Para
   *  «Rendimiento» (/estadisticas, con sus pestañas /estadisticas/dia…), que no debe encenderse en /estadisticas/rendimiento. */
  excepto?: string[]
}

/** Grupos de la columna lateral (0.9.14, spec «Navegación por grupos»): una cabecera plegable y sus pestañas. */
export type IdGrupoNav = 'reparaciones' | 'stock' | 'telefonos' | 'estadisticas' | 'clientes' | 'gestion'
export type GrupoNav = { id: IdGrupoNav; titulo: string; enlaces: Enlace[] }
