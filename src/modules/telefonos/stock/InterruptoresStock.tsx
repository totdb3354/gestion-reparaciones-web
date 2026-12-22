import { cn } from '@/shared/lib/utils'

export type PropsInterruptores = { verNoCuenta: boolean; verReservados: boolean; nReservados: number; onNoCuenta: () => void; onReservados: () => void }

/** Los dos interruptores de «Stock de teléfonos»: lo que no cuenta (0.9.18) y los reservados (1.1.0; su número es el de lo que se
 *  ve). Sin `clase`, los de la barra del escritorio; el móvil les da su tamaño con `clase`. Devuelve los dos botones sueltos. */
export function InterruptoresStock({ verNoCuenta, verReservados, nReservados, onNoCuenta, onReservados, clase }: PropsInterruptores & { clase?: string }) {
  return (
    <>
      <button type="button" role="switch" aria-checked={verNoCuenta} onClick={onNoCuenta}
        className={cn('flex cursor-pointer items-center gap-2 text-[12px] font-bold text-azul-medio', clase)}>
        <span className={cn('relative h-[18px] w-[34px] rounded-full transition-colors', verNoCuenta ? 'bg-verde-ok' : 'bg-pill-borde')}>
          <span className={cn('absolute top-[2px] h-[14px] w-[14px] rounded-full bg-superficie transition-[left]', verNoCuenta ? 'left-[18px]' : 'left-[2px]')} />
        </span>
        Ver también lo que no cuenta como stock
      </button>
      <button type="button" role="switch" aria-checked={verReservados} onClick={onReservados}
        className={cn('flex cursor-pointer items-center gap-2 text-[12px] font-bold text-azul-medio', clase)}>
        <span className={cn('relative h-[18px] w-[34px] rounded-full transition-colors', verReservados ? 'bg-[#1565C0]' : 'bg-pill-borde')}>
          <span className={cn('absolute top-[2px] h-[14px] w-[14px] rounded-full bg-superficie transition-[left]', verReservados ? 'left-[18px]' : 'left-[2px]')} />
        </span>
        Ver reservados <span className="font-semibold text-[#1565C0]">({nReservados})</span>
      </button>
    </>
  )
}
