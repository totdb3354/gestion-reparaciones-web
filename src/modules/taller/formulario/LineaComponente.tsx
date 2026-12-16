import { useState, type Dispatch } from 'react'
import { cn } from '@/shared/lib/utils'
import { ComboNavy } from '@/shared/ui/ComboNavy'
import { PREFIJO_CHASIS, PREFIJOS_CON_COLOR } from '../lib/colores'
import { DialogoObservacionFila } from './DialogoObservacionFila'
import { DialogoSolicitarPieza } from './DialogoSolicitarPieza'
import {
  botonDerecho, botonNueva, chasisResaltados, filaEditadaInvalida, marcaPieza, muestraEleccion, previsionStock, reutilizadaJuntoASolicitud,
  stockDe, type AccionFormulario, type BotonDerecho, type EstadoFormulario, type FilaEstado,
} from './estado'
import { TEXTO_SIN_COLOR, opcionesSku } from './opcionesSku'
import { CLASES_ESTADO, CLASES_MARCA, COLOR_TENDENCIA, TEXTO_MARCA, estadoDeFila } from './presentacionFila'
import { SubFilaAgotado } from './SubFilaAgotado'

type Props = {
  estado: EstadoFormulario
  fila: FilaEstado
  dispatch: Dispatch<AccionFormulario>
  onGuardarFila: (prefijo: string) => void
  abierta: boolean
  onAlternar: () => void
}

/** Botón grande del móvil (44 px). */
const CLASE_GRANDE = 'h-11 flex-1 cursor-pointer rounded-md border-[1.5px] bg-superficie text-[14px] font-bold disabled:cursor-default disabled:opacity-40'

/** El botón derecho de la fila cuando es una etiqueta: va en la línea cerrada, a la derecha. */
function etiquetaEstado(boton: BotonDerecho): { texto: string; clase: string } | null {
  switch (boton.tipo) {
    case 'guardada': return { texto: boton.texto, clase: 'text-recibido-text' }
    case 'enCamino': return { texto: '⚠ En camino', clase: 'text-tipo-reparacion-text' }
    case 'recibido': return { texto: '✓ Recibido', clase: 'text-recibido-text' }
    case 'yaReparado': return { texto: '✓  Ya reparado', clase: 'text-verde-ok' }
    default: return null
  }
}

/** Un componente del formulario en el móvil (spec 2026-12-15): una línea (nombre, marca, cantidad, estado) que al tocarla se
 *  abre con los controles apilados. No decide nada: lo mismo que `FilaComponente`, con los mismos selectores y `dispatch`. */
