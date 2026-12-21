import type { ReactNode } from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { cn } from '@/shared/lib/utils'
import { HojaInferior } from '@/shared/ui/HojaInferior'
import { CuerpoFiltroColumna, CuerpoFiltroEnviado, CuerpoFiltroImei, CuerpoFiltroTienda, type PropsEnviado, type PropsImei, type PropsTienda, type PropsValores } from './FiltroColumna'
import { FiltroFechas } from './FiltroFechas'
import type { OrdenSku, Periodo } from './filas'

export type PropsHojaFiltrosPedidos = {
  abierta: boolean; onCerrar: () => void
  fechas: { periodo: Periodo; rango: { desde: string; hasta: string }; onPeriodo: (p: Periodo) => void; onRango: (r: { desde: string; hasta: string }) => void; atenuado: boolean }
  /** El selector Pedidos / Simulador; `null` si hoy no sale (sin líneas del Simulador). */
  vista: { actual: 'pedidos' | 'simulador'; nSimulador?: number; onCambiar: (v: 'pedidos' | 'simulador') => void } | null
  tienda: PropsTienda; sku: PropsValores; enviado: PropsEnviado; imei: PropsImei
  orden: { valor: OrdenSku; onCambiar: (o: OrdenSku) => void; textos: { asc: string; desc: string } }
  /** «Ver las que ya no están (n)»; `null` si hoy no sale. */
  yaNoEsta: { ver: boolean; n: number; onCambiar: () => void } | null
  /** Cuántos filtros hay puestos (para habilitar «Quitar filtros»). */
  activos: number; onQuitar: () => void
  /** Las filas que se ven con lo puesto. */
  nFilas: number
}

const TITULO = 'mb-1.5 text-[12px] font-bold tracking-wide text-azul-gris uppercase'

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return <section aria-label={titulo} className="mb-4"><h3 className={TITULO}>{titulo}</h3>{children}</section>
}

/** La hoja «Filtros» de Pedidos en el móvil (spec 2026-12-19): lo que en el escritorio está en la barra y en las cabeceras, con los
 *  mismos datos (`estadoPedidos`) y los mismos cuerpos de filtro. Se aplica al tocar; «Ver N filas» cierra. */
export function HojaFiltrosPedidos({ abierta, onCerrar, fechas, vista, tienda, sku, enviado, imei, orden, yaNoEsta, activos, onQuitar, nFilas }: PropsHojaFiltrosPedidos) {
  return (
    <HojaInferior abierta={abierta} onCerrar={onCerrar} titulo="Filtros" pie={(
      <>
        <button type="button" disabled={activos === 0} onClick={onQuitar}
          className="h-11 flex-1 cursor-pointer rounded-lg border border-borde-input bg-superficie text-[14px] font-semibold text-azul-medio disabled:cursor-not-allowed disabled:opacity-40">
          Quitar filtros
        </button>
        <DialogPrimitive.Close className="h-11 flex-[2] cursor-pointer rounded-lg bg-azul-noche text-[14px] font-bold text-superficie">
          {`Ver ${nFilas} ${nFilas === 1 ? 'fila' : 'filas'}`}
        </DialogPrimitive.Close>
      </>
    )}>
      <Seccion titulo="Periodo"><FiltroFechas {...fechas} /></Seccion>
      {vista && (
        <Seccion titulo="Vista">
          <div role="group" aria-label="Vista" className="flex overflow-hidden rounded-lg border border-borde-input">
            {([['pedidos', 'Pedidos'], ['simulador', 'Simulador']] as const).map(([v, texto]) => (
              <button key={v} type="button" aria-pressed={vista.actual === v} onClick={() => vista.onCambiar(v)}
                className={cn('min-h-11 flex-1 cursor-pointer border-r border-borde-input text-[14px] font-semibold last:border-r-0',
                  vista.actual === v ? 'bg-azul-noche text-superficie' : 'bg-superficie text-azul-medio')}>
                {v === 'simulador' && vista.nSimulador !== undefined ? `${texto} (${vista.nSimulador})` : texto}
              </button>
            ))}
          </div>
        </Seccion>
      )}
      <Seccion titulo="Plataforma"><CuerpoFiltroTienda {...tienda} /></Seccion>
      <Seccion titulo="SKU"><CuerpoFiltroColumna {...sku} /></Seccion>
      <Seccion titulo="Enviado"><CuerpoFiltroEnviado {...enviado} /></Seccion>
      <Seccion titulo="IMEI"><CuerpoFiltroImei {...imei} /></Seccion>
      <Seccion titulo="Ordenar el SKU">
        <select aria-label="Ordenar el SKU" value={orden.valor ?? ''} onChange={(e) => orden.onCambiar((e.target.value || null) as OrdenSku)}
          className="h-11 w-full rounded-md border border-borde-input bg-superficie px-2.5 text-base text-azul-medio">
          <option value="">Por fecha (el de siempre)</option>
          <option value="asc">{`Por ${orden.textos.asc}`}</option>
          <option value="desc">{`Por ${orden.textos.desc}`}</option>
        </select>
      </Seccion>
      {yaNoEsta && (
        <button type="button" role="switch" aria-checked={yaNoEsta.ver} onClick={yaNoEsta.onCambiar}
          className="flex min-h-11 w-full cursor-pointer items-center gap-2 text-[14px] font-bold text-azul-medio">
          <span className={cn('relative h-[18px] w-[34px] shrink-0 rounded-full transition-colors', yaNoEsta.ver ? 'bg-verde-ok' : 'bg-pill-borde')}>
            <span className={cn('absolute top-[2px] h-[14px] w-[14px] rounded-full bg-superficie transition-[left]', yaNoEsta.ver ? 'left-[18px]' : 'left-[2px]')} />
          </span>
          {`Ver las que ya no están (${yaNoEsta.n})`}
        </button>
      )}
    </HojaInferior>
  )
}
