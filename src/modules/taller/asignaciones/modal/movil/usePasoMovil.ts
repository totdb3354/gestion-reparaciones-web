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
  // Valor anterior guardado en el estado (patrón de React para «ajustar el estado cuando cambia una prop», sin efecto):
  // - Cambia la entrada en curso (escanear uno nuevo, tocar una fila, «Asignar →» que carga la siguiente roja): el «← Lista»
  //   de antes ya no vale, si no la siguiente roja no se abriría cuando fuera justo la que se dejó con «← Lista».
  // - Cambia la pestaña: Pulido vuelve a la lista, como Reparación y Glass (cambiarPestana deja `actual` a null).
  const [antes, setAntes] = useState({ actual: estado.actual, pestana: estado.pestana })
  if (estado.actual !== antes.actual || estado.pestana !== antes.pestana) {
    setAntes({ actual: estado.actual, pestana: estado.pestana })
    if (estado.actual !== antes.actual) setListaPara(null)
    if (estado.pestana !== antes.pestana) setPulido(null)
  }
  let paso: PasoMovil = { tipo: 'lista' }
  if (estado.pestana === 'PULIDO') {
    if (pulido !== null && estado.pulido.some((f) => f.seq === pulido)) paso = { tipo: 'detalle-pulido', seq: pulido }
  } else if (estado.actual !== null && estado.actual !== listaPara) {
    paso = { tipo: 'detalle-rico' }
  }
  const { pestana, actual } = estado
  // Estables mientras no cambien la pestaña ni la entrada en curso (AsignarTrabajosDialog lee `volver` por una ref al recibir el
  // bloqueo del Atrás).
  const volver = useCallback(() => { if (pestana === 'PULIDO') setPulido(null); else setListaPara(actual) }, [pestana, actual])
  const abrirRico = useCallback(() => setListaPara(null), [])
  const abrirPulido = useCallback((seq: number) => setPulido(seq), [])
  return { paso, volver, abrirRico, abrirPulido }
}
