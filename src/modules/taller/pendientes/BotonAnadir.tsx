import { useNavigate } from 'react-router'
import type { ReparacionResumen } from '@/shared/api/client'
import { BotonPrimario } from '@/shared/ui/Botones'
import { ocultarAnadirGlass } from '../lib/entregaGlass'

/** "Añadir reparación" / "Añadir glass": abre el formulario de esa asignación como ruta hija (diálogo sobre la lista),
 *  directamente y sin confirmación previa. En una glass bloqueada (ocultarAnadirGlass) no se pinta. `className`: la tarjeta
 *  del móvil (1.9.0) lo pone a todo el ancho; la tabla no pasa nada. */
export function BotonAnadir({ rep, glass, className }: { rep: ReparacionResumen; glass: boolean; className?: string }) {
  const navigate = useNavigate()
  if (glass && ocultarAnadirGlass(rep)) return null
  const lista = glass ? '/reparaciones/pendientes/glass' : '/reparaciones/pendientes'
  return <BotonPrimario className={className} onClick={() => navigate(`${lista}/reparar/${rep.idRep}`)}>{glass ? 'Añadir glass' : 'Añadir reparación'}</BotonPrimario>
}
