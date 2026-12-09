import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { IncidenciaFicha, IncidenciaMini } from '@/shared/api/client'
import { formatear } from '@/shared/lib/fechas'
import { cn } from '@/shared/lib/utils'
import { ESTADOS, SOLUCIONES } from './textos'

/** Una fecha sin hora (LocalDate, «2026-06-02»): se reordena, no se pasa por la zona horaria. */
export function dia(d: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d ?? '')
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}

export function Bloque({ titulo, children }: { titulo: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5 rounded-[10px] border border-form-fila-brd bg-fila-maestro-bg px-3 py-2.5">
      <h3 className="text-[12px] font-bold text-azul-medio">{titulo}</h3>
      {children}
    </section>
  )
}

/** Pares «etiqueta / valor»; los que vengan a null no se pintan. */
export function Pares({ filas }: { filas: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[110px_1fr] gap-x-2.5 gap-y-[3px] text-[12px]">
      {filas.filter(([, v]) => v != null && v !== false && v !== '').map(([k, v]) => (
        <div key={k} className="contents"><dt className="font-semibold text-azul-gris">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>
      ))}
    </dl>
  )
}

export const Sin = ({ children }: { children: ReactNode }) => <span className="text-texto-sub">{children}</span>

export function Pildora({ children, rojo, className }: { children: ReactNode; rojo?: boolean; className?: string }) {
  return (
    <span className={cn('mr-1 inline-block rounded-[10px] px-2 py-px text-[11px] font-semibold', rojo ? 'bg-badge-sin-stock-bg text-texto-error' : 'bg-badge-neutro-bg text-azul-gris', className)}>{children}</span>
  )
}

/** Enlace que cambia la ficha abierta (?inc=). */
export function NumeroInc({ id, children }: { id: number; children: ReactNode }) {
  return <Link to={`?inc=${id}`} className="font-bold text-texto-accion underline">{children}</Link>
}

type ReparadorVista = NonNullable<IncidenciaFicha['reparador']>

const ETIQUETA_TECNICO: Record<string, string> = { ERP: 'técnico del ERP', EXTERNO: 'taller externo', TEXTO: 'sin emparejar' }

export function Tecnico({ t }: { t: ReparadorVista | null }) {
  if (!t) return <>—</>
  return <>{t.texto} <Pildora rojo={t.tipo === 'TEXTO'}>{ETIQUETA_TECNICO[t.tipo] ?? t.tipo}</Pildora></>
}

/** Una línea de «Historial de este IMEI», «En la misma caja», «Otras abiertas»: número, texto y estado. */
export function FilaMini({ m, con }: { m: IncidenciaMini; con: 'motivo' | 'modelo' }) {
  const estado = ESTADOS[m.estado] ?? m.estado
  const detalle = con === 'motivo'
    ? `${formatear(m.creada, 'dd/MM/yyyy')} · ${estado}${m.solucion ? ` · ${SOLUCIONES[m.solucion] ?? m.solucion}` : ''}`
    : estado
  return (
    <li className="flex flex-wrap items-baseline gap-2 text-[12px]">
      <NumeroInc id={m.id}>{m.numero}</NumeroInc>
      {m.archivo && <Pildora>Excel antiguo</Pildora>}
      <span>{con === 'motivo' ? m.motivoTexto : m.modelo}</span>
      <span className="ml-auto whitespace-nowrap text-[11px] text-azul-gris">{detalle}</span>
    </li>
  )
}
