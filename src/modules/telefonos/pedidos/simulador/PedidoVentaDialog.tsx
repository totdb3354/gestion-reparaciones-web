import { useMemo, useRef, useState } from 'react'
import type { PedidoVentaVista } from '@/shared/api/client'
import { esErrorGestionadoGlobalmente, mensajeDeError } from '@/shared/api/errors'
import { hoyMadrid } from '@/shared/lib/fechas'
import { cn } from '@/shared/lib/utils'
import { CampoAutocompletar } from '@/shared/ui/CampoAutocompletar'
import { DialogoPedidoBase } from '@/shared/ui/DialogoPedidoBase'
import { useCatalogoVentas, useCrearPedidoVenta, useEditarPedidoVenta } from './api'
import { cuerpoPedido, lineasDePedido, lineasMarcadas, textoFilasHoja, validarPedidoVenta, type LineaFormulario } from './formularioVenta'
import { TablaLineasVenta } from './TablaLineasVenta'

const ETIQUETA = 'mb-1 block text-[11.5px] font-semibold text-azul-gris'
/** 32 px en el escritorio; en el móvil 36 px y 16 px de letra (el iPhone no hace zoom al enfocar). */
const CAMPO = 'h-8 w-full rounded-md border border-borde-input bg-white px-2.5 text-[12.5px] text-azul-noche max-md:h-9 max-md:text-base'
const SOLO_LECTURA = 'bg-[#eef0f3] text-azul-gris'

const lineaVacia = (id: number): LineaFormulario => ({ id, idVFila: null, sku: '', cantidad: '1', esMovilFijo: false, bloqueo: null })
/** 'yyyy-MM-dd' → 'dd/MM/yyyy'. */
const fechaHoja = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : '')
/** Lo que manda el formulario sin las líneas nuevas aún vacías: si no cambia, el pedido no ha cambiado. */
const cambiosDe = (lineas: LineaFormulario[]) =>
  JSON.stringify(lineas.filter((l) => l.idVFila !== null || l.sku.trim() !== '').map((l) => [l.idVFila, l.sku.trim(), l.cantidad.trim()]))
const opcionesDe = (lista: string[]) => [...new Set(lista)].map((s) => ({ clave: s, etiqueta: s }))

/** «Nuevo pedido de venta» (sin `pedido`) o «Editar pedido N» (un pedido del ERP sin facturar) sobre el armazón de los pedidos de
 *  compra. El ERP escribe después las filas en la hoja del Simulador. Cliente y SKU se escriben con sugerencias del catálogo (texto
 *  libre: el servidor valida al guardar; sin catálogo el formulario sigue valiendo). Un fallo del servidor sale en el aviso del
 *  diálogo y el diálogo sigue abierto; al guardar bien se cierra. */
