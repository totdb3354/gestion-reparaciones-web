import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import type { Blocker } from 'react-router'
import type { ReparacionResumen } from '@/shared/api/client'
import { useClientes } from '@/shared/api/clientes'
import { useEstadoNsys } from '@/shared/api/nsys'
import { esErrorGestionadoGlobalmente, mensajeDeError } from '@/shared/api/errors'
import { useAlerta } from '@/shared/ui/AlertaProvider'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { GuardiaAtras } from '@/shared/ui/GuardiaAtras'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/shared/ui/dialog'
import { useAvisoAlSalir } from '@/shared/lib/useAvisoAlSalir'
import { useEsMovil } from '@/shared/lib/movil'
import { cn } from '@/shared/lib/utils'
import { useTecnicos } from '../../api'
import { crearClavesIdempotencia } from '@/shared/lib/clavesIdempotencia'
import { useCargaTecnicos } from '../api'
import { useGuardarLote } from './api'
import { construirLote } from './lote'
import { PanelPulido } from './PanelPulido'
import { PanelRico } from './PanelRico'
import { PanelPulidoMovil } from './movil/PanelPulidoMovil'
import { PanelRicoMovil } from './movil/PanelRicoMovil'
import { usePasoMovil } from './movil/usePasoMovil'
import { useEfectosModal } from './useEfectosModal'
import { contadorPestana, resumenBarra, totalEscaneados } from './estado/derivados'
import { reducir } from './estado/reductor'
import { estadoInicial, type Efecto, type Pestana } from './estado/tipos'

type Props = { tabla: ReparacionResumen[]; onCerrar: () => void; onInteraccion: (abierta: boolean) => void }

const PESTANAS: { p: Pestana; etiqueta: string }[] = [
  { p: 'REPARACION', etiqueta: 'Reparación' }, { p: 'GLASS', etiqueta: 'Glass' }, { p: 'PULIDO', etiqueta: 'Pulido' }]
const CATEGORIA: Record<string, string> = { R: 'Reparación', G: 'Glass', P: 'Pulido' }
/** Cola vacía estable: mientras cargan los clientes no se consume ningún efecto (ver abajo). */
const SIN_EFECTOS: Efecto[] = []

/* Mientras haya IMEIs en las colas, Atrás (y Adelante) del navegador no cierran el modal en silencio: GuardiaAtras (shared)
 * para la navegación y el modal enseña la misma confirmación "Descartar" que al cerrarlo. */

/** Modal "Asignar trabajos" (abrirFormularioAsignacion del JavaFX). Nada se escribe hasta "Guardar (N)", salvo el
 *  modelo decidido a mano (D3). La tabla de detrás queda congelada mientras está abierto. */
