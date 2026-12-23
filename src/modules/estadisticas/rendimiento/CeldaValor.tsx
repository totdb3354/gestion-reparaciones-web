import { useState } from 'react'
import { cn } from '@/shared/lib/utils'
import { fmtValor, leerValor, MSG_VALOR } from './cambios'

type Props = {
  nombre: string
  valor: number
  erp: number | null
  aMano: boolean
  /** Lo calcula el ERP: sale atenuado y, si está a mano, se puede devolver a su valor con «↺ ERP». */
  medible: boolean
  /** Cambio sin guardar: un número, null (volver al ERP) o undefined (ninguno). */
  pendiente: number | null | undefined
  onCambio: (v: number | null) => void
}

/** Un valor de las tablas de Rendimiento (spec 2026-12-17 §10): lo calcula el ERP y se puede fijar a mano. Lo que calcula el
 *  ERP sale atenuado; a mano queda en negrita con un botón «↺ ERP …» que lo devuelve al valor del ERP. */
export function CeldaValor({ nombre, valor, erp, aMano, medible, pendiente, onCambio }: Props) {
  const [editando, setEditando] = useState(false)
  const [texto, setTexto] = useState('')
  const [error, setError] = useState<string | null>(null)
  const vuelveAlErp = pendiente === null
  const mostrado = pendiente === undefined ? valor : pendiente === null ? (erp ?? valor) : pendiente
  const manual = vuelveAlErp ? false : pendiente !== undefined ? medible : aMano

  const volver = `Volver al valor del ERP en ${nombre}${erp != null ? ` (${fmtValor(erp)})` : ''}`

  function cerrar() {
    setEditando(false)
    setError(null)
  }

  function aceptar() {
    const v = leerValor(texto)
    if (v === null) return setError(MSG_VALOR)
    cerrar()
    if (v !== mostrado) onCambio(v)
  }

  if (editando) {
    return (
      <span className="inline-flex flex-col">
        <input
          aria-label={nombre}
          autoFocus
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') aceptar()
            if (e.key === 'Escape') cerrar()
          }}
          onBlur={() => (leerValor(texto) === null ? cerrar() : aceptar())}
          className="w-[72px] rounded border border-borde px-1 py-0.5 text-[12px] max-md:w-16"
        />
        {error && <span role="alert" className="text-[10px] text-texto-error">{error}</span>}
      </span>
    )
  }
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded px-1', pendiente !== undefined && 'bg-seleccion-suave')}>
      <button
        type="button"
        aria-label={`${nombre}: ${fmtValor(mostrado)}`}
        onClick={() => { setTexto(fmtValor(mostrado)); setEditando(true) }}
        className={cn('cursor-pointer text-[12px] text-azul-medio', manual && 'font-bold', medible && !manual && 'opacity-45')}
      >
        {fmtValor(mostrado)}
      </button>
      {medible && manual && (
        <button
          type="button"
          title={volver}
          aria-label={volver}
          onClick={() => onCambio(null)}
          className="cursor-pointer whitespace-nowrap rounded-full border border-borde px-2 py-px text-[11px] text-azul-gris hover:text-azul-medio"
        >
          {erp != null ? `↺ ERP ${fmtValor(erp)}` : '↺ ERP'}
        </button>
      )}
    </span>
  )
}
