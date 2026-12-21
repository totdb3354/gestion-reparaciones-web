import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import type { FilaVista } from '@/shared/api/client'
import { cn } from '@/shared/lib/utils'
import { estadoPedidos } from './estado'
import { AyudaPedidos } from './AyudaPedidos'
import { DescargarBuscar } from './DescargarBuscar'
import { PildoraAsociacion } from './PildoraAsociacion'
import { PildoraFuentes } from './PildoraFuentes'
import { HojaFiltrosPedidos, type PropsHojaFiltrosPedidos } from './HojaFiltrosPedidos'
import { ListaPedidosMovil } from './ListaPedidosMovil'
import { DetallePedidoMovil } from './DetallePedidoMovil'
import { avisoImeiMovil } from './textosMovil'
import type { Contador } from './filas'

export type DatosPedidosMovil = {
  hoy: string
  /** Las filas que se ven, ya con filtros, vista fija y orden: las de la tabla. */
  vistas: FilaVista[]
  /** Todas las recibidas (el detalle busca aquí su fila, como el panel). */
  recibidas: FilaVista[]
  numeros: Map<number, string>
  /** `vacio`: no hay filas en el periodo o la búsqueda (con su texto); `listo`: hay (aunque los filtros dejen 0). */
  estado: 'cargando' | 'error' | 'vacio' | 'listo'
  textoVacio: string
  buscar: string; onBuscar: (texto: string) => void
  avisoBusqueda: string | null
  buscandoAun: boolean
  contadores: { id: Contador; texto: string; ayuda: string }[]
  contadorPuesto: Contador | null
  onContador: (id: Contador) => void
  /** Los filtros puestos como etiquetas (con «Pendientes fuera del periodo» la primera, si está). */
  etiquetas: { clave: string; texto: string; onQuitar: () => void }[]
  avisoFuera: string | null; onVerFuera: () => void
  avisoImei: string | null; onCerrarAvisoImei: () => void
  hoja: Omit<PropsHojaFiltrosPedidos, 'abierta' | 'onCerrar' | 'nFilas'>
}

const CHIP = 'inline-flex items-center gap-1 rounded-md border border-[#9db8e8] bg-seleccion-suave py-px pr-1 pl-2 text-[12px] font-bold text-[#1d3a78]'

/** Pedidos en el móvil (spec 2026-12-19): cabecera (título, «Filtros (n)», buscador, contadores, etiquetas y avisos) y la lista de
 *  tarjetas; con `?fila=<id>` en la URL, el detalle de esa fila a pantalla completa (así el gesto de atrás vuelve a la lista). Los
 *  datos llegan ya calculados de `PedidosPage`: aquí no hay ninguna regla de Pedidos. */
