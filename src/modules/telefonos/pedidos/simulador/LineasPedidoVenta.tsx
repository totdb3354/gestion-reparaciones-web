import { useCallback, useState, type FormEvent } from 'react'
import type { LineaVentaVista, PedidoVentaVista } from '@/shared/api/client'
import { formatearImporte } from '@/shared/lib/importes'
import { useStore } from '@/shared/lib/store'
import { cn } from '@/shared/lib/utils'
import { Checkbox } from '@/shared/ui/checkbox'
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover'
import { CeldaImei } from '../CeldaImei'
import { estadoPedidos } from '../estado'
import { BOTON_DIALOGO, enContra, estadoLinea, textoPendienteVolcar, type EstadoLinea } from './bloques'
import { usePonerNota, usePonerOk, useResolverConflicto } from './api'

/** VARCHAR de la nota de una línea (lo que cabe en la L de la hoja sin IMEI). */
const MAX_NOTA = 60
const COLUMNAS = ['SKU', 'Cant.', 'Precio', 'IMEI / nota', 'OK', 'Estado', ''] as const
/** Las clases de celda de la tabla de Pedidos (TablaFilas). */
const TD = 'h-8 overflow-hidden border-r border-b border-form-fila-brd px-2.5 py-1 text-ellipsis whitespace-nowrap last:border-r-0'
const TAG = 'inline-block shrink-0 rounded px-1.5 py-px text-[11px] whitespace-nowrap'
const COLOR_ESTADO: Record<EstadoLinea['tipo'], string> = {
  reservado: 'bg-[#eef1f5] text-azul-medio',
  sinStock: 'bg-[#FDECEA] text-[#B71C1C]',
  espera: 'bg-[#FFF3E0] text-[#B45309]',
}

const precio = (n: number | null) => (n === null ? <span className="text-texto-sub italic">sin precio</span> : formatearImporte(n, '€'))
const nombre = (l: LineaVentaVista) => l.fila.sku ?? `línea ${l.fila.idFila}`

/** Las líneas de un pedido de venta: una por móvil (la celda del IMEI es la de Pedidos), su OK, su estado y su nota; debajo de una
 *  línea cambiada en el Simulador, qué hacer; al final, los complementos (en gris, sin celda ni OK). */
