import { useEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/utils'
import { sinMovimiento } from '@/shared/ui/Deslizante'
import { contar, MODOS } from './fuego/movimiento'

/** El porcentaje en número. Cuenta a la vez que se mueve la barra; con `desdeCero`, también al entrar. Decorativo: el dato lo lee la barra. */
export function Porcentaje({ pct, desdeCero = false, className }: { pct: number; desdeCero?: boolean; className?: string }) {
  const [visto, setVisto] = useState(() => (desdeCero && !sinMovimiento() ? 0 : pct))
  const contado = useRef(visto) // por dónde va
  const anterior = useRef<number | null>(null) // el último `pct`; null al entrar
  useEffect(() => {
    if (contado.current === pct) {
      anterior.current = pct
      return
    }
    const entra = anterior.current === null || anterior.current === pct // igual: StrictMode repite la entrada
    const modo = entra ? MODOS.entrar : pct > contado.current ? MODOS.guardar : MODOS.normal
    anterior.current = pct
    return contar(contado.current, pct, modo.ms, (n) => {
      contado.current = n
      setVisto(n)
    })
  }, [pct])
  return (
    <span aria-hidden="true" data-testid="progreso-pct" className={cn('pc-pct', className)}>
      {visto}
      <small>{'\u00a0%'}</small>
    </span>
  )
}