export function PedidosMovil({ d }: { d: DatosPedidosMovil }) {
  const [hoja, setHoja] = useState(false)
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const idDetalle = Number(params.get('fila')) || null
  // Estable entre pintadas: así `memo(TarjetaPedido)` no repinta todas las tarjetas a cada tecla del buscador.
  const abrir = useCallback((id: number) => {
    estadoPedidos.set((s) => (s.filaAqui === id ? s : { ...s, filaAqui: id }))
    navigate({ search: `?fila=${id}` }, { state: { desdeLista: true } })
  }, [navigate])
  const filaDetalle = idDetalle === null ? null : d.recibidas.find((f) => f.idFila === idDetalle) ?? null
  // La fila del enlace ya no está entre las recibidas (otro periodo, ya no existe): se vuelve a la lista.
  useEffect(() => {
    if (idDetalle !== null && d.estado !== 'cargando' && !filaDetalle) navigate({ search: '' }, { replace: true })
  }, [idDetalle, d.estado, filaDetalle, navigate])
  if (filaDetalle) return <DetallePedidoMovil fila={filaDetalle} numero={d.numeros.get(filaDetalle.idFila)} vistas={d.vistas} />
  return (
    <div className="flex h-[calc(100dvh-var(--spacing-navbar))] flex-col">
      <div className="shrink-0 border-b border-borde-input bg-fondo-vista px-3 pt-3 pb-2">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold text-azul-medio">Pedidos</h1>
          <AyudaPedidos />
          <button type="button" onClick={() => setHoja(true)}
            className="ml-auto min-h-11 cursor-pointer rounded-lg border border-borde-input bg-superficie px-4 text-[14px] font-semibold text-azul-medio">
            {d.hoja.activos > 0 ? `Filtros (${d.hoja.activos})` : 'Filtros'}
          </button>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-2"><DescargarBuscar /><PildoraAsociacion /><PildoraFuentes /></div>
        <input aria-label="Buscar en todo el historial" placeholder="Buscar en todo el historial…" autoComplete="off" value={d.buscar}
          onChange={(e) => d.onBuscar(e.target.value)}
          className="mt-2 h-11 w-full rounded-md border border-borde-input bg-superficie px-3 text-base outline-none" />
        {d.estado === 'listo' && (
          <div role="group" aria-label="Contadores" className="-mx-3 mt-2 flex gap-1.5 overflow-x-auto px-3 pb-1">
            {d.contadores.map((c) => (
              <button key={c.id} type="button" title={c.ayuda} aria-pressed={d.contadorPuesto === c.id} onClick={() => d.onContador(c.id)}
                className={cn('min-h-11 shrink-0 cursor-pointer rounded-xl border px-3 text-[13px] font-bold whitespace-nowrap',
                  d.contadorPuesto === c.id ? 'border-azul-noche bg-azul-noche text-superficie' : 'border-borde-input bg-badge-neutro-bg text-azul-gris')}>{c.texto}</button>
            ))}
          </div>
        )}
        {d.etiquetas.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {d.etiquetas.map((t) => (
              <span key={t.clave} className={CHIP}>
                {t.texto}
                <button type="button" aria-label={`Quitar filtro ${t.texto}`} onClick={t.onQuitar}
                  className="-my-3 -mr-1 inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center text-[14px] leading-none font-bold">✕</button>
              </span>
            ))}
          </div>
        )}
        {d.avisoFuera && (
          <div role="status" aria-label="Pendientes fuera del periodo" className="mt-2 flex items-center gap-2 rounded-md border border-[#f0d58a] bg-[#fff8e1] px-3 py-1.5 text-[13px] text-[#6b4e00]">
            <span className="min-w-0 flex-1">⚠ {d.avisoFuera}</span>
            <button type="button" onClick={d.onVerFuera} className="min-h-11 shrink-0 cursor-pointer rounded-md border border-[#d9b44a] bg-superficie px-3 text-[13px] font-bold">Ver</button>
          </div>
        )}
        {d.avisoImei && (
          <div role="alert" className="mt-2 flex items-start gap-2 rounded-md border border-[#e0a0a0] bg-[#FDE2E2] px-3 py-2 text-[13px] font-bold text-texto-error">
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{avisoImeiMovil(d.avisoImei)}</span>
            <button type="button" aria-label="Cerrar el aviso" onClick={d.onCerrarAvisoImei}
              className="-my-2 -mr-2 inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center text-[15px] leading-none">✕</button>
          </div>
        )}
        {d.avisoBusqueda && <p role="status" className="mt-2 text-[12px] font-bold text-form-agotado-text">{d.avisoBusqueda}</p>}
        {d.buscandoAun && <p role="status" className="mt-2 text-[12px] text-azul-gris">Buscando…</p>}
      </div>
      {d.estado === 'cargando' && <p className="p-4 text-[13px] text-azul-gris">Cargando…</p>}
      {d.estado === 'error' && <p className="p-4 text-[13px] text-azul-gris">No se pudieron cargar los pedidos.</p>}
      {d.estado === 'vacio' && <p className="p-4 text-[13px] text-azul-gris">{d.textoVacio}</p>}
      {d.estado === 'listo' && (d.vistas.length === 0
        ? <p className="p-4 text-[13px] text-azul-gris">Ningún pedido cumple los filtros. Pulsa «Quitar filtros» para verlos todos.</p>
        : <ListaPedidosMovil filas={d.vistas} numeros={d.numeros} hoy={d.hoy} onAbrir={abrir} />)}
      <HojaFiltrosPedidos {...d.hoja} abierta={hoja} onCerrar={() => setHoja(false)} nFilas={d.vistas.length} />
    </div>
  )
}

