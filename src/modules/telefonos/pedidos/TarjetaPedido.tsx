import { memo } from 'react'
import type { FilaVista } from '@/shared/api/client'
import { cn } from '@/shared/lib/utils'
import { diaNsys } from '@/shared/lib/telefonoNsys'
import { ContenidoImei } from './CeldaImei'
import { textosRojo } from './useCampoImei'
import { EtiquetaEstado } from './TablaFilas'
import type { FalloImei } from './estado'
import type { NoValido } from './noValidos'
import { CLASE_TONO, colorMarca, estadoPantalla, estaValidada, partesAviso, pedidoVisible, textoMarca, textoTienda, tiendaDe, tonoFila } from './filas'

type Props = {
  fila: FilaVista
  /** «1/3»: su lugar en un pedido de varios móviles (nada si es de uno). */
  numero?: string
  hoy: string
  /** «La fila en la que estás» (la última que se abrió): azul suave y raya, como en la tabla. */
  aqui: boolean
  fallo?: FalloImei
  noValido?: NoValido
  onAbrir: (idFila: number) => void
}

/** Una fila de Pedidos en el móvil (spec 2026-12-19): pedido con su n/m, tienda y fecha; el estado («Enviado») con su color; el SKU;
 *  el IMEI como en la celda (aviso, reservado tenue, «validado», caja), en rojo si falló o la lectura no era válida, o «Sin IMEI»; y
 *  la marca. Toda la tarjeta es un botón que abre el detalle. */
export const TarjetaPedido = memo(function TarjetaPedido({ fila: f, numero, hoy, aqui, fallo, noValido, onAbrir }: Props) {
  const estado = estadoPantalla(f)
  const pedido = pedidoVisible(f)
  const { rojo } = textosRojo(fallo, noValido)
  const reservado = !f.imei && !!f.imeiReservado
  const conMarca = !!f.marca && estado !== 'CANCELADO'
  const tono = tonoFila(f)
  const tienda = textoTienda(tiendaDe(f))
  return (
    <article aria-label={`Pedido ${pedido ?? 'sin asociar'}${numero ? ` ${numero}` : ''}`}
      className={cn('rounded-lg border border-borde-input bg-superficie', tono && CLASE_TONO[tono], aqui && 'bg-seleccion-suave shadow-[inset_4px_0_0_#2f6fe0]')}>
      <button type="button" onClick={() => onAbrir(f.idFila)} data-aqui={aqui || undefined}
        className="flex min-h-11 w-full cursor-pointer flex-col gap-1.5 px-3 py-2.5 text-left text-[13px]">
        <span className="flex w-full items-start gap-2">
          <span className="min-w-0 flex-1">
            <span className="font-bold text-azul-medio">{pedido ?? <span className="font-normal text-azul-gris italic">sin asociar</span>}</span>
            {numero && <span className="ml-1.5 text-[11px] text-azul-gris">{numero}</span>}
            <span className="block text-[11.5px] text-azul-gris">{`${tienda === f.plataforma ? f.plataforma : `${tienda} · ${f.plataforma}`} · ${diaNsys(f.fecha)}`}</span>
          </span>
          <span className="shrink-0 text-right"><EtiquetaEstado fila={f} estado={estado} hoy={hoy} conDetalle={false} /></span>
        </span>
        <span className="font-mono text-[12.5px]">{f.sku}</span>
        <span className={cn('flex min-h-6 w-full flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[12.5px]', rojo && 'rounded bg-[#FDE2E2] px-1.5')}>
          {!rojo && !f.imei && !reservado && f.editable
            ? <span className="rounded-md border border-dashed border-[#C8CDD5] px-2 font-sans text-[12px] font-bold text-azul-medio">Sin IMEI</span>
            : <ContenidoImei fila={f} rojo={rojo} reservado={reservado} partes={rojo ? [] : partesAviso(f)} validada={estaValidada(f)} />}
        </span>
        {conMarca && (
          <span className={cn('self-start rounded-lg px-2 py-px font-sans text-[11px] font-bold', colorMarca(f.marca!))}>
            {textoMarca(f.marca!)}{f.marcaNota && <span className="font-normal">{` · ${f.marcaNota}`}</span>}
          </span>
        )}
      </button>
    </article>
  )
})
