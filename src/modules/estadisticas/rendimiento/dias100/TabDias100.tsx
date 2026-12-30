import { useState } from 'react'
import { useDias100 } from '../api'
import { Calendario } from './Calendario'
import { Resumen } from './Resumen'
import './dias100.css'

/** Pestaña «Días al 100 %» (spec 2026-12-29-progreso-tecnicos §7). El resumen sale siempre de la consulta del mes actual; el calendario,
 *  del mes elegido: si ese falla, el resumen sigue y el calendario vuelve al actual. */
export function TabDias100() {
  const [mes, setMes] = useState<string | null>(null)
  const actual = useDias100(null)
  const elegido = useDias100(mes)
  if (!actual.data) {
    return actual.isError
      ? <p role="alert" className="text-[13px] text-texto-error">No se pudieron cargar los días al 100 %.</p>
      : <p className="text-[13px] text-azul-gris">Cargando…</p>
  }
  const { mesActual } = actual.data
  const elegir = (m: string) => {
    // El mismo mes solo se vuelve a elegir si falló.
    if (m === mes) void elegido.refetch()
    else setMes(m === mesActual ? null : m)
  }
  return (
    <div className="d100 flex flex-col gap-4">
      <Resumen datos={actual.data} />
      <Calendario datos={elegido.data ?? actual.data} onMes={elegir} cargando={elegido.isPlaceholderData} />
    </div>
  )
}
