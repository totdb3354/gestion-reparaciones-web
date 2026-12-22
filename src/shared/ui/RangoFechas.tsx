import { useId } from 'react'

type Props = { desde: string; hasta: string; onChange: (desde: string, hasta: string) => void }

// En el móvil (1.17.1), letra de 16 px (con menos, el iPhone amplía la página al tocar) y alto de dedo; 150 px para que la fecha
// y el calendario quepan con esa letra. En el ordenador, lo de siempre.
const CLASE = 'h-10 w-[130px] rounded-3xl border border-azul-noche bg-superficie px-3 text-[12px] text-azul-medio max-md:h-11 max-md:w-[150px] max-md:text-base'

/** Calco de "Desde:" / "Hasta:" con DatePicker: valores 'yyyy-MM-dd' o '' (sin filtro). */
export function RangoFechas({ desde, hasta, onChange }: Props) {
  const id = useId()
  return (
    <>
      <label htmlFor={`${id}-desde`} className="text-[12px] text-azul-medio">Desde:</label>
      <input id={`${id}-desde`} type="date" value={desde} onChange={(e) => onChange(e.target.value, hasta)} className={CLASE} />
      <label htmlFor={`${id}-hasta`} className="text-[12px] text-azul-medio">Hasta:</label>
      <input id={`${id}-hasta`} type="date" value={hasta} onChange={(e) => onChange(desde, e.target.value)} className={CLASE} />
    </>
  )
}
