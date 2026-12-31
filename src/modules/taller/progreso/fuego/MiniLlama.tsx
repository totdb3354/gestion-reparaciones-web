import { useRef } from 'react'
import { cn } from '@/shared/lib/utils'
import type { Nivel } from '../tramos'
import { useBucles, usePestanaOculta } from './movimiento'
import { PiezasMini } from './piezas'
import './fuego.css'

const FUERA = 'M52 3C54 25 76 38 80 62C83 59 85 56 86 52C89 64 94 74 92 90C90 113 73 126 50 126C27 126 9 113 8 90C7 74 16 63 18 46C20 54 24 60 28 62C31 42 50 30 52 3Z'
const DENTRO = 'M53 54C55 68 73 76 74 96C75 113 64 121 50 121C36 121 26 112 27 97C28 80 51 73 53 54Z'

/** Llama pequeña y decorativa. `viva`: la de la racha, que arde y es siempre naranja (gris y quieta si está `apagada`). Sin `viva`: el
 *  dibujo quieto de los días y de los cinco niveles. El tamaño lo cambia `className`. */
export function MiniLlama({ nivel = 2, apagada = false, viva = false, className }: { nivel?: Nivel; apagada?: boolean; viva?: boolean; className?: string }) {
  const oculta = usePestanaOculta()
  const apagado = apagada ? '' : undefined
  const raiz = useRef<HTMLSpanElement>(null)
  useBucles(raiz, `${viva} ${apagada} ${oculta}`)
  if (viva) {
    return (
      <span ref={raiz} className={cn('fuego fuego-viva', className)} data-apagada={apagado} data-oculta={oculta ? '' : undefined} aria-hidden="true">
        <PiezasMini />
      </span>
    )
  }
  return (
    <svg className={cn('fuego-mini', className)} viewBox="4 0 92 128" data-nivel={nivel} data-apagada={apagado} aria-hidden="true">
      <path className="fuego-mini-fuera" d={FUERA} />
      <path className="fuego-mini-dentro" d={DENTRO} />
    </svg>
  )
}
