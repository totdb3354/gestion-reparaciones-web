import { Dialog as DialogPrimitive } from 'radix-ui'
import type { ReparacionResumen, Tecnico } from '@/shared/api/client'
import { cn } from '@/shared/lib/utils'
import { HojaInferior } from '@/shared/ui/HojaInferior'
import { useCargaTecnicos } from '../api'
import { CLASE_TEXTO_NIVEL, CLASES_PASTILLA_AUSENTE, formatearPct, nivelCarga, pctTotal, separarAusentes, TEXTO_NO_VIENEN_HOY } from '../carga'

/** Hoja de técnicos del móvil: el desplegable de la celda Técnico, a pantalla de dedo. Los activos, cada uno con su % de Pedidos (como
 *  la lista de «Asignar trabajos»), y el actual marcado. Elegir otro reasigna (quien la monta lo hace con «Deshacer»). Se monta solo
 *  abierta: así la carga se pide al abrirla.
 *  1.19.1: quien hoy no viene va abajo, tras «No vienen hoy», atenuado y con «Ausente» en vez del %, como en el panel de carga
 *  (la misma regla, `separarAusentes`). Se le puede elegir igual: el panel dice «se le puede asignar a mano». Sin carga todavía,
 *  todos juntos, como antes. */
export function HojaTecnicos({ fila, tecnicos, onElegir, onCerrar }: { fila: ReparacionResumen; tecnicos: Tecnico[]; onElegir: (idTec: number) => void; onCerrar: () => void }) {
  const { data: carga } = useCargaTecnicos(true)
  const idsAusentes = new Set(separarAusentes(carga?.pedidos ?? []).ausentes.map((f) => f.idTec))
  const presentes = tecnicos.filter((t) => !idsAusentes.has(t.idTec))
  const ausentes = tecnicos.filter((t) => idsAusentes.has(t.idTec))

  function boton(t: Tecnico, ausente: boolean) {
    const f = carga?.pedidos.find((x) => x.idTec === t.idTec)
    const pct = f && !ausente ? pctTotal(f) : null
    const actual = t.idTec === fila.idTec
    return (
      <li key={t.idTec}>
        <button type="button" aria-current={actual || undefined} aria-label={ausente ? `${t.nombre}, no viene hoy` : undefined}
          onClick={() => { onCerrar(); if (!actual) onElegir(t.idTec) }}
          className={cn('flex min-h-12 w-full cursor-pointer items-center gap-2 border-b border-pill-bg px-1 text-left text-[15px] text-azul-medio active:bg-seleccion-suave', actual && 'font-bold', ausente && 'opacity-55')}>
          <span className="flex-1 truncate">{t.nombre}</span>
          {ausente && <span className={CLASES_PASTILLA_AUSENTE}>Ausente</span>}
          {pct !== null && <span className={cn('text-[13px] font-bold', CLASE_TEXTO_NIVEL[nivelCarga(pct)])}>{formatearPct(pct)}</span>}
          {actual && <span aria-hidden className="text-azul-medio">✓</span>}
        </button>
      </li>
    )
  }

  return (
    <HojaInferior abierta onCerrar={onCerrar} titulo={`Técnico de ${fila.imei}`} pie={
      <DialogPrimitive.Close className="h-11 flex-1 cursor-pointer rounded-lg border border-borde-input bg-superficie text-[14px] font-semibold text-azul-medio">Cancelar</DialogPrimitive.Close>
    }>
      <ul>
        {presentes.map((t) => boton(t, false))}
        {ausentes.length > 0 && (
          // Separador, como el del panel: no es un botón y no se toca.
          <li className="flex items-center gap-2 px-1 pt-2 pb-0.5">
            <span className="text-[10px] font-semibold tracking-wide text-azul-gris uppercase">{TEXTO_NO_VIENEN_HOY}</span>
            <span aria-hidden className="h-px flex-1 bg-carga-pista" />
          </li>
        )}
        {ausentes.map((t) => boton(t, true))}
      </ul>
    </HojaInferior>
  )
}
