import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { FilaVista } from '@/shared/api/client'
import { useStore } from '@/shared/lib/store'
import { cn } from '@/shared/lib/utils'
import { estadoPedidos, type FalloImei } from './estado'
import { textoNoValido, type NoValido } from './noValidos'
import { CIFRAS_IMEI } from './imei'
import { ListaRecomendados, MENSAJE_CORTO } from './CeldaImei'
import { AccionesFila, DatosDelMovil, DatosDelPedido, Historial, Titulo } from './PanelFila'
import { useCampoImei } from './useCampoImei'
import { avisoImeiMovil, textoFalloMovil } from './textosMovil'
import { pedidoVisible, siguienteSinImei } from './filas'

const BOTON = 'min-h-11 cursor-pointer rounded-lg border px-4 text-[14px] font-semibold disabled:cursor-default disabled:opacity-60'

/** El campo del IMEI en el móvil: las mismas reglas que la celda (`useCampoImei`), a 16 px, con «Guardar», «Guardar igual» y los
 *  recomendados dentro de la página. Tocar un recomendado lo guarda (como en el escritorio). No salta solo a la siguiente fila.
 *  `onCerrar` lo llama el hook cuando la celda del escritorio se cerraría (guardado bien, lectura no válida o 409 de «otra persona lo
 *  cambió»): tras el 409 el campo tiene que cerrarse, porque su `imeiAnterior` se quedó viejo y cada «Guardar» volvería a dar 409. */
export function CampoImeiMovil({ fila, fallo, noValido, onCerrar, onGuardado }: { fila: FilaVista; fallo?: FalloImei; noValido?: NoValido; onCerrar: () => void; onGuardado: () => void }) {
  const c = useCampoImei({ fila, fallo, noValido, onCerrar, onGuardado })
  const textoFallo = textoFalloMovil(fallo)
  return (
    <div>
      <div className={cn('flex items-center gap-2 rounded-md border px-3', c.enRojo ? 'border-[#e0a0a0] bg-[#FDE2E2]' : 'border-borde-input bg-superficie')}>
        <input aria-label="IMEI" inputMode="numeric" pattern="[0-9]*" autoComplete="off" value={c.texto} readOnly={c.guardando}
          placeholder={fila.imei ? 'Escribe otro, o vacíalo y Guardar para quitarlo' : 'Escribe o pega el IMEI'}
          onChange={(e) => c.cambiar(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); c.enviar() } }}
          className="h-11 min-w-0 flex-1 bg-transparent font-mono text-base outline-none placeholder:font-sans placeholder:text-[14px] placeholder:text-texto-sub placeholder:italic" />
        <span aria-hidden="true" data-contador className={cn('shrink-0 font-mono text-[12px]', c.enRojo ? 'font-bold text-texto-error' : 'text-azul-gris')}>{c.texto.length}/{CIFRAS_IMEI}</span>
      </div>
      {c.corto && <p role="alert" className="mt-1 text-[13px] font-bold text-texto-error">{MENSAJE_CORTO}</p>}
      {c.lecturaMala && noValido && <p className="mt-1 text-[13px] font-bold text-texto-error">{textoNoValido(noValido).largo}</p>}
      {!c.lecturaMala && textoFallo && <p className="mt-1 text-[13px] font-bold text-texto-error">{textoFallo}</p>}
      <div className="mt-2 flex gap-2">
        <button type="button" disabled={c.guardando} onClick={c.enviar} className={cn(BOTON, 'flex-1 border-azul-noche bg-azul-noche text-superficie')}>
          {c.guardando ? 'Guardando…' : 'Guardar'}
        </button>
        {c.lecturaMala && noValido?.motivo === 'luhn' && (
          <button type="button" disabled={c.guardando} onClick={() => c.guardar(c.texto)} className={cn(BOTON, 'border-[#e0a0a0] bg-superficie text-texto-error')}>Guardar igual</button>
        )}
      </div>
      <button type="button" aria-expanded={c.ver} onClick={() => c.setVer(!c.ver)} className={cn(BOTON, 'mt-2 w-full border-borde-input bg-superficie text-azul-medio')}>
        Recomendados <span aria-hidden="true">{c.ver ? '▴' : '▾'}</span>
      </button>
      {c.ver && (
        <div role="region" aria-label="Recomendados" className="mt-1.5 rounded-md border border-borde-input p-1.5">
          <ListaRecomendados fila={fila} recomendados={c.recomendados} ocupado={c.guardando} onElegir={(imei) => c.guardar(imei)} />
        </div>
      )}
    </div>
  )
}

/** El IMEI de la fila en el detalle: campo si es editable y no tiene IMEI (o si falló, o si se pidió «Cambiar IMEI»); si no, sus datos.
 *  Tras guardar, «✓ Guardado» y «Siguiente sin IMEI →» (la siguiente de la lista, como el salto de la celda). */
