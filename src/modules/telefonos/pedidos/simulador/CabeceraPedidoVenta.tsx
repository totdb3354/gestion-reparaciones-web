import { useState } from 'react'
import { MessageSquareText } from 'lucide-react'
import type { PedidoVentaVista } from '@/shared/api/client'
import { cn } from '@/shared/lib/utils'
import { avisar } from '@/shared/ui/avisos'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu'
import { avisos, BOTON_DIALOGO, editable, etiquetaOrigen, moviles, pendientes, textoCancelacionParcial } from './bloques'
import { useCancelarPedidoVenta, usePonerEspera, usePonerNotaPedido } from './api'

/** VARCHAR(200) de la nota del pedido de venta. */
const MAX_NOTA_PEDIDO = 200
const CHIP = 'shrink-0 rounded-[10px] border px-2 py-px text-[11px] font-semibold'
const AMBAR = 'border-[#fcd34d] bg-[#FFF3E0] text-[#B45309]'

/** Colores del chip de origen (los del prototipo). */
const COLOR_ORIGEN: Record<string, string> = {
  MARKETPLACE: 'border-[#fdba74] bg-[#fff7ed] text-[#7c2d12]',
  HOJA: 'border-[#93c5fd] bg-[#eff6ff] text-[#1e3a8a]',
  WEB: 'border-[#6ee7b7] bg-[#ecfdf5] text-[#065f46]',
  ERP: 'border-azul-medio bg-azul-medio text-superficie',
}

function Punto() {
  return <span aria-hidden className="mx-1.5 text-texto-sub">·</span>
}

