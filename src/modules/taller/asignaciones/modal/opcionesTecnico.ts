import type { FilaCarga, Tecnico } from '@/shared/api/client'
import { formatearPct, pctTotal } from '../carga'

/** Opciones del combo de técnico del pulido: «Nombre (P%)». Las usan el combo de arriba (PanelPulido) y el del detalle
 *  (DetallePulido). Va en un módulo sin componentes para que react-refresh no se queje. */
export function opcionesTecnicoPulido(tecnicos: Tecnico[], carga: FilaCarga[]) {
  return tecnicos.map((t) => {
    const f = carga.find((x) => x.idTec === t.idTec)
    return { valor: String(t.idTec), etiqueta: `${t.nombre} (P${formatearPct(f ? pctTotal(f) : 0)})` }
  })
}
