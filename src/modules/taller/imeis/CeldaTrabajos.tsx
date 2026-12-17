import { cn } from '@/shared/lib/utils'
import { useAlerta } from '@/shared/ui/AlertaProvider'
import { CREMA_EN_FILA_SELECCIONADA } from '@/shared/ui/DataTable'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip'
import {
  cabeceraTrabajo, piezasResumen, piezasTrabajo, resumenTipos, textoDesglose, textoPieza, trabajosDe, type GrupoImei,
} from '../lib/grupoImei'

/** 1.10.0 (spec 2026-12-15-imeis-componentes): la celda «Trabajos» del maestro. Arriba el recuento; debajo, en gris pequeño,
 *  las piezas de las reparaciones (la reutilizada y «sin piezas» en cursiva; sin reparaciones, sin segunda línea). Al pasar
 *  el ratón, el desglose por trabajo; al pulsar (también en el móvil, donde no hay tooltip), la ventana de texto con
 *  «Copiar», como Observación. El provider va en la celda: la tabla no tiene uno y así la celda vale sola. */
export function CeldaTrabajos({ grupo }: { grupo: GrupoImei }) {
  const { mostrarTexto } = useAlerta()
  const piezas = piezasResumen(grupo)
  return (
    <TooltipProvider delayDuration={400} disableHoverableContent>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            // Radix abre el tooltip en cualquier foco sin puntero pulsado; al cerrar la ventana «Trabajos de …», AlertaProvider
            // devuelve el foco por código y el tooltip salía solo. Solo se abre con el foco de teclado (:focus-visible).
            onFocus={(e) => {
              let teclado: boolean
              try {
                teclado = e.currentTarget.matches(':focus-visible')
              } catch {
                teclado = false
              }
              if (!teclado) e.preventDefault()
            }}
            onClick={() => mostrarTexto(`Trabajos de ${grupo.imei}`, textoDesglose(grupo))}
            className="flex w-full min-w-0 cursor-pointer flex-col text-left"
          >
            {/* Interlineado fijo: 14 + 12 = 26 px, no más que las dos líneas de Fechas (26,25), para que la fila siga en 44 px
                (con leading-tight eran 28 y la fila crecía a 45). */}
            <span className="truncate leading-[14px]">{resumenTipos(grupo)}</span>
            {grupo.countRep > 0 && (
              <span data-testid="piezas-trabajos" className={cn('truncate text-[10.5px] leading-[12px] text-azul-gris', CREMA_EN_FILA_SELECCIONADA)}>
                {piezas.length === 0 ? (
                  <span className="italic">sin piezas</span>
                ) : (
                  piezas.map((p, i) => (
                    <span key={`${p.tipo}|${p.reutilizada}`}>
                      {i > 0 && ', '}
                      <span className={p.reutilizada ? 'italic' : undefined}>{textoPieza(p)}</span>
                    </span>
                  ))
                )}
              </span>
            )}
          </button>
        </TooltipTrigger>
        {/* sideOffset 8 (como la columna lateral): con 0, la flecha monta sobre la segunda línea, tapa el puntero y el
            pointerleave que provoca cierra el tooltip nada más abrirse. */}
        <TooltipContent side="bottom" align="start" sideOffset={8} className="max-w-[380px] text-left leading-snug">
          {trabajosDe(grupo).map((t) => (
            <div key={t.idRep}>
              <div className="whitespace-nowrap">{cabeceraTrabajo(t)}</div>
              {t.tipo === 'REPARACION' && <div className="pl-3 opacity-80">{piezasTrabajo(t)}</div>}
            </div>
          ))}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
