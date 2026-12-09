import type { IncidenciaResumen } from '@/shared/api/client'
import { formatear } from '@/shared/lib/fechas'
import { cn } from '@/shared/lib/utils'
import { AVISO, ESTADOS, ESTADO_ATASCADA, TEXTO_SOLO_LECTURA } from './textos'
import { pasosRecorrido } from './vista'

const MARCAS: Record<string, { texto: string; clases: string }> = {
  TOCA: { texto: 'Te toca', clases: 'bg-badge-pendiente-bg text-badge-pendiente-text' },
  CLIENTE: { texto: 'Cliente', clases: 'bg-entrega-bg text-entrega-text' },
  PIEZA: { texto: 'Pieza', clases: 'bg-pieza-bg text-pieza-text' },
}

const esFinal = (r: IncidenciaResumen) => r.estado === 'enviada' || r.estado === 'cerrada'

/** «Te toca», «Cliente» o «Pieza»; nada si espera a otro o ya terminó. */
export function MarcaQuienToca({ quienToca }: { quienToca: string | null }) {
  const m = quienToca ? MARCAS[quienToca] : undefined
  return m ? <span className={cn('inline-block rounded-[10px] px-2.5 py-0.5 text-[11px] font-bold', m.clases)}>{m.texto}</span> : null
}

function Recorrido({ r }: { r: IncidenciaResumen }) {
  return (
    <span className="inline-flex gap-[3px]" title="Abierta · En camino · Ha llegado · Solución · De vuelta">
      {pasosRecorrido(r).map((h, i) => <span key={i} className={cn('h-1.5 w-4 rounded-sm', h ? 'bg-azul-medio' : 'bg-fila-sep')} />)}
    </span>
  )
}

const SUB = 'text-[11px] font-normal text-texto-sub'
const CABECERAS = ['Nº', 'Entró', 'Cliente', 'Equipo', 'Qué le pasa', 'Recorrido', 'Abierta', '']

function Fila({ r, motivos, seleccionada, onAbrir }: { r: IncidenciaResumen; motivos: Record<string, string>; seleccionada: boolean; onAbrir: (id: number) => void }) {
  const final = esFinal(r)
  return (
    <tr
      tabIndex={0} aria-selected={seleccionada} onClick={() => onAbrir(r.id)}
      onKeyDown={(e) => { if (e.key === 'Enter') onAbrir(r.id) }}
      className={cn('cursor-pointer border-b border-fila-sep align-top hover:bg-fila-maestro-bg', seleccionada && 'bg-seleccion-suave outline-2 -outline-offset-2 outline-fila-selected-brd')}
    >
      <td className="px-2.5 py-2"><div className="font-bold text-azul-medio">{r.numero}</div><div className={SUB}>{r.caja}</div></td>
      <td className="px-2.5 py-2">{formatear(r.creada, 'dd/MM/yyyy')}<div className={SUB}>{r.aviso ? (AVISO[r.aviso] ?? r.aviso) : ''}</div></td>
      <td className="px-2.5 py-2">{r.cliente}<div className={SUB}>{r.pedidosCliente} pedidos</div></td>
      <td className="px-2.5 py-2">{r.modelo}<div className={SUB}>{[r.imei ? `…${r.imei.slice(-4)}` : null, r.pedido].filter(Boolean).join(' · ')}</div></td>
      <td className="px-2.5 py-2">
        <div className="flex flex-wrap gap-1">
          {r.motivos.map((m) => <span key={m} className="rounded-[10px] bg-badge-neutro-bg px-2 py-px text-[11px] font-bold text-azul-gris">{motivos[m] ?? m}</span>)}
        </div>
        <div className={SUB}>{r.motivoTexto}</div>
      </td>
      <td className="px-2.5 py-2">
        <span className="text-[12px] font-bold text-azul-noche">{r.atascada ? ESTADO_ATASCADA : (ESTADOS[r.estado] ?? r.estado)}</span>
        <div className="mt-1"><Recorrido r={r} /></div>
      </td>
      <td className={cn('px-2.5 py-2', r.avisoTarde && 'font-bold text-texto-error')} title={r.avisoTarde ?? undefined}>
        <span>{final ? `Tardó ${r.dias} d` : `${r.dias} d`}</span>
        {r.avisoTarde && <div className="text-[11px] font-normal text-texto-error">{r.avisoTarde}</div>}
      </td>
      <td className="px-2.5 py-2"><MarcaQuienToca quienToca={r.quienToca} /><div className={SUB}>{TEXTO_SOLO_LECTURA}</div></td>
    </tr>
  )
}

/** Una tabla de incidencias (en «Por hacer», una por sección). Pulsar una fila abre su ficha. */
export function TablaIncidencias({ filas, motivos, seleccionada, onAbrir }: { filas: IncidenciaResumen[]; motivos: Record<string, string>; seleccionada: number | null; onAbrir: (id: number) => void }) {
  if (filas.length === 0) return <p className="py-6 text-center text-[13px] text-texto-vacio">Nada por aquí.</p>
  return (
    <table className="w-full border-collapse overflow-hidden rounded-[10px] bg-superficie text-left text-[12px] text-azul-noche">
      <thead>
        <tr className="bg-form-cabecera-bg text-[11px] font-bold text-azul-medio">{CABECERAS.map((c, i) => <th key={i} className="px-2.5 py-1.5">{c}</th>)}</tr>
      </thead>
      <tbody>{filas.map((r) => <Fila key={r.id} r={r} motivos={motivos} seleccionada={seleccionada === r.id} onAbrir={onAbrir} />)}</tbody>
    </table>
  )
}
