import { Clock } from 'lucide-react'
import type { FilaCarga } from '@/shared/api/client'
import { cn } from '@/shared/lib/utils'
import { anchoBarra, CLASE_BARRA_NIVEL, CLASE_TEXTO_NIVEL, formatearPct, lineaJornada, nivelCarga, pctTotal, lineasPuntos, TOOLTIP_AUSENTE, textoDesglose, textoPuntos, textoSinJornada, type Alcance } from '../carga'
import { horaCorta } from './salida'

/** Segunda línea del tooltip: la fila es pulsable y no hay otra pista visual que lo diga. */
const PISTA_CLICK = 'Click: ver sus asignaciones'

/**
 * Una fila del panel de carga (spec 3a §11, en el ancho del panel de la 0.9.20): nombre + las dos barras en la misma escala
 * + las cifras, todo dentro de un botón (la fila entera es pulsable y enfocable; sin `onElegir`, un div que no se pulsa).
 * Como la de la ventana de antes, con el nombre en 72 px (antes 110) y las cifras en 58 px (antes 140). El porcentaje va en
 * su propio <span>: así se puede leer solo, sin el punto del alcance. Con RENDIMIENTO, «hechos / 100 %» en gris (spec
 * 2026-12-17 §12.1); en el móvil no sale (§12.4).
 * 1.20.0: con salida marcada hoy, «hasta 18:00» bajo el nombre (para todos). Con `onSalida`, a la derecha y fuera del botón
 * de la fila, el reloj «Salida de hoy»; quien no viene o no trabaja hoy deja su hueco vacío, para que las columnas cuadren.
 * Sin `onSalida` la fila es la de siempre.
 */
export function FilaTecnico({ fila, alcance, onElegir, onSalida }: { fila: FilaCarga; alcance: Alcance; onElegir?: () => void; onSalida?: () => void }) {
  const total = pctTotal(fila)
  const nivel = nivelCarga(total)
  const puntos = textoPuntos(fila)
  const nombre = fila.salidaHoy && !fila.ausente ? (
    <span className="flex w-[100px] shrink-0 flex-col">
      <span className="truncate text-[13px] font-bold text-azul-medio">{fila.nombre}</span>
      <span className="text-[10.5px] font-bold whitespace-nowrap text-azul-noche">{`hasta ${horaCorta(fila.salidaHoy)}`}</span>
    </span>
  ) : <span className="w-[100px] shrink-0 truncate text-[13px] font-bold text-azul-medio">{fila.nombre}</span>
  // Hoy no viene: sin barras ni cifras, solo la etiqueta, en la misma caja de ancho para que las columnas cuadren.
  const contenidoAusente = (
    <>
      {nombre}
      <span className="flex-1 text-[12px] text-azul-gris italic">No viene hoy</span>
      <span className={cn('flex shrink-0 justify-end', puntos ? 'w-[96px] max-md:w-[58px]' : 'w-[58px]')}>
        <span className="rounded-full bg-[#fde4d3] px-2 text-[10.5px] font-bold whitespace-nowrap text-[#9a3412]">Ausente</span>
      </span>
    </>
  )
  const contenido = fila.ausente ? contenidoAusente : (
    <>
      {nombre}
      {/* Las dos barras comparten carril y escala: cuando la verde alcanza a la de arriba, el día está hecho. */}
      <span className="flex flex-1 flex-col gap-[3px]">
        <span className="block h-[10px] rounded bg-carga-pista">
          <span className={cn('block h-full rounded', CLASE_BARRA_NIVEL[nivel])} style={{ width: `${anchoBarra(total, fila.sinJornada)}%` }} />
        </span>
        <span className="block h-[5px] rounded bg-carga-pista">
          <span className="block h-full rounded bg-verde-ok" style={{ width: `${anchoBarra(fila.pctHecho, fila.sinJornada)}%` }} />
        </span>
      </span>
      <span className={cn('flex shrink-0 flex-col items-end', puntos ? 'w-[96px] max-md:w-[58px]' : 'w-[58px]')}>
        <span className={cn('flex items-center gap-1 text-[12px] font-bold', fila.sinJornada ? 'text-azul-medio' : CLASE_TEXTO_NIVEL[nivel])}>
          <span aria-hidden className={cn('text-[10px]', alcance === 'pedidos' ? 'text-carga-pedidos' : 'text-carga-total')}>●</span>
          {fila.sinJornada ? '—' : <span>{formatearPct(total)}</span>}
        </span>
        {fila.sinJornada ? (
          <span className="text-[9px] text-texto-sub">{textoSinJornada(fila)}</span>
        ) : (
          <span className="text-[10px] font-bold text-recibido-text">✓ {formatearPct(fila.pctHecho)}</span>
        )}
        {!fila.sinJornada && puntos && <span className="text-[10px] text-texto-sub max-md:hidden">{puntos}</span>}
      </span>
    </>
  )
  const titulo = (fila.ausente
    ? [TOOLTIP_AUSENTE, onElegir ? PISTA_CLICK : null]
    : [textoDesglose(fila, alcance), lineaJornada(fila), ...lineasPuntos(fila), onElegir ? PISTA_CLICK : null]
  ).filter(Boolean).join('\n')
  const atenuada = fila.ausente ? 'opacity-55' : ''
  const filaBase = !onElegir ? (
    <div title={titulo} className={cn('flex w-full items-center gap-2 rounded px-1 py-1 text-left', atenuada)}>
      {contenido}
    </div>
  ) : (
    <button
      type="button"
      onClick={onElegir}
      title={titulo}
      className={cn('flex w-full cursor-pointer items-center gap-2 rounded px-1 py-1 text-left hover:bg-seleccion-suave', atenuada)}
    >
      {contenido}
    </button>
  )
  if (!onSalida) return filaBase
  return (
    <div className="flex w-full items-center gap-1">
      <div className="min-w-0 flex-1">{filaBase}</div>
      {fila.ausente || fila.sinJornada ? <span aria-hidden className="w-6 shrink-0 max-md:w-11" /> : (
        <button
          type="button"
          onClick={onSalida}
          aria-label={`Salida de hoy de ${fila.nombre}`}
          title="Salida de hoy"
          className={cn('inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded border border-transparent text-azul-gris hover:border-pill-borde hover:bg-seleccion-suave max-md:size-11',
            fila.salidaHoy && 'bg-seleccion-suave text-azul-noche')}
        >
          <Clock aria-hidden className="size-[15px]" />
        </button>
      )}
    </div>
  )
}
