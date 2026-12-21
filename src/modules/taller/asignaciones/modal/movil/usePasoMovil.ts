import { useCallback, useState } from 'react'
import type { EstadoModal } from '../estado/tipos'

export type PasoMovil = { tipo: 'lista' } | { tipo: 'detalle-rico' } | { tipo: 'detalle-pulido'; seq: number }

/** Qué paso de «Asignar trabajos» se ve en el móvil (spec 2026-12-21). Reparación y Glass: el detalle es el de la entrada «en curso»
 *  del reductor (`estado.actual`), que ya se pone al escanear, al tocar una fila y al asignar (pasa a la siguiente roja o a ninguna);
 *  «← Lista» lo esconde hasta que cambie la entrada en curso. Pulido: escanear no abre nada (se escanea de seguido); el detalle es el
 *  de la fila que se toque. */
export function usePasoMovil(estado: EstadoModal) {
  const [listaPara, setListaPara] = useState<number | null>(null)
  const [pulido, setPulido] = useState<number | null>(null)
  let paso: PasoMovil = { tipo: 'lista' }
  if (estado.pestana === 'PULIDO') {
    if (pulido !== null && estado.pulido.some((f) => f.seq === pulido)) paso = { tipo: 'detalle-pulido', seq: pulido }
  } else if (estado.actual !== null && estado.actual !== listaPara) {
    paso = { tipo: 'detalle-rico' }
  }
  const { pestana, actual } = estado
  // Estables mientras no cambien la pestaña ni la entrada en curso: el efecto del Atrás (AsignarTrabajosDialog) depende de `volver`.
  const volver = useCallback(() => { if (pestana === 'PULIDO') setPulido(null); else setListaPara(actual) }, [pestana, actual])
  const abrirRico = useCallback(() => setListaPara(null), [])
  const abrirPulido = useCallback((seq: number) => setPulido(seq), [])
  return { paso, volver, abrirRico, abrirPulido }
}