export function AsignarTrabajosDialog({ tabla, onCerrar, onInteraccion }: Props) {
  const [estado, dispatch] = useReducer(reducir, tabla, (t) =>
    estadoInicial(t.map((r) => ({ idRep: r.idRep, imei: r.imei, idTec: r.idTec, nombreTecnico: r.nombreTecnico }))))
  const { data: tecnicos = [] } = useTecnicos(true)
  const { data: carga } = useCargaTecnicos(true)
  const { data: clientes = [], isPending: cargandoClientes } = useClientes()
  // 0.9.23: la hora del último Items para «no está en NSYS» (la misma consulta que el indicador de la barra superior).
  const { data: estadoNsys } = useEstadoNsys()
  const idsClientes = useMemo(() => new Set(clientes.map((c) => c.idCli)), [clientes])
  // D6: el lookup y el cliente de pulido filtran el cliente de BD contra `idsClientes` al lanzarse; lanzados antes de
  // que llegue la lista lo perderían en silencio. La cola del reductor espera hasta entonces (si la consulta falla,
  // sigue adelante sin clientes, como el JavaFX con la lista vacía).
  useEfectosModal(cargandoClientes ? SIN_EFECTOS : estado.efectos, dispatch, idsClientes)
  useEffect(() => { onInteraccion(true); return () => onInteraccion(false) }, [onInteraccion])

  const guardarLote = useGuardarLote()
  // Una clave por intento de guardado: el reintento tras un fallo (mismo cuerpo) reutiliza la clave, así el servidor
  // no duplica lo que quizá sí escribió; tras un éxito el modal se cierra y la siguiente apertura empieza de cero.
  const [claves] = useState(() => crearClavesIdempotencia())
  const [descartar, setDescartar] = useState(false)
  // Atrás del navegador con IMEIs en las colas: el bloqueo que para la navegación hasta que se confirme o cancele.
  const [bloqueo, setBloqueo] = useState<Blocker | null>(null)
  // Móvil (spec 2026-12-21): por pasos, lista → detalle de un IMEI → lista. En un detalle, Atrás vuelve a la lista en vez de
  // preguntar «Descartar». Se decide al recibir el bloqueo de GuardiaAtras y ese bloqueo no se guarda. react-router aplica
  // `reset()` en una transición y `volver()` es una actualización normal: hasta que llega el bloqueo nuevo («unblocked»),
  // GuardiaAtras puede volver a entregar el MISMO objeto «blocked» (su efecto se repite si cambia `onBloqueo` o se remonta),
  // y ya en la lista se guardaría y montaría el «Descartar» un instante. Por eso:
  //  - `yaAtendido` recuerda el bloqueo al que ya se le hizo `reset()` y lo ignora si vuelve (mantiene su identidad hasta que
  //    cambia el estado del router);
  //  - `recibirBloqueo` es estable (lee el paso por una ref), así el efecto de GuardiaAtras no se repite a cada escaneo.
  const movil = useEsMovil()
  const pasos = usePasoMovil(estado)
  const { volver } = pasos
  const enDetalleMovil = movil && pasos.paso.tipo !== 'lista'
  const yaAtendido = useRef<Blocker | null>(null)
  const pasoAhora = useRef({ enDetalleMovil, volver })
  // Layout: corre antes que los efectos normales de los hijos (el de GuardiaAtras) del mismo commit.
  useLayoutEffect(() => { pasoAhora.current = { enDetalleMovil, volver } }, [enDetalleMovil, volver])
  const recibirBloqueo = useCallback((b: Blocker | null) => {
    if (b !== null && b === yaAtendido.current) return
    if (b?.state === 'blocked' && pasoAhora.current.enDetalleMovil) {
      yaAtendido.current = b
      b.reset()
      pasoAhora.current.volver()
      return
    }
    setBloqueo(b)
  }, [])
  const atrasBloqueado = bloqueo?.state === 'blocked' && !enDetalleMovil
  const { mostrarError, mostrarAviso } = useAlerta()
  const barra = resumenBarra(estado)
  const guardando = guardarLote.isPending
  const total = totalEscaneados(estado)
  // F5, cerrar la pestaña o salir de la web con IMEIs en las colas: el navegador pregunta (nada se ha guardado aún).
  useAvisoAlSalir(total > 0)

  const pedirCierre = () => {
    if (guardando) return
    if (total === 0) onCerrar()
    else setDescartar(true)
  }

  const guardar = async () => {
    const cuerpo = construirLote(estado)
    const clave = claves.para('lote', cuerpo)
    try {
      const r = await guardarLote.mutateAsync({ cuerpo, clave })
      claves.hecha('lote')
      onCerrar()
      if (r.conflictos.length > 0)
        mostrarAviso('Aviso', 'Algunas asignaciones no se crearon:\n\n' + r.conflictos
          .map((c) => `• ${c.imei} → ${c.nombreTecnico} (ya asignado · ${CATEGORIA[c.categoria] ?? c.categoria})`).join('\n'))
    } catch (e) {
      if (!esErrorGestionadoGlobalmente(e)) mostrarError(mensajeDeError(e))
    }
  }

  const panel = { estado, dispatch, tecnicos, carga: carga?.pedidos ?? [], clientes, ultimoItems: estadoNsys?.ultimaExportacion ?? null }

  return (
    <>
      <Dialog open onOpenChange={(abierto) => { if (!abierto) pedirCierre() }}>
        <DialogContent className="max-h-[calc(100vh-24px)] w-[calc(100vw-32px)] max-w-[720px] overflow-y-auto bg-fondo-vista p-[26px] max-md:p-3">
          <DialogTitle className="text-[20px] font-bold text-azul-medio">Asignar trabajos</DialogTitle>
          <DialogDescription className="text-[11px] text-azul-gris">
            Elige el tipo, escanea IMEIs y configúralos. Los técnicos se mantienen entre IMEIs. Se guardan todos al final.
          </DialogDescription>
          {/* toggle-pill del JavaFX: las clases que llevaba el toggle Pedidos | Total de la ventana de carga (el panel de la 0.9.20 usa ToggleAlcance, más pequeño) */}
          <div className="inline-flex max-md:flex max-md:w-full" role="group" aria-label="Tipo de trabajo">
            {PESTANAS.map(({ p, etiqueta }, i) => {
              const c = contadorPestana(estado, p)
              const activa = estado.pestana === p
              return (
                <button key={p} type="button" aria-pressed={activa}
                  onClick={() => dispatch({ tipo: 'CAMBIAR_PESTANA', pestana: p })}
                  className={cn('flex items-center gap-1.5 border border-pill-borde px-3.5 py-[5px] text-[12px] font-bold max-md:min-h-11 max-md:flex-1 max-md:justify-center max-md:text-[14px]',
                    i === 0 ? 'rounded-l-3xl' : '-ml-px', i === PESTANAS.length - 1 && 'rounded-r-3xl',
                    activa ? 'border-azul-noche bg-azul-noche text-superficie' : 'bg-pill-bg text-azul-gris hover:bg-azul-medio/8')}>
                  {etiqueta}
                  {c.total > 0 && (
                    <span className={cn('rounded-[10px] px-[7px] text-[10.5px] font-bold',
                      c.pendientes > 0 ? 'bg-cola-roja-bg text-cola-roja' : 'bg-badge-neutro-bg text-azul-gris')}>{c.total}</span>
                  )}
                </button>
              )
            })}
          </div>
          {estado.avisoPrediccion && (
            <div role="status" className="flex items-center gap-2 text-[11px] text-texto-error">
              No se pudo calcular la glass automática; asígnala a mano.
              <button type="button" aria-label="Cerrar aviso" onClick={() => dispatch({ tipo: 'CERRAR_AVISO_PREDICCION' })}>✕</button>
            </div>
          )}
          {movil ? (
            estado.pestana === 'PULIDO'
              ? <PanelPulidoMovil {...panel} detalle={pasos.paso.tipo === 'detalle-pulido' ? pasos.paso.seq : null} onAbrir={pasos.abrirPulido} onVolver={volver} />
              : <PanelRicoMovil {...panel} detalle={pasos.paso.tipo === 'detalle-rico'} onAbrir={pasos.abrirRico} onVolver={volver} />
          ) : estado.pestana === 'PULIDO' ? <PanelPulido {...panel} /> : <PanelRico {...panel} />}
          {(!movil || pasos.paso.tipo === 'lista') && (
            <div data-barra-inferior className="flex items-center gap-3 border-t border-borde-input pt-3.5 max-md:sticky max-md:bottom-0 max-md:-mx-3 max-md:bg-fondo-vista max-md:px-3 max-md:pb-3">
              <span className="text-[12px] font-bold text-azul-gris">{barra.texto}</span>
              <div className="flex-1" />
              <button type="button" disabled={!barra.guardarHabilitado || guardando} onClick={() => void guardar()}
                className="rounded-md bg-azul-medio px-[22px] py-[11px] text-[14px] font-bold text-superficie disabled:opacity-50 max-md:h-12">
                {guardando ? 'Guardando…' : `Guardar (${barra.n})`}
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>
      {total > 0 && <GuardiaAtras activa={!guardando} onBloqueo={recibirBloqueo} />}
      <ConfirmDialog abierto={descartar || atrasBloqueado} titulo="Descartar" descripcion={`Se descartarán los ${total} IMEIs escaneados.`}
        textoAccion="Descartar"
        onConfirmar={() => {
          // Desde el Atrás también se cierra el modal (y con él sus colas) antes de dejar seguir la navegación, por si la ruta
          // de destino mantuviera montada la página.
          onCerrar()
          if (bloqueo?.state === 'blocked') bloqueo.proceed()
        }}
        onCancelar={() => { if (bloqueo?.state === 'blocked') bloqueo.reset(); setDescartar(false) }} />
    </>
  )
}