export function PedidoVentaDialog({ pedido, onCerrar }: { pedido?: PedidoVentaVista; onCerrar: () => void }) {
  const editar = pedido !== undefined
  const catalogo = useCatalogoVentas()
  const crear = useCrearPedidoVenta()
  const guardarEdicion = useEditarPedidoVenta()
  const [cliente, setCliente] = useState(pedido?.cliente ?? '')
  const [lineas, setLineas] = useState<LineaFormulario[]>(() => (pedido ? lineasDePedido(pedido) : [lineaVacia(1)]))
  const [inicial] = useState(() => cambiosDe(lineas))
  const [error, setError] = useState<string | null>(null)
  const enviando = crear.isPending || guardarEdicion.isPending
  // Cerrojo síncrono: `isPending` llega al botón un instante después de `mutateAsync`, y un doble clic rápido mandaba dos veces
  // (el segundo, un 409 «en curso» en el formulario con el primero aún en marcha).
  const enVuelo = useRef(false)

  const datos = catalogo.data
  const opcionesSku = useMemo(() => opcionesDe([...(datos?.moviles ?? []), ...(datos?.complementos ?? [])]), [datos])
  const opcionesCliente = useMemo(() => opcionesDe(datos?.clientes ?? []), [datos])

  // Aviso al salir (F5, Atrás): al crear, con alguna línea escrita (texto de las N líneas); al editar, solo si el formulario ya no
  // es el pedido cargado (texto de los cambios).
  const nLineas = editar
    ? (cambiosDe(lineas) !== inicial ? 1 : 0)
    : lineas.filter((l) => l.sku.trim() !== '').length

  // Cualquier cambio en el formulario borra el aviso y la marca roja (como en el pedido de compra): ya no hablan de lo que hay.
  const editarLineas = (f: (ls: LineaFormulario[]) => LineaFormulario[]) => {
    setError(null)
    setLineas(f)
  }
  const cambiar = (id: number, cambio: Partial<Pick<LineaFormulario, 'sku' | 'cantidad'>>) =>
    editarLineas((ls) => ls.map((l) => (l.id === id ? { ...l, ...cambio } : l)))
  const quitar = (id: number) => editarLineas((ls) => ls.filter((l) => l.id !== id))
  const anadir = () => editarLineas((ls) => [...ls, lineaVacia(Math.max(0, ...ls.map((l) => l.id)) + 1)])
  const cambiarCliente = (c: string) => {
    setError(null)
    setCliente(c)
  }

  async function confirmar() {
    if (enVuelo.current) return
    const fallo = validarPedidoVenta(cliente, lineas)
    if (fallo !== null) {
      setError(fallo)
      return
    }
    setError(null)
    const cuerpo = cuerpoPedido(cliente, lineas)
    enVuelo.current = true
    try {
      if (pedido) await guardarEdicion.mutateAsync({ orderId: pedido.orderId, lineas: cuerpo.lineas })
      else await crear.mutateAsync(cuerpo)
      onCerrar()
    } catch (e) {
      // Un corte de conexión o la sesión caducada ya los avisa la app (banner, login): aquí no se repiten.
      setError(esErrorGestionadoGlobalmente(e) ? null : mensajeDeError(e))
    } finally {
      enVuelo.current = false
    }
  }

  return (
    <DialogoPedidoBase
      titulo={pedido ? `Editar pedido ${pedido.orderId}` : 'Nuevo pedido de venta'}
      textoConfirmar={editar ? 'Guardar' : 'Crear pedido'}
      nLineas={nLineas} conPrecarga={editar} textoDescartar={editar ? 'Se descartarán los cambios del pedido.' : undefined}
      info={textoFilasHoja(lineas, editar)} error={error}
      bloqueado={enviando} enviando={enviando}
      onConfirmar={() => void confirmar()} onCerrar={onCerrar}
    >
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3 max-md:grid-cols-1">
        <div title={editar ? 'El cliente no cambia después de crear el pedido' : undefined}>
          <span className={ETIQUETA}>Cliente</span>
          <CampoAutocompletar aria-label="Cliente" placeholder="Escribe o elige un cliente" valor={cliente} opciones={opcionesCliente}
            textoLibre disabled={editar || enviando} onElegir={cambiarCliente} onTextoCambiado={cambiarCliente}
            className={cn(CAMPO, 'py-0 font-normal placeholder:text-texto-sub disabled:opacity-100', editar && SOLO_LECTURA)} />
          {!editar && <p className="mt-1 text-[11px] text-texto-sub">Sugerencias: los clientes de pedidos anteriores. Se puede escribir uno nuevo.</p>}
        </div>
        <div>
          <span className={ETIQUETA}>Fecha</span>
          <input aria-label="Fecha" readOnly value={fechaHoja(pedido ? pedido.fecha : hoyMadrid())} className={cn(CAMPO, SOLO_LECTURA)} />
        </div>
      </div>
      <p className="rounded-md border border-dashed border-fila-sep bg-white px-2.5 py-1.5 text-[11.5px] text-azul-gris">
        Línea de facturación y forma de pago: las pone la hoja.
      </p>
      <TablaLineasVenta lineas={lineas} editar={editar} opcionesSku={opcionesSku} marcadas={lineasMarcadas(error, lineas)}
        deshabilitado={enviando} onCambiar={cambiar} onQuitar={quitar} onAnadir={anadir} />
    </DialogoPedidoBase>
  )
}
