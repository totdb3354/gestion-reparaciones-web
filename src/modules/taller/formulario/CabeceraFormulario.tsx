import type { Dispatch } from 'react'
import { ComboNavy } from '@/shared/ui/ComboNavy'
import { EtiquetaPantallaRota } from '../componentes/EtiquetaPantallaRota'
import { traducirModelo } from '../lib/modelos'
import { ProgresoFormulario } from '../progreso/ProgresoCabecera'
import { etiquetaImei, type AccionFormulario, type EstadoFormulario } from './estado'

type Props = { estado: EstadoFormulario; conflicto: string | null; dispatch: Dispatch<AccionFormulario>; onCerrar: () => void; movil?: boolean }

/** Barra superior (etiqueta IMEI, "Filtrar por modelo:", combo y ✕) y, debajo, las bandas de aviso. No decide nada: el texto
 *  del conflicto llega calculado (`textoConflicto`) y la incidencia es la del estado. whitespace-pre conserva los dobles
 *  espacios de la etiqueta en edición. 1.21.0: el progreso del técnico, salvo en edición; sin él, nada cambia. */
export function CabeceraFormulario({ estado, conflicto, dispatch, onCerrar, movil }: Props) {
  const progreso = estado.modo !== 'editar' && <ProgresoFormulario terminando={estado.guardado.enCurso} />
  if (movil) {
    return (
      <>
        <div className="bg-form-barra-bg px-3 pt-2 pb-2.5">
          <div className="flex items-center gap-2">
            <span className="min-w-0 flex-1 text-[14px] font-bold whitespace-pre-wrap text-azul-medio">{etiquetaImei(estado)}</span>
            {progreso}
            <button type="button" aria-label="Cerrar formulario" onClick={onCerrar} className="size-11 shrink-0 cursor-pointer text-[20px] leading-none font-bold text-azul-gris">
              ✕
            </button>
          </div>
          <div className="mt-1.5">
            <ComboNavy
              aria-label="Filtrar por modelo"
              valor={estado.modelo}
              opciones={estado.modelos.map((m) => ({ valor: m, etiqueta: traducirModelo(m) }))}
              onChange={(modelo) => dispatch({ tipo: 'CAMBIAR_MODELO', modelo })}
              textoVacio="— Selecciona modelo —"
              ancho="full"
              grande
              disabled={estado.modeloBloqueado}
            />
          </div>
        </div>
        <Bandas estado={estado} conflicto={conflicto} />
      </>
    )
  }
  return (
    <>
      <div className="flex items-center gap-4 bg-form-barra-bg px-4 py-2.5">
        <span className="text-[13px] font-bold whitespace-pre text-azul-medio">{etiquetaImei(estado)}</span>
        <span className="flex-1" />
        {progreso}
        <span className="text-[12px] text-azul-gris">Filtrar por modelo:</span>
        <ComboNavy
          aria-label="Filtrar por modelo"
          valor={estado.modelo}
          opciones={estado.modelos.map((m) => ({ valor: m, etiqueta: traducirModelo(m) }))}
          onChange={(modelo) => dispatch({ tipo: 'CAMBIAR_MODELO', modelo })}
          textoVacio="— Selecciona modelo —"
          ancho={180}
          disabled={estado.modeloBloqueado}
        />
        <button type="button" aria-label="Cerrar formulario" onClick={onCerrar} className="cursor-pointer px-1 text-[16px] leading-none font-bold text-azul-gris">
          ✕
        </button>
      </div>
      <Bandas estado={estado} conflicto={conflicto} />
    </>
  )
}

/** La etiqueta «Pantalla rota» del IMEI y las tres bandas de aviso (conflicto, incidencia, borrador): las mismas en escritorio y en móvil. */
function Bandas({ estado, conflicto }: { estado: EstadoFormulario; conflicto: string | null }) {
  return (
    <>
      {estado.pantallaRota && (
        <div className="px-4 py-[5px]">
          <EtiquetaPantallaRota pantallaRota={estado.pantallaRota} />
        </div>
      )}
      {conflicto !== null && (
        <div data-testid="banda-conflicto" className="bg-aviso-conflicto-bg px-4 py-[5px] text-[12px] font-bold text-aviso-conflicto-text">
          {conflicto}
        </div>
      )}
      {estado.incidencia !== null && (
        <div data-testid="banda-incidencia" className="px-4 py-[5px] text-[12px] text-aviso-incidencia-text">
          {`⚠ Resuelve incidencia: ${estado.incidencia}`}
        </div>
      )}
      {estado.borradorRecuperado && (
        // #E3F2FD / #1565C0: mismos hexadecimales que los tokens tipo-reparacion-* (decisión 5 del plan: se reutilizan).
        <div data-testid="banda-borrador" className="w-full bg-tipo-reparacion-bg px-4 py-1 text-[11px] font-bold text-tipo-reparacion-text">
          ✓ Borrador recuperado
        </div>
      )}
    </>
  )
}
