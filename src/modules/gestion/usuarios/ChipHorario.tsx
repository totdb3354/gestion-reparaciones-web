import { Clock } from 'lucide-react'
import { useState, type PointerEvent } from 'react'
import type { UsuarioVista } from '@/shared/api/client'
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover'
import { HORAS_SEMANA_TALLER, NOMBRES_DIA, diasDeApi, etiquetaHorario, fmtFecha, fmtHora, fmtHoras, horasDia, horasSemana } from './horario'

/**
 * Etiqueta del horario propio bajo el nombre (1.11.0) con su tooltip (carga por puntos, spec 2026-12-17 §12.3): cada día con
 * sus horas, los que no trabaja y la semana frente a las 40 h del taller. Se abre al pasar el ratón, al enfocarla con el
 * teclado y al pulsarla (en el móvil, al tocarla); se cierra al irse el ratón, al perder el foco o al pulsar fuera.
 */
export function ChipHorario({ u }: { u: UsuarioVista }) {
  const [abierto, setAbierto] = useState(false)
  if (!u.horarioDias || !u.horarioDesde) return null
  const dias = diasDeApi(u.horarioDias)
  const libres = dias.flatMap((f, i) => (f ? [] : [NOMBRES_DIA[i].toLowerCase()]))
  const conRaton = (e: PointerEvent) => e.pointerType === 'mouse'
  return (
    <Popover open={abierto} onOpenChange={setAbierto}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Horario propio: ${etiquetaHorario(dias)}`}
          onPointerEnter={(e) => { if (conRaton(e)) setAbierto(true) }}
          onPointerLeave={(e) => { if (conRaton(e)) setAbierto(false) }}
          onFocus={() => setAbierto(true)}
          onBlur={() => setAbierto(false)}
          // Pulsar abre siempre (no alterna): el foco o el ratón ya lo habrán abierto y alternar lo cerraría.
          onClick={(e) => { e.preventDefault(); setAbierto(true) }}
          className="inline-flex cursor-help items-center gap-1 rounded-full bg-[#d5f3ef] px-2 text-[10.5px] font-bold whitespace-nowrap text-[#0f766e]"
        >
          <Clock aria-hidden className="size-[11px]" />{etiquetaHorario(dias)}
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-auto max-w-[min(320px,calc(100vw-2rem))] p-3 text-[12px]"
        // El foco se queda en la etiqueta: si pasara al tooltip, la etiqueta lo perdería y el tooltip se cerraría.
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <p className="mb-1 font-bold">{`Horario propio desde el ${fmtFecha(u.horarioDesde)}`}</p>
        {dias.map((f, i) => f && <p key={i}>{`${NOMBRES_DIA[i]}: ${fmtHora(f.entrada)}–${fmtHora(f.salida)} · ${fmtHoras(horasDia(f))}`}</p>)}
        {libres.length > 0 && <p>{`No trabaja: ${libres.join(', ')}`}</p>}
        <p className="mt-1 text-azul-gris">{`Semana: ${fmtHoras(horasSemana(dias))} (el taller, ${fmtHoras(HORAS_SEMANA_TALLER)})`}</p>
      </PopoverContent>
    </Popover>
  )
}
