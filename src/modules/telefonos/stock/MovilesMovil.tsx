import type { SortingState } from '@tanstack/react-table'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { PildoraContador } from '@/shared/ui/PildoraContador'
import { HojaFiltros } from './HojaFiltros'
import { InterruptoresStock, type PropsInterruptores } from './InterruptoresStock'
import { ListaModelos } from './ListaModelos'
import { MatrizColorGrado } from './MatrizColorGrado'
import type { FiltroSku, Filtros, ModeloLista, Movil, Pestana, PestanaSim, Sim } from './modelo'
import { PastillaSku } from './PastillaSku'
import { PestanasCapacidad } from './PestanasCapacidad'
import { SelectorSim } from './SelectorSim'
import { TarjetaMovil } from './TarjetaMovil'

export type Paso = 'modelos' | 'modelo'

type Props = {
  paso: Paso; onPaso: (p: Paso) => void
  /** Paso 1: la lista de modelos (la de la columna lateral), su buscador y los interruptores. */
  modelos: ModeloLista[]; buscador: ReactNode; elegido: string | null; interruptores: PropsInterruptores
  onAbrirModelo: (modelo: string, capacidad: string | null) => void
  /** Paso 2: lo mismo que la sección «Móviles del modelo» del escritorio. */
  modelo: ModeloLista | null; capacidad: string | null; pestanas: Pestana[]; pestanasDeSim: PestanaSim[] | null; sim: Sim | null
  onElegirSim: (s: Sim | null) => void; sku: FiltroSku | null; onQuitarSku: () => void
  delModelo: Movil[]; filtros: Filtros; onCambiarFiltros: (f: Filtros) => void; activos: number; onQuitarFiltros: () => void
  filas: Movil[]; orden: SortingState; onOrden: (o: SortingState) => void; onAbrirImei: (imeiSn: string) => void
  /** «No se pudo cargar…» o «No hay móviles en stock.»; null si hay modelos. */
  mensaje: string | null; pie: string
}

const BOTON = 'h-11 shrink-0 cursor-pointer rounded-lg border border-borde-input bg-superficie px-3 text-[14px] font-semibold text-azul-medio'

/** «Móviles» en el móvil (spec «Stock de teléfonos en el móvil»), por pasos: la lista de modelos (como la columna lateral) y, al tocar
 *  uno, ese modelo con sus pestañas, la tabla color × grado, la hoja «Filtros» y sus móviles en tarjetas. Recibe lo mismo que la vista
 *  del escritorio y llama a lo mismo; el paso vive en el store de la página (volver de un IMEI lo deja donde estaba). */
export function MovilesMovil(p: Props) {
  const [hoja, setHoja] = useState(false)
  const arriba = useRef<HTMLDivElement>(null)
  const pasoAntes = useRef(p.paso)
  // Al entrar en un modelo, arriba del todo: si no, al tocar un modelo del final de la lista se vería el final del paso 2. Al volver a la
  // lista no: ListaModelos ya deja a la vista el modelo elegido y subir arriba lo deshacía.
  useEffect(() => {
    if (pasoAntes.current === p.paso) return
    pasoAntes.current = p.paso
    if (p.paso === 'modelo') arriba.current?.scrollIntoView?.({ block: 'start' })
  }, [p.paso])

  if (p.paso === 'modelos' || !p.modelo) {
    return (
      <div ref={arriba} className="flex flex-col gap-3">
        <div className="flex flex-col gap-1 rounded-md bg-superficie p-2">
          <InterruptoresStock {...p.interruptores} clase="min-h-11 w-full text-[14px]" />
        </div>
        {p.mensaje && <p className="p-4 text-[13px] text-azul-gris">{p.mensaje}</p>}
        <ListaModelos modelos={p.modelos} elegido={p.elegido} capacidad={p.capacidad} buscador={p.buscador}
          onAbrir={(m, c) => { p.onAbrirModelo(m, c); p.onPaso('modelo') }} />
      </div>
    )
  }
  const modelo = p.modelo
  const n = p.filas.length
  return (
    <section ref={arriba} aria-label="Móviles del modelo" className="flex flex-col gap-2.5">
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => p.onPaso('modelos')} className={BOTON}>← Modelos</button>
        <h2 className="min-w-0 truncate text-[17px] font-bold text-azul-noche">{modelo.clave}</h2>
        <span className="ml-auto shrink-0"><PildoraContador texto={`${n} ${n === 1 ? 'móvil' : 'móviles'}`} /></span>
      </div>
      <div className="-mx-3 flex items-center gap-2 overflow-x-auto px-3 pb-1">
        <PestanasCapacidad pestanas={p.pestanas} elegida={p.capacidad} onElegir={(c) => p.onAbrirModelo(modelo.clave, c)} />
        {p.pestanasDeSim && <SelectorSim pestanas={p.pestanasDeSim} elegida={p.sim} onElegir={p.onElegirSim} />}
      </div>
      {(p.sku || p.activos > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          {p.sku && <PastillaSku sku={p.sku} onQuitar={p.onQuitarSku} />}
          {p.activos > 0 && (
            <button type="button" onClick={p.onQuitarFiltros} className="min-h-11 cursor-pointer text-[14px] font-bold text-texto-accion">
              {`Quitar filtros (${p.activos})`}
            </button>
          )}
        </div>
      )}
      <div className="-mx-3 overflow-x-auto px-3">
        <MatrizColorGrado moviles={p.delModelo} filtros={p.filtros} onCambiar={p.onCambiarFiltros} />
      </div>
      <button type="button" onClick={() => setHoja(true)} className={`${BOTON} w-full`}>{`Filtros${p.activos > 0 ? ` (${p.activos})` : ''}`}</button>
      <div className="flex flex-col gap-2">
        {n === 0 ? <p className="py-6 text-center text-[13px] text-azul-gris">Ningún móvil con estos filtros</p>
          : p.filas.map((m) => <TarjetaMovil key={`${m.imeiSn}|${m.lote}`} m={m} conCapacidad={p.capacidad === null} sku={p.sku} onAbrir={p.onAbrirImei} />)}
      </div>
      <p className="text-[11.5px] text-azul-gris">{p.pie}</p>
      <HojaFiltros abierta={hoja} onCerrar={() => setHoja(false)} moviles={p.delModelo} filtros={p.filtros} onCambiar={p.onCambiarFiltros}
        activos={p.activos} onQuitar={p.onQuitarFiltros} nVisibles={n} orden={p.orden} onOrden={p.onOrden} conCapacidad={p.capacidad === null}
        interruptores={p.interruptores} />
    </section>
  )
}
