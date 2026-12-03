import { useEffect } from 'react'
import type { Componente } from '@/shared/api/client'
import { ContextMenuItem, ContextMenuSeparator } from '@/shared/ui/context-menu'

type Props = {
  c: Componente
  /** Lo que da cada rol (1.3.0, roles que se suman): TECNICO solicita; LOGISTICA pide, edita stock y activa/desactiva;
   *  ADMIN ajusta el mínimo. */
  permisos: { solicitar: boolean; gestionar: boolean; ajustarMinimo: boolean }
  onPedir: (c: Componente) => void
  onEditarStock: (c: Componente) => void
  onAjustarMinimo: (c: Componente) => void
  onToggleActivo: (c: Componente) => void
  onSolicitar: (c: Componente) => void
  /** Aviso de menú abierto/cerrado: congela el sondeo (D4 del 3a). Estable entre renders. */
  onInteraccion: (abierto: boolean) => void
}

/** Calco del menú contextual de configurarTablaStock (:353-388): supertécnico sin «Ajustar mínimo», que desde la 0.9.5
 *  es solo del ADMIN; técnico solo «Solicitar pieza». "Desactivar"/"Activar" alterna con el estado de la fila. Desde la
 *  1.3.0 es la suma de lo que da cada rol: para técnico y supertécnico sale igual que antes; el ADMIN suma lo de LOGISTICA. */
export function MenuComponente({ c, permisos, onPedir, onEditarStock, onAjustarMinimo, onToggleActivo, onSolicitar, onInteraccion }: Props) {
  // Radix monta el contenido solo mientras el menú está abierto: montar/desmontar = abrir/cerrar.
  useEffect(() => {
    onInteraccion(true)
    return () => onInteraccion(false)
  }, [onInteraccion])
  const grupos = [
    permisos.gestionar && (
      <ContextMenuItem key="pedir" onSelect={() => onPedir(c)}>Pedir</ContextMenuItem>
    ),
    permisos.gestionar && (
      <ContextMenuItem key="editar" onSelect={() => onEditarStock(c)}>Editar stock</ContextMenuItem>
    ),
    permisos.gestionar && 'sep',
    permisos.gestionar && (
      <ContextMenuItem key="activo" onSelect={() => onToggleActivo(c)}>{c.activo ? 'Desactivar' : 'Activar'}</ContextMenuItem>
    ),
    permisos.gestionar && (permisos.solicitar || permisos.ajustarMinimo) && 'sep',
    permisos.solicitar && (
      <ContextMenuItem key="solicitar" onSelect={() => onSolicitar(c)}>Solicitar pieza</ContextMenuItem>
    ),
    permisos.ajustarMinimo && (
      <ContextMenuItem key="minimo" onSelect={() => onAjustarMinimo(c)}>Ajustar mínimo</ContextMenuItem>
    ),
  ].filter(Boolean)
  return <>{grupos.map((g, i) => (g === 'sep' ? <ContextMenuSeparator key={`sep-${i}`} /> : g))}</>
}

