import { Fragment } from 'react'
import type { FilaCarga, TareaHecha } from '@/shared/api/client'
import { cabeceraBurbuja, lineasPendiente, lineasPie, type Alcance } from '../carga'

/** Pista de la fila pulsable (LOGÍSTICA): pulsarla lleva a sus asignaciones. */
const PISTA_CLICK = 'Click: ver sus asignaciones'

/**
 * Lo de dentro de la burbuja de una fila del panel de carga (1.20.0, spec 2026-12-28-salida-del-dia §8.2, prototipo
 * `htmlBurbuja`): cabecera con el alcance y sus dos %, «Hecho hoy» por pieza o tarea (del servidor), «Pendiente» por tipo de
 * asignación y, bajo una raya, la jornada y los puntos si vienen. El ausente y el que no trabaja hoy, sin secciones. Va
 * dentro del TooltipContent de FilaTecnico, que pone el fondo, el ancho y la flecha.
 */
export function BurbujaFila({ fila, alcance, conPista }: { fila: FilaCarga; alcance: Alcance; conPista: boolean }) {
  const pie = lineasPie(fila)
  const conSecciones = !fila.ausente && !fila.sinJornada
  return (
    <>
      <div className="flex justify-between gap-3.5 font-bold">
        <span>{fila.nombre}</span>
        <span className="font-normal opacity-80">{cabeceraBurbuja(fila, alcance)}</span>
      </div>
      {conSecciones && (
        <>
          <Seccion titulo="Hecho hoy" lineas={fila.hechoPorTarea} vacio="nada todavía" />
          <Seccion titulo="Pendiente" lineas={lineasPendiente(fila.pendiente)} vacio="nada asignado" />
        </>
      )}
      {pie.length > 0 && (
        <div className="mt-1.5 border-t border-background/20 pt-1.5">
          {pie.map((l) => (
            <div key={l} className="opacity-90">{l}</div>
          ))}
        </div>
      )}
      {conPista && <div className="mt-1.5 text-[11px] opacity-60">{PISTA_CLICK}</div>}
    </>
  )
}

/** Un título de sección y sus líneas: la cantidad en su columna, en negrita y a la derecha; al lado, la etiqueta y su
 *  detalle más suave. `lineas` null (o sin el campo, con un servidor de antes): no se pudo contar (D12). */
function Seccion({ titulo, lineas, vacio }: { titulo: string; lineas: TareaHecha[] | null | undefined; vacio: string }) {
  return (
    <>
      <div className="mt-[7px] text-[10.5px] font-bold tracking-[.05em] uppercase opacity-65">{titulo}</div>
      {!lineas ? (
        <div className="pl-1 italic opacity-70">no se pudo contar ahora</div>
      ) : lineas.length === 0 ? (
        <div className="pl-1 italic opacity-70">{vacio}</div>
      ) : (
        <div className="mt-0.5 grid grid-cols-[auto_1fr] gap-x-2 gap-y-px pl-1">
          {lineas.map((l) => (
            <Fragment key={l.tarea}>
              <b className="text-right tabular-nums">{l.cantidad}</b>
              <span>
                {l.tarea}
                {l.detalle && <span className="opacity-70"> · {l.detalle}</span>}
              </span>
            </Fragment>
          ))}
        </div>
      )}
    </>
  )
}
