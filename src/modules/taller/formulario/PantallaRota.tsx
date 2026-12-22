import { useId, type Dispatch } from 'react'
import { cn } from '@/shared/lib/utils'
import type { AccionFormulario, EstadoFormulario, PantallaRota as Marca } from './estado'

type Props = { estado: EstadoFormulario; dispatch: Dispatch<AccionFormulario>; movil?: boolean }

const OPCIONES: { valor: Marca; texto: string }[] = [
  { valor: 'GLASS', texto: 'Rota en glass' },
  { valor: 'ABRIR', texto: 'Rota al abrir' },
]

/** «Pantalla rota» del formulario de glass (spec 2026-12-21-captura-taller): opcional, un clic marca, otro clic (o la «×»)
 *  quita. Sin textos de ayuda: a quién se carga lo decide el servidor. Solo en glass y en la edición de una G… con su
 *  asignación (`pantallaRotaVisible`). */
export function PantallaRota({ estado, dispatch, movil = false }: Props) {
  const idEtiqueta = useId()
  if (!estado.pantallaRotaVisible) return null
  const inerte = estado.guardado.enCurso
  return (
    <div data-testid="pantalla-rota"
      className={cn('flex items-center gap-3 border-b border-fila-sep bg-superficie px-3.5 py-2.5', movil && 'flex-col items-stretch gap-1.5')}>
      <span id={idEtiqueta} className={cn('text-[12px] font-bold whitespace-nowrap text-azul-gris', movil && 'text-[11.5px]')}>Pantalla rota</span>
      <div role="group" aria-labelledby={idEtiqueta} className={cn('flex gap-1.5', movil && 'grid grid-cols-2 gap-2')}>
        {OPCIONES.map(({ valor, texto }) => {
          const marcado = estado.pantallaRota === valor
          return (
            <button key={valor} type="button" aria-pressed={marcado} disabled={inerte}
              onClick={() => dispatch({ tipo: 'MARCAR_PANTALLA_ROTA', valor })}
              className={cn(
                'cursor-pointer border font-semibold disabled:cursor-default disabled:opacity-50',
                movil ? 'h-11 rounded-md text-[13.5px]' : 'h-[30px] rounded-[15px] px-3.5 text-[12px]',
                marcado ? 'border-azul-medio bg-azul-medio text-superficie' : 'border-gris-borde bg-superficie text-azul-medio hover:border-azul-medio',
              )}>
              {texto}
              {marcado && !movil && <span aria-hidden="true" className="ml-1.5 font-normal">×</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
