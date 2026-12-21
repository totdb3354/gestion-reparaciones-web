import { cn } from '@/shared/lib/utils'
import type { PestanaSim, Sim } from './modelo'

type Props = { pestanas: PestanaSim[]; elegida: Sim | null; onElegir: (sim: Sim | null) => void }

const TEXTO = { todas: 'Todas', fisica: 'Física', esim: 'eSIM' } as const
const NOMBRE = { todas: 'Todas las SIM', fisica: 'SIM física', esim: 'eSIM' } as const

/** 1.5.0 (spec «selector SIM física / eSIM»): «SIM: Todas · Física · eSIM» detrás de las pestañas de capacidad, con su número de
 *  stock; sin nada que enseñar, apagado (1.5.1: también su número, en gris). Mismo aspecto que `PestanasCapacidad`; eSIM en su color
 *  (cian oscuro). */
export function SelectorSim({ pestanas, elegida, onElegir }: Props) {
  return (
    <div className="flex items-center gap-1.5 max-md:shrink-0">
      <span className="text-[11px] font-bold tracking-wide text-azul-gris">SIM</span>
      <div role="group" aria-label="Tipo de SIM" className="flex overflow-hidden rounded-lg border border-borde-input">
        {pestanas.map((p) => {
          const k = p.sim ?? 'todas'
          const on = p.sim === elegida
          const esim = p.sim === 'esim'
          return (
            <button key={k} type="button" aria-label={`${NOMBRE[k]}: ${p.stock}`} aria-pressed={on} disabled={!p.activa}
              onClick={() => onElegir(p.sim)}
              className={cn('cursor-pointer border-r border-borde-input px-3 py-1 text-[12px] font-semibold whitespace-nowrap last:border-r-0 max-md:min-h-11 max-md:px-3.5 max-md:text-[13px]',
                on ? cn('text-superficie', esim ? 'bg-[#0e7490]' : 'bg-azul-noche')
                  : cn('bg-superficie hover:bg-seleccion-suave', esim ? 'text-[#0e7490]' : 'text-azul-medio'),
                'disabled:cursor-default disabled:text-texto-suave disabled:hover:bg-superficie')}>
              {TEXTO[k]}
              <span className={cn('ml-1', on ? (esim ? 'text-[#c8eef5]' : 'text-[#c9d3e6]') : !p.activa ? 'text-texto-suave' : esim ? 'text-[#0e7490]' : 'text-azul-gris')}>{p.stock}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
