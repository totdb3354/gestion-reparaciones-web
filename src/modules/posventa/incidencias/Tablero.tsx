import type { IncidenciaResumen } from '@/shared/api/client'
import { parsearUtc } from '@/shared/lib/fechas'
import { cn } from '@/shared/lib/utils'
import { MarcaQuienToca } from './TablaIncidencias'
import { ESTADOS } from './textos'

const COLUMNAS = ['abierta', 'llegada', 'reparacion', 'pieza', 'cliente', 'devolver', 'enviada']
const DIA_MS = 86_400_000

function diasEnPaso(r: IncidenciaResumen, hoy: Date): number {
  const d = parsearUtc(r.estadoDesde)
  return d ? Math.max(0, Math.floor((hoy.getTime() - d.getTime()) / DIA_MS)) : 0
}

/** El tablero de 7 columnas, de «Abierta» a «Enviada de vuelta». Solo se mira: nada se arrastra. */
export function Tablero({ filas, hoy, seleccionada, onAbrir }: { filas: IncidenciaResumen[]; hoy: Date; seleccionada: number | null; onAbrir: (id: number) => void }) {
  return (
    <>
      <div className="grid grid-cols-[repeat(7,minmax(170px,1fr))] items-start gap-2.5 overflow-x-auto">
        {COLUMNAS.map((c) => {
          const tarjetas = filas.filter((r) => r.estado === c)
          return (
            <div key={c} className="rounded-[10px] bg-fila-maestro-bg p-2">
              <h3 className="mb-2 text-[12px] font-bold text-azul-medio">{ESTADOS[c]} <span className="font-normal text-texto-sub">{tarjetas.length}</span></h3>
              <div className="flex flex-col gap-2">
                {tarjetas.map((r) => (
                  <button
                    key={r.id} type="button" onClick={() => onAbrir(r.id)} title={r.avisoTarde ?? undefined} aria-pressed={seleccionada === r.id}
                    className={cn('flex cursor-pointer flex-col items-start gap-0.5 rounded-lg border-l-4 border-l-transparent bg-superficie p-2 text-left text-[12px] text-azul-noche shadow-sm',
                      r.avisoTarde && 'border-l-fila-urgente-brd', seleccionada === r.id && 'outline-2 outline-fila-selected-brd')}
                  >
                    <span className="font-bold text-azul-medio">{r.numero}</span>
                    <span>{r.modelo}</span>
                    <span className="text-[11px] text-texto-sub">{r.cliente}</span>
                    <span className={cn('text-[11px]', r.avisoTarde ? 'font-bold text-texto-error' : 'text-texto-sub')}>{diasEnPaso(r, hoy)} d en este paso</span>
                    <MarcaQuienToca quienToca={r.quienToca} />
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      <p className="mt-3 text-[11px] text-texto-sub">En la etapa 1 las tarjetas no se arrastran: se abre la ficha para mirar.</p>
    </>
  )
}
