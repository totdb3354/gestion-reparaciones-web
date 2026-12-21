import { Dialog as DialogPrimitive } from 'radix-ui'
import type { ReparacionResumen, Tecnico } from '@/shared/api/client'
import { cn } from '@/shared/lib/utils'
import { HojaInferior } from '@/shared/ui/HojaInferior'
import { useCargaTecnicos } from '../api'
import { CLASE_TEXTO_NIVEL, formatearPct, nivelCarga, pctTotal } from '../carga'

/** Hoja de técnicos del móvil: el desplegable de la celda Técnico, a pantalla de dedo. Los activos, cada uno con su % de Pedidos (como
 *  la lista de «Asignar trabajos»), y el actual marcado. Elegir otro reasigna (quien la monta lo hace con «Deshacer»). Se monta solo
 *  abierta: así la carga se pide al abrirla. */
export function HojaTecnicos({ fila, tecnicos, onElegir, onCerrar }: { fila: ReparacionResumen; tecnicos: Tecnico[]; onElegir: (idTec: number) => void; onCerrar: () => void }) {
  const { data: carga } = useCargaTecnicos(true)
  return (
    <HojaInferior abierta onCerrar={onCerrar} titulo={`Técnico de ${fila.imei}`} pie={
      <DialogPrimitive.Close className="h-11 flex-1 cursor-pointer rounded-lg border border-borde-input bg-superficie text-[14px] font-semibold text-azul-medio">Cancelar</DialogPrimitive.Close>
    }>
      <ul>
        {tecnicos.map((t) => {
          const f = carga?.pedidos.find((x) => x.idTec === t.idTec)
          const pct = f ? pctTotal(f) : null
          const actual = t.idTec === fila.idTec
          return (
            <li key={t.idTec}>
              <button type="button" aria-current={actual || undefined}
                onClick={() => { onCerrar(); if (!actual) onElegir(t.idTec) }}
                className={cn('flex min-h-12 w-full cursor-pointer items-center gap-2 border-b border-pill-bg px-1 text-left text-[15px] text-azul-medio active:bg-seleccion-suave', actual && 'font-bold')}>
                <span className="flex-1 truncate">{t.nombre}</span>
                {pct !== null && <span className={cn('text-[13px] font-bold', CLASE_TEXTO_NIVEL[nivelCarga(pct)])}>{formatearPct(pct)}</span>}
                {actual && <span aria-hidden className="text-azul-medio">✓</span>}
              </button>
            </li>
          )
        })}
      </ul>
    </HojaInferior>
  )
}
