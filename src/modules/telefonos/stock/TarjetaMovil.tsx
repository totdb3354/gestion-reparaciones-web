import { cn } from '@/shared/lib/utils'
import { CeldaQuien } from './CeldaQuien'
import { ColorMovil, GradoMovil, SkuMovil, UbicacionMovil } from './CeldasStock'
import { capacidadDe, cuentaComoStock, esReservado, textoCapacidad, type FiltroSku, type Movil } from './modelo'

type Props = { m: Movil; conCapacidad: boolean; sku: FiltroSku | null; onAbrir: (imeiSn: string) => void }

/** Un móvil del modelo en el móvil (spec «Stock de teléfonos en el móvil»): lo mismo que la fila de la tabla, apilado, con las mismas
 *  celdas (CeldasStock). Toda la tarjeta abre el IMEI. Reservado: borde azul y «Reservado»; lo que no cuenta, en gris, como la fila. */
export function TarjetaMovil({ m, conCapacidad, sku, onAbrir }: Props) {
  const reservado = esReservado(m)
  return (
    <article aria-label={`Móvil ${m.imeiSn}`}
      className={cn('rounded-[10px] border border-l-4 border-fila-sep bg-superficie text-[13px] text-azul-medio',
        reservado ? 'border-l-[#1565C0] bg-[#f7fbff]' : 'border-l-transparent', !cuentaComoStock(m) && !reservado && 'text-texto-suave')}>
      <button type="button" aria-label={`Abrir ${m.imeiSn}`} onClick={() => onAbrir(m.imeiSn)} className="block w-full cursor-pointer px-3 py-2.5 text-left">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-mono text-[15px] font-bold text-azul-noche">{m.imeiSn}</span>
          {conCapacidad && <span className="font-semibold">{textoCapacidad(capacidadDe(m))}</span>}
          {reservado && <span className="rounded-md bg-[#E3F2FD] px-1.5 text-[11px] font-bold text-[#1565C0]">Reservado</span>}
          {m.dias != null && <span className="ml-auto text-[12px] text-azul-gris">{`${m.dias} ${m.dias === 1 ? 'día' : 'días'}`}</span>}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1"><ColorMovil m={m} /><GradoMovil m={m} /></span>
        <span className="mt-1 block"><UbicacionMovil m={m} /></span>
        <span className="mt-1 block"><span className="text-azul-gris">SKU: </span><SkuMovil m={m} sku={sku} /></span>
        <span className="mt-1 block"><span className="text-azul-gris">Quién lo tiene: </span><CeldaQuien quien={m.quien} /></span>
      </button>
    </article>
  )
}