export function LineaComponente({ estado, fila, dispatch, onGuardarFila, abierta, onAlternar }: Props) {
  const [dialogoObservacion, setDialogoObservacion] = useState(false)
  const [dialogoSolicitar, setDialogoSolicitar] = useState(false)
  const { prefijo, nombre: tipo } = fila
  const estadoFila = estadoDeFila(fila)
  const sinSku = estadoFila === 'sinSku'
  const inerte = sinSku || estadoFila === 'guardada'
  const abiertaDeVerdad = abierta && !sinSku
  const invalida = fila.rol === 'editada' && filaEditadaInvalida(estado)
  const marca = marcaPieza(fila)
  const boton = botonDerecho(estado, fila)
  const etiqueta = etiquetaEstado(boton)
  const prevision = previsionStock(estado, fila)
  const stock = stockDe(fila)
  const nueva = fila.eleccion === 'nueva'
  const izquierda = botonNueva(estado, fila)
  const solicitar = () => (fila.idCom === null ? dispatch({ tipo: 'ELEGIR', prefijo, eleccion: 'nueva' }) : setDialogoSolicitar(true))
  const idDetalle = `detalle-${prefijo}`

  return (
    <div data-testid={`linea-${prefijo}`} data-estado={estadoFila}
      className={cn('border-b', CLASES_ESTADO[estadoFila], abiertaDeVerdad && 'bg-superficie shadow-[inset_4px_0_0_var(--color-azul-medio)]')}>
      <button type="button" data-testid={`alternar-${prefijo}`} aria-expanded={abiertaDeVerdad} aria-controls={abiertaDeVerdad ? idDetalle : undefined}
        disabled={sinSku} onClick={onAlternar}
        className="flex min-h-[52px] w-full cursor-pointer items-center gap-2 bg-transparent px-3 text-left disabled:cursor-default">
        <span className="min-w-0 flex-1 text-[14.5px] font-semibold text-texto-incidencia">{tipo}</span>
        {marca !== null && (
          <span data-testid={`marca-${prefijo}`} className={cn('rounded-xl px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap', CLASES_MARCA[marca.tipo])}>
            {TEXTO_MARCA[marca.tipo]}
          </span>
        )}
        <span data-testid={`contador-${prefijo}`}
          className={cn('w-7 text-center font-[family-name:Inter,system-ui,sans-serif] text-[20px]', invalida ? 'font-bold text-rojo-cancelar' : fila.cantidad > 0 || fila.eleccion !== null ? 'text-texto-incidencia' : 'text-gris-borde')}>
          {fila.eleccion === 'reutilizada' ? '—' : fila.cantidad}
        </span>
        {etiqueta !== null && (
          <span data-testid={`estado-${prefijo}`} className={cn('text-[11.5px] font-bold whitespace-pre', etiqueta.clase)}>{etiqueta.texto}</span>
        )}
        <span aria-hidden="true" className={cn('w-3.5 text-center text-[18px] text-gris-borde transition-transform', abiertaDeVerdad && 'rotate-90')}>›</span>
      </button>

      {abiertaDeVerdad && (
        <div id={idDetalle} className="flex flex-col gap-2.5 px-3 pt-1 pb-3.5">
          {muestraEleccion(fila) ? (
            <div className="flex gap-2">
              {izquierda === 'solicitar' ? (
                <button type="button" aria-label={`Solicitar pieza ${tipo}`} disabled={inerte} onClick={solicitar}
                  className={cn(CLASE_GRANDE, 'border-ambar bg-form-agotado-bg text-form-agotado-text')}>
                  Solicitar pieza
                </button>
              ) : (
                <button type="button" aria-label={`Nueva ${tipo}`} disabled={inerte || izquierda === 'deshabilitada'}
                  onClick={() => dispatch({ tipo: 'ELEGIR', prefijo, eleccion: 'nueva' })}
                  className={cn(CLASE_GRANDE, 'border-azul-noche text-azul-noche')}>
                  + Nueva
                </button>
              )}
              <button type="button" aria-label={`Reutilizada ${tipo}`} disabled={inerte || !fila.controles.reutilizado}
                onClick={() => dispatch({ tipo: 'ELEGIR', prefijo, eleccion: 'reutilizada' })}
                className={cn(CLASE_GRANDE, 'border-recibido-text text-recibido-text')}>
                ↺ Reutilizada
              </button>
            </div>
          ) : (
            <ComboNavy
              aria-label={`SKU de ${tipo}`}
              valor={fila.idCom === null ? null : String(fila.idCom)}
              opciones={opcionesSku(fila, prefijo === PREFIJO_CHASIS ? chasisResaltados(estado) : new Set())}
              onChange={(valor) => dispatch({ tipo: 'CAMBIAR_SKU', prefijo, idCom: Number(valor) })}
              textoVacio={PREFIJOS_CON_COLOR.includes(prefijo) && fila.opciones.length > 0 && fila.rol === 'normal' ? TEXTO_SIN_COLOR : '—'}
              ancho="full"
              grande
              visibles={8}
              disabled={inerte || !fila.controles.sku}
            />
          )}

          <div className="flex items-center gap-2.5">
            <span data-testid={`stock-${prefijo}`} className={cn('flex-1 text-[13px] text-azul-gris', prevision !== null && ['font-bold', COLOR_TENDENCIA[prevision.tendencia]])}>
              {`Stock ${prevision !== null ? prevision.texto : (stock ?? '—')}`}
            </span>
            {nueva && (
              <>
                <button type="button" aria-label={`Restar ${tipo}`} disabled={inerte || !fila.controles.menos} onClick={() => dispatch({ tipo: 'RESTAR', prefijo })}
                  className="size-11 cursor-pointer rounded-md bg-gris-disabled text-[20px] font-bold disabled:cursor-default disabled:opacity-35">−</button>
                <span className="min-w-7 text-center font-[family-name:Inter,system-ui,sans-serif] text-[22px]">{fila.cantidad}</span>
                <button type="button" aria-label={`Sumar ${tipo}`} disabled={inerte || !fila.controles.mas} onClick={() => dispatch({ tipo: 'SUMAR', prefijo })}
                  className="size-11 cursor-pointer rounded-md bg-gris-disabled text-[20px] font-bold disabled:cursor-default disabled:opacity-35">+</button>
              </>
            )}
          </div>

          {marca !== null && marca.quitar && !inerte && (
            <button type="button" aria-label={`Volver atrás ${tipo}`} onClick={() => dispatch({ tipo: 'VOLVER', prefijo })}
              className="min-h-11 cursor-pointer self-start bg-transparent px-0 text-[13px] text-azul-gris underline">
              × Volver atrás (la fila queda como al principio)
            </button>
          )}
          {reutilizadaJuntoASolicitud(fila) && (
            <button type="button" aria-label={`Reutilizada ${tipo}`} onClick={() => dispatch({ tipo: 'ELEGIR', prefijo, eleccion: 'reutilizada' })}
              className={cn(CLASE_GRANDE, 'flex-none border-recibido-text text-recibido-text')}>
              ↺ Reutilizada
            </button>
          )}

          <SubFilaAgotado estado={estado} fila={fila} dispatch={dispatch} />

          {fila.observacion === null ? (
            <button type="button" disabled={inerte || !fila.controles.observacion} onClick={() => setDialogoObservacion(true)}
              className="flex h-11 cursor-pointer items-center gap-1.5 self-start rounded-md bg-form-obs-bg px-3 text-[13px] text-gris-disabled disabled:cursor-default disabled:opacity-40">
              <img src="/editar.png" alt="" className="h-4 w-4" />
              Añadir observación
            </button>
          ) : (
            <div className="flex min-h-11 items-center gap-2">
              <span className="min-w-0 flex-1 text-[13.5px] break-words whitespace-pre-wrap text-texto-incidencia">{fila.observacion}</span>
              <button type="button" aria-label={`Borrar observación de ${tipo}`} disabled={inerte || !fila.controles.observacion}
                onClick={() => dispatch({ tipo: 'BORRAR_OBSERVACION', prefijo })}
                className="size-11 shrink-0 cursor-pointer bg-transparent disabled:cursor-default disabled:opacity-40">
                <img src="/borrar.png" alt="" className="mx-auto h-5 w-5" />
              </button>
            </div>
          )}

          {boton.tipo === 'guardarFila' && (
            <button type="button" data-testid={`boton-derecho-${prefijo}`} disabled={boton.deshabilitado} onClick={() => onGuardarFila(prefijo)}
              className="h-11 w-full cursor-pointer rounded-md bg-azul-noche text-[14px] font-bold text-superficie disabled:cursor-default disabled:opacity-50">
              {boton.texto}
            </button>
          )}
        </div>
      )}

      <DialogoObservacionFila
        abierto={dialogoObservacion}
        tipo={tipo}
        inicial={fila.observacion ?? ''}
        onGuardar={(texto) => { dispatch({ tipo: 'PONER_OBSERVACION', prefijo, texto }); setDialogoObservacion(false) }}
        onCancelar={() => setDialogoObservacion(false)}
      />
      <DialogoSolicitarPieza
        abierto={dialogoSolicitar}
        tipo={tipo}
        variante="sinStock"
        stock={0}
        inicial=""
        onConfirmar={(descripcion) => { dispatch({ tipo: 'CONFIRMAR_AGOTADO', prefijo, descripcion }); setDialogoSolicitar(false) }}
        onCancelar={() => setDialogoSolicitar(false)}
      />
    </div>
  )
}
