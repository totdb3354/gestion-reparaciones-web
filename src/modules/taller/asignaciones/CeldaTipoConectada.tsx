import type { ReparacionResumen } from '@/shared/api/client'
import { TIPO_TRABAJO, tipoDe } from '@/shared/lib/tipoTrabajo'
import { ComboNavy } from '@/shared/ui/ComboNavy'
import { motivoNoCambiaTipo, type TipoCambiable } from './cambioTipo'
import { useCambiarTipoConDeshacer } from './escriturasConDeshacer'
import type { AccionReversible } from './useAccionConDeshacer'

/** Ancho del desplegable: el de la celda Técnico (columna 110 menos el padding de la celda). */
const ANCHO_COMBO = 96
const TIPOS: TipoCambiable[] = ['REPARACION', 'GLASS']

/**
 * 1.7.0 (spec 2026-12-14-cambiar-tipo-asignacion): la columna Tipo de Asignaciones como desplegable con la píldora del
 * tipo (decisión de Imad). Cambia al elegir, con el aviso con «Deshacer» de la página (D2), igual que el técnico. Si la
 * fila no puede cambiar, la otra opción sale apagada y el motivo debajo; el servidor lo vuelve a comprobar.
 * Solo para A… y AG…: el pulido y la solo lectura siguen con BadgeTipo (lo decide columnas.tsx).
 */
export function CeldaTipoConectada({ fila, ejecutar, onInteraccion, onCambiado }: {
  fila: ReparacionResumen
  ejecutar: (accion: AccionReversible) => void
  onInteraccion: (abierto: boolean) => void
  /** Tras un cambio que ha salido bien (y tras su Deshacer), con el ID que tiene ahora la asignación: la página la
   *  deja seleccionada y a la vista, porque el ID cambia y la fila se pierde de vista. */
  onCambiado?: (idNuevo: string) => void
}) {
  const cambiar = useCambiarTipoConDeshacer({ ejecutar, onCambiado })
  const actual = tipoDe(fila.idRep) as TipoCambiable
  const motivo = motivoNoCambiaTipo(fila)

  return (
    <div className="flex flex-col items-start gap-px">
      <ComboNavy
        valor={actual}
        opciones={TIPOS.map((t) => ({
          valor: t,
          etiqueta: TIPO_TRABAJO[t].etiqueta,
          clase: TIPO_TRABAJO[t].clases,
          apagada: t !== actual && motivo !== null,
        }))}
        onChange={(v) => cambiar(fila, v as TipoCambiable)}
        onOpenChange={onInteraccion}
        textoVacio={TIPO_TRABAJO[actual].etiqueta}
        ancho={ANCHO_COMBO}
        tamanoTexto={11}
        aspecto="tipo"
        pie={motivo ?? undefined}
        aria-label={`Tipo de ${fila.idRep}`}
      />
      {fila.esChasis && actual === 'REPARACION' && <span className="text-[10px] text-texto-sub">Chasis</span>}
    </div>
  )
}