/** «14/12» de una fecha `yyyy-MM-dd`. */
const diaMes = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}`

/** Los diálogos del ⋮ que se escriben: los abre VistaSimulador, fuera del bloque, para que no se cierren si el bloque se va. */
export type DialogoPedido = 'editar' | 'nota'

type Props = { pedido: PedidoVentaVista; desplegado: boolean; onAlternar: () => void; onDialogo: (d: DialogoPedido) => void }

/** Cabecera de un pedido de venta: una línea de 40 px como la de los bloques de compras (mismas clases). La flecha y el título
 *  pliegan y despliegan; ⚠ cuenta las líneas con algo que mirar; el ⋮ lleva la espera y la nota del pedido. */
export function CabeceraPedidoVenta({ pedido: p, desplegado, onAlternar, onDialogo }: Props) {
  const av = avisos(p)
  return (
    <div data-cabecera className="flex h-10 items-center gap-2 overflow-hidden border-b border-fila-sep bg-fila-maestro-bg pr-1.5 pl-1 text-[12px] whitespace-nowrap text-azul-medio">
      <button type="button" onClick={onAlternar} aria-expanded={desplegado} aria-label={`${desplegado ? 'Plegar' : 'Desplegar'} pedido ${p.orderId}`}
        className="w-5 shrink-0 cursor-pointer text-[11px]">
        {desplegado ? '▼' : '▶'}
      </button>
      <button type="button" onClick={onAlternar} tabIndex={-1} className="min-w-0 cursor-pointer truncate text-left">
        <b>{p.orderId}</b>
        <Punto />{p.cliente}
        {p.fecha && <><Punto />{diaMes(p.fecha)}</>}
        <Punto />{pendientes(p)}/{moviles(p)} pendientes
      </button>
      {av > 0 && (
        <span title="Líneas con algo que mirar: cambiadas en el Simulador, precio por debajo de la tarifa o sin stock"
          className="shrink-0 text-[12px] font-bold text-[#B45309]">⚠ {av}</span>
      )}
      <span data-origen className={cn(CHIP, 'max-md:hidden', COLOR_ORIGEN[p.origen] ?? 'border-fila-sep bg-superficie')}>{etiquetaOrigen(p.origen)}</span>
      {p.idMarketplace && (
        <span title={`Id del pedido del marketplace: ${p.idMarketplace}`} className="shrink-0 text-azul-gris max-md:hidden">id {p.idMarketplace.slice(0, 4)}…</span>
      )}
      {p.numeroCambiadoDe && (
        // Al crearlo, el número estaba cogido en la hoja y el ERP pasó al siguiente libre.
        <span title={`Número cambiado de ${p.numeroCambiadoDe} a ${p.orderId}`} className={cn(CHIP, 'max-md:hidden', AMBAR)}>
          Número cambiado de {p.numeroCambiadoDe} a {p.orderId}
        </span>
      )}
      {p.enEspera && <span className={cn(CHIP, AMBAR)}>En espera</span>}
      {p.facturado && <span className={cn(CHIP, 'border-fila-sep bg-superficie text-azul-gris')}>Facturado</span>}
      {p.nota && (
        <span title={p.nota} className="flex min-w-0 items-center gap-1 text-azul-gris italic">
          <MessageSquareText aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="truncate">{p.nota}</span>
        </span>
      )}
      <span className="flex-1" />
      <MenuPedidoVenta pedido={p} onDialogo={onDialogo} />
    </div>
  )
}

/** El ⋮ del pedido: «Poner en espera» / «Quitar espera» y «Nota del pedido…». Facturado, nada se puede tocar. En un pedido creado en
 *  el ERP (`editable`), también «Editar…» (el formulario con el pedido) y «Cancelar pedido…» (quita de la hoja las líneas sin OK ni
 *  IMEI; si se queda alguna, lo avisa). La nota y el formulario de editar los pinta VistaSimulador (`onDialogo`): si una recarga
 *  saca el bloque de la lista mientras se escribe, el diálogo sigue abierto con lo escrito. */
function MenuPedidoVenta({ pedido: p, onDialogo }: { pedido: PedidoVentaVista; onDialogo: (d: DialogoPedido) => void }) {
  const espera = usePonerEspera()
  const cancelar = useCancelarPedidoVenta()
  const [confirmarCancelar, setConfirmarCancelar] = useState(false)
  const cancelarPedido = () => {
    setConfirmarCancelar(false)
    // 204 (null): cancelado del todo, el bloque se va. Con el pedido de vuelta, se han quedado líneas.
    cancelar.mutate({ orderId: p.orderId }, { onSuccess: (r) => { if (r) avisar({ texto: textoCancelacionParcial(r), tipo: 'warn' }) } })
  }
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label={`Acciones del pedido ${p.orderId}`}
            className="h-[30px] w-[30px] shrink-0 cursor-pointer rounded-full text-[18px] leading-none hover:bg-fondo-vista">⋮</button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-[230px]">
          <DropdownMenuItem disabled={p.facturado || espera.isPending} onSelect={() => espera.mutate({ orderId: p.orderId, espera: !p.enEspera })}>
            {p.enEspera ? 'Quitar espera' : 'Poner en espera'}
          </DropdownMenuItem>
          <DropdownMenuItem disabled={p.facturado} onSelect={() => onDialogo('nota')}>Nota del pedido…</DropdownMenuItem>
          {editable(p) && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => onDialogo('editar')}>Editar…</DropdownMenuItem>
              <DropdownMenuItem disabled={cancelar.isPending} onSelect={() => setConfirmarCancelar(true)}>Cancelar pedido…</DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog abierto={confirmarCancelar} titulo={`Cancelar el pedido ${p.orderId}`}
        descripcion="Se quitan de la hoja las líneas sin OK ni IMEI. Las que tienen OK o IMEI se quedan." textoAccion="Cancelar pedido" textoCancelar="Volver"
        onConfirmar={cancelarPedido} onCancelar={() => setConfirmarCancelar(false)} />
    </>
  )
}

/** «Nota del pedido…»: recortada; vacía = sin nota. Si falla, el diálogo se queda (el error sale por la vía normal). */
export function NotaPedidoDialog({ pedido: p, onCerrar }: { pedido: PedidoVentaVista; onCerrar: () => void }) {
  const guardar = usePonerNotaPedido()
  const [texto, setTexto] = useState(p.nota ?? '')
  const enviar = () => {
    const limpia = texto.trim()
    guardar.mutate({ orderId: p.orderId, nota: limpia === '' ? null : limpia }, { onSuccess: onCerrar })
  }
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onCerrar() }}>
      <DialogContent className="max-w-[min(460px,calc(100%-2rem))] gap-2 p-5">
        <DialogHeader>
          <DialogTitle className="text-[16px] font-bold text-azul-medio">Nota del pedido {p.orderId}</DialogTitle>
          <DialogDescription className="text-[12px] text-azul-gris">Sale en la cabecera del pedido. Vacía, se quita.</DialogDescription>
        </DialogHeader>
        <textarea aria-label="Nota del pedido" value={texto} maxLength={MAX_NOTA_PEDIDO} rows={3} onChange={(e) => setTexto(e.target.value)}
          className="w-full resize-none rounded border border-fila-sep bg-superficie p-2 text-[13px] text-azul-medio" />
        <p className="text-right text-[11px] text-texto-sub">{texto.length}/{MAX_NOTA_PEDIDO}</p>
        <DialogFooter className="flex-row justify-end gap-2">
          <button type="button" onClick={onCerrar} className={`${BOTON_DIALOGO} border-borde-input bg-superficie`}>Cancelar</button>
          <button type="button" disabled={guardar.isPending} onClick={enviar} className={`${BOTON_DIALOGO} border-azul-noche bg-azul-noche text-crema`}>Guardar</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
