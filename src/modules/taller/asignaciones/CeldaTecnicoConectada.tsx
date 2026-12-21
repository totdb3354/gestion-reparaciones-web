import type { ReparacionResumen, Tecnico } from '@/shared/api/client'
import { CeldaTecnico } from '../componentes/CeldaTecnico'
import { useReasignarConDeshacer } from './escriturasConDeshacer'
import type { AccionReversible } from './useAccionConDeshacer'

/**
 * La celda Técnico con su escritura. Vive aquí y no en CeldaTecnico porque la celda es de `componentes/`, común a
 * varias vistas, y no conoce los endpoints de esta; y no en la página porque `crearColumnas` no es un componente y
 * no puede usar hooks.
 *
 * Calca el gesto del ComboBox del JavaFX —elegir otro técnico reasigna al instante, sin diálogo— y le añade el
 * aviso con "Deshacer" (D2): en un navegador un clic o una tecla de más cambian un desplegable sin querer, y eso
 * mueve trabajo de un técnico a otro en silencio.
 */
export function CeldaTecnicoConectada({ fila, tecnicos, ejecutar, onInteraccion }: {
  fila: ReparacionResumen
  tecnicos: Tecnico[]
  ejecutar: (accion: AccionReversible) => void
  onInteraccion: (abierto: boolean) => void
}) {
  const reasignar = useReasignarConDeshacer({ tecnicos, ejecutar })

  return <CeldaTecnico fila={fila} tecnicos={tecnicos} onReasignar={(id) => reasignar(fila, id)} onOpenChange={onInteraccion} />
}
