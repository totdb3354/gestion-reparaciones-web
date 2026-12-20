import { useState } from 'react'
import { cn } from '@/shared/lib/utils'
import { fmtValor, leerValor, MSG_VALOR } from './cambios'

type Props = {
  nombre: string
  valor: number
  erp: number | null
  aMano: boolean
  /** Lo calcula el ERP: se puede devolver a su valor con «×». */
  medible: boolean
  /** Cambio sin guardar: un número, null (volver al ERP) o undefined (ninguno). */
  pendiente: number | null | undefined
  onCambio: (v: number | null) => void
}

/** Un valor de las tablas de Rendimiento (spec 2026-12-17 §10): lo calcula el ERP y se puede fijar a mano. A mano queda en
 *  negrita con «×» y el del ERP atenuado al lado, como la reserva de IMEI de Pedidos (CeldaImei). */
export function CeldaValor({ nombre, valor, erp, aMano, medible, pendiente, onCambio }: Props) {
  const [editando, setEditando] = useState(false)
  const [texto, setTexto] = useState('')
  const [error, setError] = useState<string | null>(null)
  const vuelveAlErp = pendiente === null
  const mostrado = pendiente === undefined ? valor : pendiente === null ? (erp ?? valor) : pendiente
  const manual = vuelveAlErp ? false : pendiente !== undefined ? medible : aMano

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
        className={cn('cursor-pointer text-[12px] text-azul-medio', manual && 'font-bold')}
      >
        {fmtValor(mostrado)}
      </button>
      {medible && manual && (
        <button
          type="button"
          aria-label={`Quitar el valor puesto a mano en ${nombre}`}
          onClick={() => onCambio(null)}
          className="cursor-pointer text-[12px] font-bold text-azul-gris hover:text-texto-error"
        >
          ×
        </button>
      )}
      {medible && manual && erp != null && <span className="text-[11px] text-azul-gris opacity-45">ERP {fmtValor(erp)}</span>}
    </span>
  )
}