function ZonaImei({ fila, vistas }: { fila: FilaVista; vistas: FilaVista[] }) {
  const [{ fallosImei, noValidos }] = useStore(estadoPedidos)
  const fallo = fallosImei[fila.idFila]
  const noValido = noValidos[fila.idFila]
  const [editando, setEditando] = useState(() => !fila.imei)
  const [guardado, setGuardado] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  if (!fila.editable) {
    return (
      <>
        {!fila.imei && fila.imeiReservado && <p className="m-0 mb-1 text-[13px] text-azul-gris">Reservado: <span data-reservado className="font-mono">{fila.imeiReservado}</span></p>}
        <DatosDelMovil fila={fila} />
      </>
    )
  }
  if (guardado) {
    const sig = siguienteSinImei(vistas, fila.idFila, noValidos)
    return (
      <>
        <p className="m-0 mb-1.5 text-[14px] font-bold text-[#2f7d3b]">✓ Guardado</p>
        <DatosDelMovil fila={fila} />
        {sig !== null ? (
          <button type="button" onClick={() => {
            // «La fila en la que estás» pasa a la siguiente: al volver, la lista se coloca en ella.
            estadoPedidos.set((s) => ({ ...s, filaAqui: sig }))
            navigate({ search: `?fila=${sig}` }, { replace: true, state: location.state })
          }}
            className={cn(BOTON, 'mt-2 w-full border-azul-noche bg-azul-noche text-superficie')}>Siguiente sin IMEI →</button>
        ) : <p className="m-0 mt-2 text-[13px] text-azul-gris">No quedan filas sin IMEI</p>}
        <button type="button" onClick={() => { setGuardado(false); setEditando(true) }} className={cn(BOTON, 'mt-2 w-full border-borde-input bg-superficie')}>Cambiar IMEI</button>
      </>
    )
  }
  if (editando || fallo || noValido) {
    return (
      <>
        {/* `onCerrar` deja de editar: tras un 409 se ven los datos con el IMEI recargado y «Cambiar IMEI» abre un campo nuevo (con el
            `imeiAnterior` de ahora). Al guardar bien manda `onGuardado`; con una lectura no válida el campo sigue (por `noValido`). */}
        {fila.imei && <p className="m-0 mb-1.5 text-[13px] text-azul-gris">Ahora: <span data-imei-actual className="font-mono">{fila.imei}</span></p>}
        {fila.imeiReservado && <p className="m-0 mb-1.5 text-[13px] text-azul-gris">Reservado: <span data-reservado className="font-mono">{fila.imeiReservado}</span></p>}
        <CampoImeiMovil key={fila.idFila} fila={fila} fallo={fallo} noValido={noValido} onCerrar={() => setEditando(false)}
          onGuardado={() => { setGuardado(true); setEditando(false) }} />
        {fila.imei && !fallo && !noValido && (
          <button type="button" onClick={() => setEditando(false)} className={cn(BOTON, 'mt-2 w-full border-borde-input bg-superficie')}>No cambiar</button>
        )}
      </>
    )
  }
  return (
    <>
      <DatosDelMovil fila={fila} />
      <button type="button" onClick={() => setEditando(true)} className={cn(BOTON, 'mt-2 w-full border-borde-input bg-superficie')}>Cambiar IMEI</button>
    </>
  )
}

/** El detalle de una fila de Pedidos en el móvil, a pantalla completa (spec 2026-12-19): arriba fijo «← Pedidos» con el pedido y su
 *  n/m; el IMEI, el pedido, los botones del panel (las mismas piezas que `PanelFila`) y el historial. «← Pedidos» (o el gesto de atrás)
 *  vuelve a la lista. */
export function DetallePedidoMovil({ fila, numero, vistas }: { fila: FilaVista; numero?: string; vistas: FilaVista[] }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [{ avisoImei }, setE] = useStore(estadoPedidos)
  const volver = () => ((location.state as { desdeLista?: boolean } | null)?.desdeLista ? navigate(-1) : navigate({ search: '' }, { replace: true }))
  return (
    <div className="flex h-[calc(100dvh-var(--spacing-navbar))] flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b border-borde-input bg-superficie px-3 py-1.5">
        <button type="button" onClick={volver} className="min-h-11 cursor-pointer rounded-lg px-2 text-[14px] font-semibold text-azul-medio">← Pedidos</button>
        <h2 className="m-0 min-w-0 flex-1 truncate text-[16px] font-bold text-azul-medio">
          {pedidoVisible(fila) ?? 'Sin asociar'}{numero && <span className="ml-1.5 text-[12px] font-normal text-azul-gris">{numero}</span>}
        </h2>
      </div>
      {/* Con `key`, «Siguiente sin IMEI →» empieza la fila nueva arriba (no hereda el scroll de la anterior). */}
      <section key={fila.idFila} aria-label="Detalle del pedido" className="min-h-0 flex-1 overflow-y-auto bg-superficie px-4 py-3 text-[13px]">
        {avisoImei && (
          <div role="alert" className="mb-3 flex items-start gap-2 rounded-md border border-[#e0a0a0] bg-[#FDE2E2] px-3 py-2 font-bold text-texto-error">
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{avisoImeiMovil(avisoImei)}</span>
            <button type="button" aria-label="Cerrar el aviso" onClick={() => setE((s) => ({ ...s, avisoImei: null }))}
              className="-my-2 -mr-2 inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center text-[15px] leading-none">✕</button>
          </div>
        )}
        <h3 className="mb-1.5 text-[11px] font-bold tracking-wide text-azul-gris uppercase">El IMEI</h3>
        <ZonaImei key={fila.idFila} fila={fila} vistas={vistas} />
        <div className="mt-4"><DatosDelPedido fila={fila} /></div>
        <AccionesFila fila={fila} />
        <Titulo>Historial</Titulo>
        <Historial fila={fila} sinTope />
      </section>
    </div>
  )
}
