import { TabEstimacion } from './TabEstimacion'
import { TabPuntosFila } from './TabPuntosFila'

/** Pestaña «Puntos»: «Puntos por fila» y «Estimación por asignación» lado a lado (una debajo de otra en el móvil), y debajo las
 *  reglas, la calculadora y el registro. Cada tabla guarda sus propios cambios, con su botón y su confirmación. */
export function TabPuntos() {
  return <TabPuntosFila lateral={<TabEstimacion />} />
}
