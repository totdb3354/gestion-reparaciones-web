import { formatear } from '@/shared/lib/fechas'
import { cn } from '@/shared/lib/utils'
import { BotonSecundario } from '@/shared/ui/Botones'
import { useImportacionesIncidencias, useIncidencias } from '../api'
import { Bloque, NumeroInc, Sin } from './fichaPartes'
import { ESTADOS } from './textos'
import { useCerrarConEscape } from './useCerrarConEscape'

const RESULTADO: Record<string, { texto: string; clases: string }> = {
  OK: { texto: 'Aplicada', clases: 'text-azul-medio' },
  RECHAZADO: { texto: 'Rechazada', clases: 'text-texto-error' },
  ERROR: { texto: 'Error', clases: 'text-texto-error' },
  EN_CURSO: { texto: 'En curso', clases: 'text-azul-gris' },
}

const ETIQUETA: Record<string, string> = {
  tecnico: 'técnico', persona: 'persona', imei: 'IMEI', motivo: 'motivo', estado: 'estado', fecha: 'fecha', datos: 'datos', historial: 'historial',
}

/** 1.210 (es-ES no agrupa los de cuatro cifras, y aquí se comparan cifras con la app externa). */
const miles = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')

/** El panel «Comprobación»: qué se ha importado, cuántas hay por estado y lo que no se supo traducir. */
export function Comprobacion({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const { data, isError, refetch } = useImportacionesIncidencias(abierto)
  // El ejemplo de «no se pudo traducir» es el NÚMERO de la incidencia (R…): su id sale de la lista ya cargada.
  const { data: lista } = useIncidencias()
  const idPorNumero = new Map((lista?.incidencias ?? []).map((i) => [i.numero, i.id]))
  useCerrarConEscape(abierto, onCerrar)
  if (!abierto) return null
  const estados = data ? Object.entries(data.porEstado) : []
  return (
    <aside aria-label="Comprobación del espejo" className="fixed top-[92px] right-0 bottom-0 z-30 flex w-[520px] max-w-full flex-col bg-superficie shadow-[-10px_0_40px_rgba(0,0,0,.18)]">
      <header className="flex items-center gap-2.5 border-b border-form-fila-brd px-5 py-3.5">
        <h2 className="text-[17px] font-bold text-azul-medio">Comprobación del espejo</h2>
        <button type="button" aria-label="Cerrar" onClick={onCerrar} className="ml-auto h-[30px] cursor-pointer rounded-lg border border-borde-input bg-superficie px-3 text-[12px] font-semibold text-azul-noche hover:bg-badge-neutro-bg">✕</button>
      </header>
      {isError ? (
        <div className="flex items-center gap-3 p-5 text-[12px] text-texto-error">
          <span>No se pudo cargar la comprobación.</span>
          <BotonSecundario onClick={() => void refetch()}>Reintentar</BotonSecundario>
        </div>
      ) : !data ? <p className="p-5 text-[12px] text-texto-sub">Cargando…</p> : (
        <div className="flex flex-1 flex-col gap-3 overflow-auto px-5 pt-3.5 pb-8">
          <Bloque titulo="Últimas importaciones">
            <table className="w-full text-[12px]">
              <thead><tr className="text-left text-azul-gris"><th>Copia</th><th>Cuándo</th><th>Resultado</th><th className="text-right">Incidencias</th></tr></thead>
              <tbody>
                {data.ultimas.map((i) => {
                  const res = RESULTADO[i.resultado] ?? { texto: i.resultado, clases: '' }
                  return (
                    <tr key={i.id} className="align-top">
                      <td>{i.fichero}{i.motivo && <div className="text-[11px] text-texto-error">{i.motivo}</div>}</td>
                      <td>{formatear(i.inicio, 'dd/MM HH:mm') || formatear(`${i.fechaCopia}T00:00:00`, 'dd/MM')}</td>
                      <td className={cn('font-semibold', res.clases)}>{res.texto}</td>
                      <td className="text-right">{i.total != null ? miles(i.total) : '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </Bloque>
          <Bloque titulo="Por estado (última aplicada)">
            <p className="text-[11px] text-texto-sub">Compáralo con la app externa: lo que ves aquí es lo de las 02:00.</p>
            {estados.length === 0 ? <Sin>Todavía no hay ninguna copia aplicada.</Sin> : (
              <table className="w-full text-[12px]"><tbody>
                {estados.map(([e, n]) => <tr key={e}><td>{ESTADOS[e] ?? e}</td><td className="text-right">{miles(n)}</td></tr>)}
              </tbody></table>
            )}
          </Bloque>
          <Bloque titulo={`Lo que no se pudo traducir (${data.noTraducido.length})`}>
            {data.noTraducido.length === 0 ? <Sin>Nada sin traducir.</Sin> : <ul className="flex flex-col gap-1 text-[12px]">
              {data.noTraducido.map((n, i) => {
                const id = n.ejemplo ? idPorNumero.get(n.ejemplo) ?? null : null
                return (
                  <li key={i} className="flex flex-wrap items-baseline gap-1.5">
                    <span className="rounded-[10px] bg-badge-sin-stock-bg px-2 py-px text-[11px] font-semibold text-texto-error">{ETIQUETA[n.tipo] ?? n.tipo}</span>
                    <span>«{n.valor}»</span>
                    <span className="text-azul-gris">({n.cuantas})</span>
                    {n.ejemplo && (id != null ? <NumeroInc id={id}>{n.ejemplo}</NumeroInc> : <span className="text-azul-gris">{n.ejemplo}</span>)}
                  </li>
                )
              })}
            </ul>}
          </Bloque>
          <p className="text-[11px] text-texto-sub">Las firmas automáticas de la app externa no son personas: salen tal cual.</p>
        </div>
      )}
    </aside>
  )
}
