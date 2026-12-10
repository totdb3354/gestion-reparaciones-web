import { Link } from 'react-router'
import { useImeisConIncidencia } from '@/shared/api/incidenciasAbiertas'

// Mismos textos que ESTADOS de posventa/incidencias/textos.ts; se repiten aquí porque `shared` no importa de los módulos.
const ESTADOS: Record<string, string> = {
  abierta: 'Abierta',
  llegada: 'Ha llegado',
  reparacion: 'En reparación',
  pieza: 'Esperando pieza',
  cliente: 'Esperando al cliente',
  devolver: 'Lista para devolver',
  enviada: 'Enviada de vuelta',
  cerrada: 'Cerrada',
}

/** Pastilla roja «Incidencia R2051» junto a un IMEI con incidencia abierta (1.6.0); lleva a la incidencia en Posventa.
 *  Solo Logística la ve (el hook no pregunta a los demás). El clic no llega a la fila. */
export function MarcaIncidencia({ imei }: { imei: string }) {
  const abiertos = useImeisConIncidencia()
  const inc = abiertos.get(imei)
  if (!inc) return null
  return (
    <Link
      to={`/posventa/incidencias?inc=${inc.idInc}`}
      title={`Incidencia abierta: ${ESTADOS[inc.estado] ?? inc.estado}`}
      onClick={(e) => e.stopPropagation()}
      className="shrink-0 rounded-full bg-rojo-accion px-2 py-px text-[10.5px] font-semibold text-white no-underline hover:bg-rojo-accion/90"
    >
      Incidencia {inc.numero}
    </Link>
  )
}
