import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { ControlDatos } from '@/shared/api/client'
import { cn } from '@/shared/lib/utils'
import { BotonSecundario } from '@/shared/ui/Botones'

/** Piezas de las pestañas de Estadísticas (1.12.0), con el aspecto del prototipo aprobado. */

export const CLASE_COLOR: Record<'bueno' | 'malo', string> = {
  bueno: 'bg-[#d8f0dc] font-bold text-[#2f7d3b]',
  malo: 'bg-[#fde3e1] font-bold text-[#b42318]',
}

export function Titulo({ children }: { children: ReactNode }) {
  return <h2 className="mt-3.5 text-sm font-bold text-azul-medio">{children}</h2>
}

export function Nota({ children }: { children: ReactNode }) {
  return <p className="text-xs leading-relaxed text-azul-gris">{children}</p>
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-borde-input bg-white p-4 text-sm text-azul-gris">{children}</p>
}

/** Fallo al cargar una pestaña: su aviso con «Reintentar» (spec §9.3), sin el diálogo general. */
export function ErrorCarga({ children, onReintentar }: { children: ReactNode; onReintentar: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-borde-input bg-white p-4 text-sm text-texto-error">
      <span>{children}</span>
      <BotonSecundario onClick={onReintentar}>Reintentar</BotonSecundario>
    </div>
  )
}

export function Pill({ children, tono = 'gris' }: { children: ReactNode; tono?: 'gris' | 'hoy' | 'rojo' }) {
  const t = { gris: 'bg-[#eef1f6] text-azul-gris', hoy: 'bg-[#d5f3ef] text-[#0f766e]', rojo: 'bg-[#fde3e1] text-[#b42318]' }[tono]
  return <span className={cn('ml-1.5 inline-block rounded-full px-2 py-px align-[1px] text-[10.5px] font-bold whitespace-nowrap', t)}>{children}</span>
}

export function Aviso({ tono = 'ambar', children }: { tono?: 'ambar' | 'rojo'; children: ReactNode }) {
  return (
    <div role="note" className={cn('rounded-lg px-3 py-2 text-[12.5px] leading-relaxed',
      tono === 'rojo' ? 'bg-[#fde3e1] text-[#b42318]' : 'bg-[#fdf3d7] text-[#8a5a00]')}>{children}</div>
  )
}

/** Los controles en REVISAR, con enlace a Datos y método (spec §4.2 punto 2). */
export function Revisar({ controles }: { controles: ControlDatos[] }) {
  if (!controles.length) return null
  return (
    <Aviso tono="rojo">
      <b>Datos a revisar:</b> {controles.map((c) => `${c.control.toLowerCase()}: ${c.detalle}`).join(' · ')}{' '}
      <Link to="/estadisticas/metodo" className="underline">Ver en Datos y método</Link>
    </Aviso>
  )
}

export function Tarjeta({ titulo, grande, cuenta, comparaciones }: { titulo: string; grande: ReactNode; cuenta?: ReactNode; comparaciones: [string, string][] }) {
  return (
    <section aria-label={titulo} className="flex flex-col gap-1.5 rounded-xl border border-borde-input bg-white px-4 py-3.5">
      <h3 className="text-xs font-bold text-azul-gris">{titulo}</h3>
      <div className="flex flex-col text-[26px] font-bold text-azul-medio tabular-nums">
        {grande}
        {cuenta && <small className="mt-0.5 text-[11.5px] font-normal text-azul-gris">{cuenta}</small>}
      </div>
      {comparaciones.length > 0 && (
        <dl className="grid grid-cols-[1fr_auto] gap-x-2.5 gap-y-0.5 border-t border-borde-input pt-1.5 text-xs">
          {comparaciones.map(([k, v]) => (
            <div key={k} className="contents"><dt className="text-azul-gris">{k}</dt><dd className="text-right font-bold tabular-nums">{v}</dd></div>
          ))}
        </dl>
      )}
    </section>
  )
}

export function Tarjetas({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3 max-md:grid-cols-1">{children}</div>
}

export function Tabla({ cabeceras, children, etiqueta }: { cabeceras: string[]; children: ReactNode; etiqueta?: string }) {
  return (
    <div className="overflow-x-auto rounded-lg">
      <table aria-label={etiqueta} className="w-full border-collapse bg-white text-[13px]">
        <thead>
          <tr>{cabeceras.map((c, i) => (
            <th key={c} scope="col" className={cn('bg-azul-noche px-2.5 py-2 text-xs font-semibold whitespace-nowrap text-white', i === 0 ? 'text-left' : 'text-right')}>{c}</th>
          ))}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

export function FilaGrupo({ columnas, children }: { columnas: number; children: ReactNode }) {
  return <tr><td colSpan={columnas} className="border-t border-borde-input bg-[#eef1f6] px-2.5 py-1.5 text-left font-bold text-azul-medio">{children}</td></tr>
}

export function Celda({ children, className }: { children: ReactNode; className?: string }) {
  return <td className={cn('border-t border-borde-input px-2.5 py-1.5 text-left whitespace-nowrap', className)}>{children}</td>
}

export function CeldaNum({ children, className }: { children: ReactNode; className?: string }) {
  return <td className={cn('border-t border-borde-input px-2.5 py-1.5 text-right whitespace-nowrap tabular-nums', className)}>{children}</td>
}
