import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { ControlDatos } from '@/shared/api/client'
import { cn } from '@/shared/lib/utils'
import { BotonSecundario } from '@/shared/ui/Botones'

/** Piezas de las pestañas de Estadísticas (1.14.0), con el aspecto de la herramienta «Calidad del taller» (prototipo del
 *  19/12/2026). Los colores son las variables `--est-*` de estadisticas.css. */

export const CLASE_COLOR: Record<'bueno' | 'malo', string> = {
  bueno: 'bg-(--est-good)',
  malo: 'bg-(--est-bad)',
}

/** «Todo el grupo», «Todo el taller», «Media del grupo»: en negrita y con la raya gruesa encima. */
export const FILA_MEDIA = 'font-bold [&>td]:border-t-2 [&>td]:border-t-(--est-ink)'

/** Botón redondo pequeño («Ver en Datos y método»), como los del HTML. */
export const CLASE_BOTON_LNK =
  'inline-flex min-h-[34px] items-center rounded-full border border-(--est-rule) bg-(--est-panel) px-3 text-[13.5px] text-(--est-ink) hover:bg-(--est-ink) hover:text-(--est-paper)'

/** Título grande de cada pestaña («Equipo», «Martes 15 de diciembre»). */
export function TituloPestana({ children }: { children: ReactNode }) {
  return <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[32px] leading-[1.1] font-extrabold tracking-[-.02em] max-md:text-[26px]">{children}</div>
}

/** Lo que explica la pestaña, debajo de su título. */
export function Entradilla({ children }: { children: ReactNode }) {
  return <p className="-mt-1.5 max-w-[72ch] text-(--est-slate)">{children}</p>
}

/** Desplegable con la raya gruesa encima («Evolución por técnico», glosario). */
export function Desplegable({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <details className="mt-[22px] border-t-2 border-(--est-ink)">
      <summary className="my-3.5 cursor-pointer text-[17px] font-bold">{titulo}</summary>
      {children}
    </details>
  )
}

export function Titulo({ children }: { children: ReactNode }) {
  return <h2 className="mt-[22px] text-[19px] font-bold">{children}</h2>
}

export function Nota({ children }: { children: ReactNode }) {
  return <p className="max-w-[90ch] text-[13px] text-(--est-slate)">{children}</p>
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="rounded-lg bg-(--est-panel) p-[18px] text-(--est-slate)">{children}</p>
}

/** Fallo al cargar una pestaña: su aviso con «Reintentar» (spec §9.3), sin el diálogo general. */
export function ErrorCarga({ children, onReintentar }: { children: ReactNode; onReintentar: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-(--est-bad) px-3.5 py-3">
      <span>{children}</span>
      <BotonSecundario onClick={onReintentar}>Reintentar</BotonSecundario>
    </div>
  )
}

export function Pill({ children, tono = 'gris' }: { children: ReactNode; tono?: 'gris' | 'hoy' | 'rojo' }) {
  const t = { gris: 'bg-(--est-rule)', hoy: 'bg-(--est-good) font-semibold', rojo: 'bg-(--est-bad)' }[tono]
  return <span className={cn('ml-1.5 inline-block rounded-full px-2 py-0.5 align-middle text-xs leading-normal font-normal tracking-normal whitespace-nowrap text-(--est-ink)', t)}>{children}</span>
}

export function Aviso({ tono = 'ambar', children }: { tono?: 'ambar' | 'rojo'; children: ReactNode }) {
  return (
    <div role="note" className={cn('max-w-[90ch] rounded-lg',
      tono === 'rojo' ? 'bg-(--est-bad) px-3.5 py-3' : 'border-l-[5px] border-(--est-amber) bg-(--est-panel) px-3.5 py-2.5 text-sm')}>{children}</div>
  )
}

/** Los controles en REVISAR (spec §4.2 punto 2), en una línea como en el HTML: cuántos son y el botón a Datos y método,
 *  donde está el detalle de cada uno. */
export function Revisar({ controles }: { controles: ControlDatos[] }) {
  const n = controles.length
  if (!n) return null
  return (
    <Aviso tono="rojo">
      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
        <span>Hay <b>{n === 1 ? '1 dato' : `${n} datos`} a revisar</b> antes de sacar conclusiones.</span>
        <Link to="/estadisticas/metodo" className={CLASE_BOTON_LNK}>Ver en Datos y método</Link>
      </span>
    </Aviso>
  )
}

export function Tarjeta({ titulo, grande, cuenta, comparaciones }: { titulo: string; grande: ReactNode; cuenta?: ReactNode; comparaciones: [string, string][] }) {
  return (
    <section aria-label={titulo} className="rounded-lg border-l-[5px] border-(--est-rule) bg-(--est-panel) px-4 py-3.5">
      <h3 className="text-[13.5px] font-medium text-(--est-slate)">{titulo}</h3>
      <div className="my-1 flex flex-col text-[30px] leading-[1.1] font-extrabold tabular-nums">
        {grande}
        {cuenta && <small className="mt-1 text-[13px] leading-snug font-normal text-(--est-slate)">{cuenta}</small>}
      </div>
      {comparaciones.length > 0 && (
        <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-px pt-1.5 text-[13px]">
          {comparaciones.map(([k, v]) => (
            <div key={k} className="contents"><dt className="text-(--est-slate)">{k}</dt><dd className="text-right font-semibold tabular-nums">{v}</dd></div>
          ))}
        </dl>
      )}
    </section>
  )
}

export function Tarjetas({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-[repeat(auto-fit,minmax(235px,1fr))] gap-3 max-md:grid-cols-1">{children}</div>
}

export function Tabla({ cabeceras, children, etiqueta }: { cabeceras: string[]; children: ReactNode; etiqueta?: string }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-(--est-rule) bg-(--est-panel)">
      <table aria-label={etiqueta} className="w-full border-collapse text-sm">
        <thead>
          <tr>{cabeceras.map((c, i) => (
            <th key={c} scope="col" className={cn('border-b border-(--est-rule) bg-(--est-paper) px-2.5 py-2 align-bottom text-[12.5px] font-semibold whitespace-nowrap text-(--est-slate)', i === 0 ? 'text-left' : 'text-right')}>{c}</th>
          ))}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

export function FilaGrupo({ columnas, children }: { columnas: number; children: ReactNode }) {
  return <tr><td colSpan={columnas} className="border-b border-(--est-rule) bg-(--est-paper) px-2.5 pt-4 pb-2 text-left text-[13px] font-bold tracking-[.04em] text-(--est-slate) uppercase">{children}</td></tr>
}

export function Celda({ children, className }: { children: ReactNode; className?: string }) {
  return <td className={cn('border-b border-(--est-rule) px-2.5 py-2 text-left whitespace-nowrap', className)}>{children}</td>
}

export function CeldaNum({ children, className }: { children: ReactNode; className?: string }) {
  return <td className={cn('border-b border-(--est-rule) px-2.5 py-2 text-right whitespace-nowrap tabular-nums', className)}>{children}</td>
}
