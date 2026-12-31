import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { cn } from '@/shared/lib/utils'
import { nivelDe } from '../tramos'
import { useBucles, usePestanaOculta } from './movimiento'
import { PiezasLlama } from './piezas'
import './fuego.css'

/** Lo que tarda en apagarse (la transición de `.fuego-crece`). */
const MS_APAGAR = 550

/** La llama en un escalón ya decidido. Al encenderse estando montada, prende; al apagarse, encoge y se desmonta. Va en
 *  `position: absolute`: el sitio lo pone quien la usa. */
export function LlamaEscalon({ escalon, className }: { escalon: number; className?: string }) {
  const encendida = escalon >= 0
  const oculta = usePestanaOculta()
  const [estado, setEstado] = useState({ montada: encendida, prende: false })
  const raiz = useRef<HTMLSpanElement>(null)
  useBucles(raiz, `${nivelDe(escalon)} ${encendida} ${estado.montada} ${oculta}`)
  if (encendida && !estado.montada) setEstado({ montada: true, prende: true })
  useEffect(() => {
    if (encendida || !estado.montada) return
    const reloj = window.setTimeout(() => setEstado({ montada: false, prende: false }), MS_APAGAR)
    return () => window.clearTimeout(reloj)
  }, [encendida, estado.montada])
  if (!encendida && !estado.montada) return null
  return (
    <span
      ref={raiz}
      className={cn('fuego fuego-llama', className)}
      data-nivel={nivelDe(escalon)}
      data-encendida={encendida ? '' : undefined}
      data-prende={estado.prende ? '' : undefined}
      data-oculta={oculta ? '' : undefined}
      style={{ '--fuego-escalon': `${Math.max(0, escalon)}` } as CSSProperties}
      aria-hidden="true"
    >
      <span className="fuego-crece">
        <PiezasLlama />
      </span>
    </span>
  )
}
