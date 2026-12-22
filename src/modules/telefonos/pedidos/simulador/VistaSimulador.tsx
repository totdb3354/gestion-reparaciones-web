import { useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import type { PedidoVentaVista } from '@/shared/api/client'
import { useStore } from '@/shared/lib/store'
import { BotonPrimario } from '@/shared/ui/Botones'
import { Checkbox } from '@/shared/ui/checkbox'
import { estadoPedidos } from '../estado'
import { useListaPedidosVenta } from './api'
import { clientes, pendientes, SIN_FILTROS_VENTAS, textoLectura, visible, type FiltrosVentas } from './bloques'
import { CabeceraPedidoVenta, NotaPedidoDialog, type DialogoPedido } from './CabeceraPedidoVenta'
import { LineasPedidoVenta } from './LineasPedidoVenta'
import { PedidoVentaDialog } from './PedidoVentaDialog'

/** Cada cuánto se repinta «hace X min» aunque no lleguen datos nuevos. */
const REPINTAR_MS = 30_000

function Interruptor({ texto, marcado, onCambio }: { texto: string; marcado: boolean; onCambio: (v: boolean) => void }) {
  const id = useId()
  return (
    <span className="flex items-center gap-1.5">
      <Checkbox id={id} checked={marcado} onCheckedChange={(v) => onCambio(v === true)} />
      <label htmlFor={id} className="cursor-pointer text-[12px] text-azul-medio">{texto}</label>
    </span>
  )
}

/** Simulador fase 2 (spec «Ventas · Simulador fase 2»): los pedidos del «Registro actividad» en bloques, uno por Order id. Logística
 *  pica el IMEI (la celda de Pedidos), escribe la nota de las líneas sin IMEI, da el OK, pone un pedido en espera y resuelve las
 *  líneas cambiadas en el Simulador; el ERP lo vuelca a la hoja. Arriba, los filtros, el estado de la lectura y del volcado y
 *  (entrega 2) «+ Nuevo pedido», que crea un pedido de venta en el ERP y lo escribe en la hoja. */
export function VistaSimulador() {
  const [f, setF] = useState<FiltrosVentas>(SIN_FILTROS_VENTAS)
  const lista = useListaPedidosVenta({ cerrados: f.verCerrados })
  const [{ avisoImei }, setPedidos] = useStore(estadoPedidos)
  // Plegado a mano por Order id; sin tocar, desplegado si tiene pendientes (y no está facturado).
  const [plegado, setPlegado] = useState<Record<string, boolean>>({})
  const [nuevo, setNuevo] = useState(false)
  // «Editar…» y «Nota del pedido…» del ⋮, aquí y no dentro del bloque: si una recarga lo saca de la lista (filtros puestos y alguien
  // pica el último IMEI, o lo cancelan en otro sitio) el diálogo sigue abierto con lo escrito; al guardar, el servidor dice qué pasa.
  const [dialogo, setDialogo] = useState<{ tipo: DialogoPedido; pedido: PedidoVentaVista } | null>(null)
  const cerrarDialogo = () => setDialogo(null)
  const [, setPulso] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setPulso((n) => n + 1), REPINTAR_MS)
    return () => clearInterval(t)
  }, [])
  const pedidos = useMemo(() => lista.data?.pedidos ?? [], [lista.data])
  const opciones = useMemo(() => clientes(pedidos), [pedidos])
  const vistos = useMemo(
    () => pedidos.filter((p) => visible(p, f)).sort((a, b) => b.orderId.localeCompare(a.orderId, 'es', { numeric: true })),
    [pedidos, f],
  )
  const estado = lista.data?.estado
  const poner = (c: Partial<FiltrosVentas>) => setF((s) => ({ ...s, ...c }))
  const desplegado = (orderId: string, porDefecto: boolean) => (orderId in plegado ? !plegado[orderId] : porDefecto)

  let cuerpo: ReactNode
  if (lista.isPending) cuerpo = <p className="p-4 text-[12px] text-azul-gris">Cargando…</p>
  else if (!lista.data) cuerpo = <p className="p-4 text-[12px] text-azul-gris">No se pudieron cargar los pedidos de venta.</p>
  else if (vistos.length === 0) cuerpo = <p className="p-6 text-center text-[12px] text-azul-gris">{pedidos.length === 0 ? 'No hay pedidos de venta abiertos.' : 'Ningún pedido con estos filtros.'}</p>
  else cuerpo = vistos.map((p) => {
    const abierto = desplegado(p.orderId, pendientes(p) > 0 && !p.facturado)
    return (
      <section key={p.orderId} aria-label={`Pedido ${p.orderId}`} className="border-b border-fila-sep last:border-b-0">
        <CabeceraPedidoVenta pedido={p} desplegado={abierto} onAlternar={() => setPlegado((s) => ({ ...s, [p.orderId]: abierto }))}
          onDialogo={(tipo) => setDialogo({ tipo, pedido: p })} />
        {abierto && <LineasPedidoVenta pedido={p} />}
      </section>
    )
  })

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-2.5 flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
        <select aria-label="Cliente" value={f.cliente} onChange={(e) => poner({ cliente: e.target.value })}
          className="h-8 rounded-md border border-borde-input bg-superficie px-2 text-[12px] text-azul-medio">
          <option value="">Todos los clientes</option>
          {opciones.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <Interruptor texto="Solo pendientes" marcado={f.soloPendientes} onCambio={(soloPendientes) => poner({ soloPendientes })} />
        <Interruptor texto="Con avisos" marcado={f.conAvisos} onCambio={(conAvisos) => poner({ conAvisos })} />
        <Interruptor texto="Ver cerrados" marcado={f.verCerrados} onCambio={(verCerrados) => poner({ verCerrados })} />
        <input type="search" aria-label="Buscar" placeholder="Buscar IMEI, SKU u Order id" autoComplete="off" value={f.buscar}
          onChange={(e) => poner({ buscar: e.target.value })}
          className="h-8 w-60 max-md:w-full rounded-md border border-borde-input bg-superficie px-2 text-[12px] outline-none" />
        {estado && (
          <div className="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-[12px]">
            <span className="text-azul-gris">{textoLectura(estado)}</span>
            {estado.pendientesViejas > 0 && <span className="font-bold text-[#B45309]">Hay cambios sin volcar desde hace más de 15 min</span>}
            {estado.ultimoError && (
              <span role="alert" title={estado.ultimoError} className="max-w-[420px] truncate font-bold text-texto-error">Error al volcar a la hoja: {estado.ultimoError}</span>
            )}
          </div>
        )}
        {estado?.escribir && <BotonPrimario type="button" onClick={() => setNuevo(true)}>+ Nuevo pedido</BotonPrimario>}
      </div>
      {avisoImei && (
        // El aviso de la celda del IMEI (duplicado, no válido…), como en la barra de Pedidos.
        <div role="alert" title={avisoImei} className="mb-2.5 flex h-8 shrink-0 items-center gap-2 rounded-md border border-[#e0a0a0] bg-[#FDE2E2] px-2.5 text-[12px] font-bold text-texto-error">
          <span className="min-w-0 flex-1 truncate">{avisoImei}</span>
          <button type="button" aria-label="Cerrar el aviso" title="Cerrar" onClick={() => setPedidos((s) => ({ ...s, avisoImei: null }))}
            className="cursor-pointer px-1 text-[14px] leading-none font-bold">✕</button>
        </div>
      )}
      {nuevo && <PedidoVentaDialog onCerrar={() => setNuevo(false)} />}
      {dialogo?.tipo === 'editar' && <PedidoVentaDialog key={dialogo.pedido.orderId} pedido={dialogo.pedido} onCerrar={cerrarDialogo} />}
      {dialogo?.tipo === 'nota' && <NotaPedidoDialog key={dialogo.pedido.orderId} pedido={dialogo.pedido} onCerrar={cerrarDialogo} />}
      <div role="region" aria-label="Pedidos de venta" className="min-h-0 flex-1 overflow-auto rounded-md border border-borde-input bg-superficie">
        {cuerpo}
      </div>
    </div>
  )
}