export function LineasPedidoVenta({ pedido: p }: { pedido: PedidoVentaVista }) {
  const [abierta, setAbierta] = useState<number | null>(null)
  const [{ fallosImei, noValidos }] = useStore(estadoPedidos)
  // Si la línea abierta ya no se puede editar (o ya no está), se cierra.
  if (abierta !== null && !p.lineas.some((l) => l.fila.idFila === abierta && l.fila.editable)) setAbierta(null)
  // Cerrar una celda que ya no es la abierta no hace nada (el cierre tardío de la anterior no cierra la nueva).
  const onAbrir = useCallback((id: number, abrir: boolean) => setAbierta((a) => (abrir ? id : a === id ? null : a)), [])
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[820px] table-fixed border-separate border-spacing-0 text-[13px] tabular-nums">
        <colgroup>
          <col className="w-[26%]" /><col className="w-[6%]" /><col className="w-[9%]" /><col className="w-[25%]" /><col className="w-[6%]" /><col /><col className="w-9" />
        </colgroup>
        <thead>
          <tr>
            {COLUMNAS.map((c, i) => (
              <th key={i} scope="col" className="border-r border-b border-fila-sep bg-superficie px-2.5 py-1.5 text-left text-[12px] font-bold last:border-r-0">
                {c || <span className="sr-only">Nota</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {p.lineas.map((l) => (
            <FilaLinea key={l.fila.idFila} pedido={p} linea={l} abierta={abierta === l.fila.idFila} onAbrir={onAbrir}
              fallo={fallosImei[l.fila.idFila]} noValido={noValidos[l.fila.idFila]} />
          ))}
          {p.complementos.map((c, i) => (
            <tr key={`c${i}`} data-complemento className="text-azul-gris">
              <td className={cn(TD, 'bg-[#fcfcfd] font-mono text-[12px]')} title={c.sku}>{c.sku}</td>
              <td className={cn(TD, 'bg-[#fcfcfd] text-right')}>{c.cantidad ?? ''}</td>
              <td className={cn(TD, 'bg-[#fcfcfd] text-right')}>{precio(c.precio)}</td>
              <td className={cn(TD, 'bg-[#fcfcfd]')}>—</td>
              <td className={cn(TD, 'bg-[#fcfcfd]')} />
              <td className={cn(TD, 'bg-[#fcfcfd]')} />
              <td className={cn(TD, 'bg-[#fcfcfd]')} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

type PropsFila = {
  pedido: PedidoVentaVista; linea: LineaVentaVista; abierta: boolean; onAbrir: (idFila: number, abrir: boolean) => void
  fallo?: Parameters<typeof CeldaImei>[0]['fallo']; noValido?: Parameters<typeof CeldaImei>[0]['noValido']
}

function FilaLinea({ pedido: p, linea: l, abierta, onAbrir, fallo, noValido }: PropsFila) {
  const f = l.fila
  // Se escribe solo en lo que el ERP sigue (el servidor manda `editable`) y sin facturar.
  const editable = f.editable && !p.facturado
  const ok = usePonerOk()
  const conflicto = useResolverConflicto()
  const motivoSinOk = p.facturado ? 'Este pedido ya está facturado' : !f.editable ? 'El ERP no sigue esta línea' : !f.imei ? 'Para dar el OK hace falta el IMEI' : null
  const estado = estadoLinea(p, l)
  const volcar = textoPendienteVolcar(l)
  // Agotó los intentos de volcarla (y no está en conflicto, que tiene su propio aviso): ya no se reintenta sola.
  const errorVolcado = l.errorVolcado && !l.conflictoColumna
  // M-6: falló pero aún se reintenta: el motivo se enseña a la vista desde el primer intento (antes solo en el `title`).
  const reintentando = l.pendiente && !!l.ultimoError && !errorVolcado && !l.conflictoColumna
  const td = cn(TD, l.ok && 'bg-[#f6fbf6]')
  return (
    <>
      <tr data-linea={f.idFila}>
        <td className={cn(td, 'font-mono text-[12px]')} title={f.sku ?? undefined}>{f.sku}</td>
        <td className={cn(td, 'text-right')}>1</td>
        <td className={cn(td, 'text-right')}>{precio(l.precio)}</td>
        <CeldaImei fila={f} abierta={abierta} fallo={fallo} noValido={noValido} onAbrir={onAbrir} nota={l.nota} />
        <td className={td}>
          <span title={motivoSinOk ?? (l.ok ? 'Quitar el OK' : 'Dar el OK: se escribe «OK» en la hoja')} className="inline-flex align-middle">
            <Checkbox aria-label={`OK de ${nombre(l)}`} checked={l.ok} disabled={motivoSinOk !== null || ok.isPending}
              onCheckedChange={(v) => ok.mutate({ idFila: f.idFila, ok: v === true })} />
          </span>
        </td>
        <td className={td}>
          <div className="flex items-center gap-1 overflow-hidden">
            {estado && <span className={cn(TAG, COLOR_ESTADO[estado.tipo])}>{estado.texto}</span>}
            {l.avisoPrecio && (
              <span data-tono={enContra(l.avisoPrecio) ? 'contra' : 'favor'} title={l.avisoPrecio}
                className={cn(TAG, 'max-w-[220px] cursor-help truncate', enContra(l.avisoPrecio) ? 'bg-[#FDECEA] text-[#B71C1C]' : 'bg-[#E8F5E9] text-[#2E7D32]')}>
                {enContra(l.avisoPrecio) && '⚠ '}{l.avisoPrecio}
              </span>
            )}
            {l.conflictoColumna && <span className={cn(TAG, 'bg-[#c2410c] text-superficie')}>Cambiada en el Simulador</span>}
            {errorVolcado && <span title={volcar ?? undefined} className={cn(TAG, 'bg-[#FDECEA] text-[#B71C1C]')}>⚠ sin volcar</span>}
            {volcar && !errorVolcado && <span title={volcar} className={cn(TAG, 'bg-[#f1f3f6] text-azul-gris')}>⏳ pendiente de volcar</span>}
          </div>
        </td>
        <td className={cn(td, 'px-1 text-center')}>
          {editable && !f.imei && <BotonNota linea={l} />}
        </td>
      </tr>
      {l.conflictoColumna && (
        <tr>
          <td colSpan={COLUMNAS.length} className="border-b border-form-fila-brd p-0">
            <div data-conflicto className="flex flex-wrap items-center gap-2 border-y border-[#fdba74] bg-[#fff7ed] py-1.5 pr-3 pl-8 text-[12px] text-azul-noche">
              <b>Cambiada en el Simulador:</b>{' '}el ERP tenía <code className="font-mono">{l.conflictoErp || '(vacía)'}</code>, en la hoja pone{' '}
              <code className="font-mono">{l.conflictoHoja || '(vacía)'}</code>. El ERP no la pisa.
              <button type="button" disabled={conflicto.isPending || p.facturado} onClick={() => conflicto.mutate({ idFila: f.idFila, quedarse: 'HOJA' })}
                className={`${BOTON_DIALOGO} border-borde-input bg-superficie text-azul-medio`}>Quedarme con lo de la hoja</button>
              <button type="button" disabled={conflicto.isPending || p.facturado} onClick={() => conflicto.mutate({ idFila: f.idFila, quedarse: 'ERP' })}
                className={`${BOTON_DIALOGO} border-azul-noche bg-azul-noche text-crema`}>Volver a escribir lo del ERP</button>
            </div>
          </td>
        </tr>
      )}
      {reintentando && (
        <tr>
          <td colSpan={COLUMNAS.length} className="border-b border-form-fila-brd p-0">
            <div data-reintento-volcado className="flex flex-wrap items-center gap-2 border-y border-[#fde68a] bg-[#fffbeb] py-1.5 pr-3 pl-8 text-[12px] text-azul-noche">
              <span><b>Aún no se ha podido volcar a la hoja</b> ({l.intentos} {l.intentos === 1 ? 'intento' : 'intentos'}): {l.ultimoError}. El ERP lo sigue reintentando solo.</span>
            </div>
          </td>
        </tr>
      )}
      {errorVolcado && (
        <tr>
          <td colSpan={COLUMNAS.length} className="border-b border-form-fila-brd p-0">
            <div data-error-volcado className="flex flex-wrap items-center gap-2 border-y border-[#f5c2c0] bg-[#FDECEA] py-1.5 pr-3 pl-8 text-[12px] text-azul-noche">
              <span><b>No se pudo volcar a la hoja</b> tras {l.intentos} intentos{l.ultimoError ? `: ${l.ultimoError}` : ''}. El ERP ya no lo reintenta solo.</span>
              <button type="button" disabled={conflicto.isPending || p.facturado} onClick={() => conflicto.mutate({ idFila: f.idFila, quedarse: 'ERP' })}
                className={`${BOTON_DIALOGO} border-azul-noche bg-azul-noche text-crema`}>Volver a escribir lo del ERP</button>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

/** ✎: la nota de una línea sin IMEI (va a la L de la hoja). Vacía, se quita. */
function BotonNota({ linea: l }: { linea: LineaVentaVista }) {
  const [abierto, setAbierto] = useState(false)
  const [texto, setTexto] = useState(l.nota ?? '')
  const poner = usePonerNota()
  const guardar = (e: FormEvent) => {
    e.preventDefault()
    const limpia = texto.trim()
    poner.mutate({ idFila: l.fila.idFila, nota: limpia === '' ? null : limpia }, { onSuccess: () => setAbierto(false) })
  }
  return (
    <Popover open={abierto} onOpenChange={(o) => { setAbierto(o); if (o) setTexto(l.nota ?? '') }}>
      <PopoverTrigger asChild>
        <button type="button" aria-label={`Nota de ${nombre(l)}`} title="Escribir una nota (sin IMEI)"
          className="size-6 cursor-pointer rounded text-[13px] text-azul-medio hover:bg-seleccion-suave">✎</button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-2">
        <form onSubmit={guardar} className="flex flex-col gap-1.5">
          <input autoFocus aria-label="Nota de la línea" value={texto} maxLength={MAX_NOTA} placeholder="Llega el 29, falta confirmar color…"
            onChange={(e) => setTexto(e.target.value)}
            className="h-8 rounded-md border border-borde-input bg-superficie px-2 text-[12.5px] outline-none focus:border-[#2f6fe0]" />
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-texto-sub">{texto.length}/{MAX_NOTA}</span>
            <span className="flex-1" />
            <button type="submit" disabled={poner.isPending} className={`${BOTON_DIALOGO} border-azul-noche bg-azul-noche text-crema`}>Guardar</button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
}
