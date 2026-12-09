import { useEffect, useState } from 'react'
import { NoEncontradoError } from '@/shared/api/errors'
import { formatear } from '@/shared/lib/fechas'
import { cn } from '@/shared/lib/utils'
import { useFichaIncidencia, useIncidencias } from '../api'
import { ColumnaDos, ColumnaTres, ColumnaUno } from './ColumnasFicha'
import { Pildora } from './fichaPartes'
import { ESTADOS, ESTADO_ATASCADA } from './textos'

const CLAVE_GRANDE = 'incidencias.fichaGrande'
const BTN = 'h-[30px] cursor-pointer rounded-lg border border-borde-input bg-superficie px-3 text-[12px] font-semibold text-azul-noche hover:bg-badge-neutro-bg'

function leerGrande(): boolean {
  try { return localStorage.getItem(CLAVE_GRANDE) === '1' } catch { return false }
}

/** Escape cierra el panel (lo comparten la ficha y la comprobación). */
export function useCerrarConEscape(activo: boolean, onCerrar: () => void) {
  useEffect(() => {
    if (!activo) return
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar() }
    document.addEventListener('keydown', f)
    return () => document.removeEventListener('keydown', f)
  }, [activo, onCerrar])
}

/** La ficha de una incidencia (solo lectura): panel lateral o «Ver en grande», con tres columnas. */
export function FichaIncidencia({ id, onCerrar }: { id: number; onCerrar: () => void }) {
  const { data: ficha, error, isError, isPending } = useFichaIncidencia(id)
  const { data: lista } = useIncidencias()
  const [grande, setGrande] = useState(leerGrande)
  const [notas, setNotas] = useState(false)
  useCerrarConEscape(true, onCerrar)

  const cambiarGrande = () => {
    const n = !grande
    setGrande(n)
    try { localStorage.setItem(CLAVE_GRANDE, n ? '1' : '0') } catch { /* sin almacenamiento: solo esta vez */ }
  }
  const fechaDatos = lista?.espejo.fechaDatos ? `datos del ${formatear(lista.espejo.fechaDatos, 'dd/MM')} a las ${formatear(lista.espejo.fechaDatos, 'HH:mm')}` : 'sin fecha de datos'
  const r = ficha?.resumen

  return (
    <aside
      aria-label="Ficha de la incidencia"
      className={cn('fixed z-30 flex flex-col bg-superficie shadow-[-10px_0_40px_rgba(0,0,0,.18)]', grande ? 'inset-x-[60px] top-[110px] bottom-[30px] rounded-[14px]' : 'top-[92px] right-0 bottom-0 w-[520px] max-w-full')}
    >
      <header className="relative flex flex-wrap items-center gap-2.5 border-b border-form-fila-brd px-5 py-3.5">
        {r && (
          <>
            <h2 className="font-mono text-[17px] font-bold text-azul-medio">{r.numero}</h2>
            <span className="rounded-[10px] bg-badge-neutro-bg px-2.5 py-0.5 text-[11px] font-bold text-azul-noche">{r.atascada ? ESTADO_ATASCADA : (ESTADOS[r.estado] ?? r.estado)}</span>
            {r.avisoTarde && <Pildora rojo>{r.avisoTarde}</Pildora>}
            {r.fueraDeGarantia && <Pildora rojo>Fuera de garantía</Pildora>}
            {(!r.pedido || r.pedido === 'PROF') && <Pildora rojo>Sin venta</Pildora>}
            {ficha.yaVino.length > 0 && <Pildora rojo>Ya vino {ficha.yaVino.length} {ficha.yaVino.length === 1 ? 'vez' : 'veces'}</Pildora>}
            {r.atascada && <Pildora rojo>Sin revisar</Pildora>}
          </>
        )}
        <span className="ml-auto flex gap-1.5">
          {ficha && <button type="button" className={BTN} aria-expanded={notas} onClick={() => setNotas((v) => !v)}>Notas ({ficha.notas.length})</button>}
          <button type="button" className={BTN} onClick={cambiarGrande}>{grande ? 'Ver en panel' : 'Ver en grande'}</button>
          <button type="button" className={BTN} aria-label="Cerrar" onClick={onCerrar}>✕</button>
        </span>
        {ficha && notas && (
          <div className="absolute top-[52px] right-5 z-10 w-[340px] rounded-[10px] border border-borde-input bg-superficie px-3 py-2.5 text-[12px] shadow-lg">
            {ficha.notas.length === 0 && <span className="text-texto-sub">Sin notas.</span>}
            {ficha.notas.map((n, i) => (
              <div key={i} className="border-t border-form-fila-brd py-1.5 first:border-t-0">
                <div className="text-[11px] text-azul-gris">{formatear(n.fecha, 'dd/MM/yyyy HH:mm')} · {n.quien?.texto}</div>
                {n.texto}
              </div>
            ))}
          </div>
        )}
      </header>
      {isPending && <p className="p-5 text-[12px] text-texto-sub">Cargando…</p>}
      {isError && <p className="p-5 text-[13px] text-texto-error">{error instanceof NoEncontradoError ? 'Esa incidencia no existe.' : 'No se pudo cargar la ficha.'}</p>}
      {ficha && (
        <div className={cn('grid flex-1 gap-4 overflow-auto px-5 pt-3.5 pb-8', grande ? 'grid-cols-3' : 'grid-cols-1')}>
          <ColumnaUno f={ficha} fechaDatos={fechaDatos} motivos={lista?.motivos ?? {}} />
          <ColumnaDos f={ficha} motivos={lista?.motivos ?? {}} />
          <ColumnaTres f={ficha} />
        </div>
      )}
    </aside>
  )
}
