import { useState, type Dispatch } from 'react'
import { CabeceraFormulario } from './CabeceraFormulario'
import { filaVisible, filasVisibles, type AccionFormulario, type EstadoFormulario } from './estado'
import { LineaComponente } from './LineaComponente'
import { lineasAbiertasIniciales } from './lineasAbiertas'
import { OtrasAcciones } from './OtrasAcciones'
import { PantallaRota } from './PantallaRota'
import { ZonaGuardar } from './ZonaGuardar'

type Props = {
  estado: EstadoFormulario
  dispatch: Dispatch<AccionFormulario>
  conflicto: string | null
  onCerrar: () => void
  onGuardarFila: (prefijo: string) => void
  onGuardarAccion: (id: number) => void
  onPulsarGuardar: () => void
}

type Abiertas = { modelo: string | null; recuperado: boolean; prefijos: Set<string> }

/** El formulario en el móvil (spec 2026-12-15): cabecera arriba, lista de componentes que se abren, «Otras acciones» y la zona
 *  de guardar abajo, fija. Mismo estado y mismas funciones que la tabla. Lo único suyo es qué líneas están abiertas; al cambiar
 *  de modelo, o al recuperarse el borrador (llega tras el primer pintado y suele conservar el modelo), se vuelve a calcular (las de
 *  antes se olvidan). */
export function VistaMovilFormulario({ estado, dispatch, conflicto, onCerrar, onGuardarFila, onGuardarAccion, onPulsarGuardar }: Props) {
  const [abiertas, setAbiertas] = useState<Abiertas>(() => ({ modelo: estado.modelo, recuperado: estado.borradorRecuperado, prefijos: lineasAbiertasIniciales(estado) }))
  let actuales = abiertas
  if (abiertas.modelo !== estado.modelo || abiertas.recuperado !== estado.borradorRecuperado) {
    // Patrón «ajustar el estado al cambiar una prop» de React: se recalcula durante el render, sin efecto.
    actuales = { modelo: estado.modelo, recuperado: estado.borradorRecuperado, prefijos: lineasAbiertasIniciales(estado) }
    setAbiertas(actuales)
  }
  const alternar = (prefijo: string) =>
    setAbiertas((a) => {
      const prefijos = new Set(a.prefijos)
      if (prefijos.has(prefijo)) prefijos.delete(prefijo)
      else prefijos.add(prefijo)
      return { ...a, prefijos }
    })

  return (
    <div data-testid="formulario-movil" className="flex min-h-0 w-full flex-1 flex-col">
      <CabeceraFormulario estado={estado} conflicto={conflicto} dispatch={dispatch} onCerrar={onCerrar} movil />
      <div data-testid="formulario-cuerpo" className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto">
        {filasVisibles(estado) ? (
          estado.filas.filter((fila) => filaVisible(estado, fila)).map((fila) => (
            <LineaComponente key={fila.prefijo} estado={estado} fila={fila} dispatch={dispatch} onGuardarFila={onGuardarFila}
              abierta={actuales.prefijos.has(fila.prefijo)} onAlternar={() => alternar(fila.prefijo)} />
          ))
        ) : (
          <p className="px-4 py-10 text-center text-[14px] text-azul-gris">Selecciona un modelo de iPhone para continuar</p>
        )}
        <PantallaRota estado={estado} dispatch={dispatch} movil />
        <OtrasAcciones estado={estado} dispatch={dispatch} onGuardarAccion={onGuardarAccion} />
      </div>
      <ZonaGuardar estado={estado} onPulsar={onPulsarGuardar} />
    </div>
  )
}
