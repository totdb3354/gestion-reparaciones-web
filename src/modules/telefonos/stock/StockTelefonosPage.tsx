import type { SortingState } from '@tanstack/react-table'
import { useCallback, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useEsMovil } from '@/shared/lib/movil'
import { useStore } from '@/shared/lib/store'
import { cn } from '@/shared/lib/utils'
import { BotonSecundario } from '@/shared/ui/Botones'
import { DataTable } from '@/shared/ui/DataTable'
import { PildoraContador } from '@/shared/ui/PildoraContador'
import { usePorPasarTarjetas, useStockTelefonos } from '../api'
import { filtrarModelos, sugerenciasSku, type Destino } from './buscador'
import { BuscadorImei } from './BuscadorImei'
import { BuscadorModelo } from './BuscadorModelo'
import { ComprobarImeis } from './ComprobarImeis'
import { columnasMoviles } from './columnas'
import { buscarQueRevisar, claveFiltros, estadoStockTelefonos } from './estado'
import { FiltrosMoviles } from './FiltrosMoviles'
import { ListaModelos } from './ListaModelos'
import { MatrizColorGrado } from './MatrizColorGrado'
import {
  capacidadDe, contarFiltros, cuentaComoStock, esReservado, FILTROS_VACIOS, modeloDe, modelosLista, ordenarTabla, pasa, pasaSku, pasaSim, pestanasCapacidad,
  pestanasSim, preparar, type Filtros, type FiltroSku, type Sim,
} from './modelo'
import { PastillaSku } from './PastillaSku'
import { PestanasCapacidad } from './PestanasCapacidad'
import { SelectorSim } from './SelectorSim'
import { totalPendientes } from './porPasar'
import { PorPasarNsys } from './PorPasarNsys'
import { listaRevisar, listaSubir, totalQueRevisar } from './queRevisar'
import { VistaQueRevisar } from './VistaQueRevisar'
import { BandaNsys, PildoraNsys } from './PildoraNsys'
import { InterruptoresStock, type PropsInterruptores } from './InterruptoresStock'
import { MovilesMovil, type Paso } from './MovilesMovil'
import { ordenarComoTabla } from './ordenMoviles'

const PIE = '"Quién lo tiene" sale de las asignaciones abiertas del ERP, al momento; la caja, de la última exportación de NSYS. Pasa el ratón por encima para ver desde cuándo. El IMEI abre el detalle del móvil. Los reservados salen de Pedidos: el ERP los apartó para un pedido sin IMEI; si logística pica otro, el reservado vuelve a stock solo.'

/** «Stock de teléfonos» (0.9.17, spec «Pieza 1 del módulo de teléfonos» §9.2; 0.9.18, spec «Columna compacta, SKU, Quién lo
 *  tiene y Revisado» §4): una fila por modelo a la izquierda, con el buscador de modelo o SKU, y a la derecha el modelo con
 *  sus pestañas de capacidad, la tabla color × grado, los filtros y sus móviles. Ocupa la ventana sin scroll de página: el
 *  scroll va dentro de la columna y de la tabla. Solo lectura: los datos vienen del espejo de NSYS y de las asignaciones
 *  abiertas del ERP. Un móvil abre su detalle de IMEIs, con la ficha de NSYS y el rastro. */
export function StockTelefonosPage() {
  const navigate = useNavigate()
  const movil = useEsMovil()
  const stock = useStockTelefonos()
  // «Quién lo tiene» se calcula a la hora de la carga (dataUpdatedAt): el sondeo de 60 s lo vuelve a calcular.
  const moviles = useMemo(() => preparar(stock.data ?? [], stock.dataUpdatedAt), [stock.data, stock.dataUpdatedAt])
  const sinCargar = stock.isError && !stock.data
  const [{ verNoCuenta, verReservados, textoModelo, elegido, capacidad: capacidadElegida, sim: simElegida, filtrosDe, vista, queRevisar, ordenMoviles, pasoMovil }, setEstado] = useStore(estadoStockTelefonos)
  // 0.9.22 (spec «plantillas NSYS» §3): las tarjetas, para su pestaña y lo pendiente.
  const porPasar = usePorPasarTarjetas()
  const nPorPasar = totalPendientes(porPasar.data)
  // 0.9.25 (spec «Qué revisar» §3.1 y §10.10): las dos listas, para su pestaña y su número. Salen del stock, sin otra petición.
  const revisar = useMemo(() => listaRevisar(moviles), [moviles])
  const subir = useMemo(() => listaSubir(moviles), [moviles])
  const nQueRevisar = totalQueRevisar(revisar, subir)
  // El diálogo de «Pegar varios IMEIs»: null cerrado; si no, lo que se pegó (vacío con el botón).
  const [varios, setVarios] = useState<string | null>(null)
  const lista = useMemo(() => modelosLista(moviles, verNoCuenta, verReservados), [moviles, verNoCuenta, verReservados])
  const sugerencias = useMemo(() => sugerenciasSku(moviles, textoModelo), [moviles, textoModelo])
  const visibles = filtrarModelos(lista, textoModelo, sugerencias)
  // El modelo abierto no depende de lo escrito en el buscador: solo cambia al elegir otro (spec §4.2).
  const modelo = lista.find((g) => g.clave === elegido) ?? lista[0] ?? null
  const todos = useMemo(() => (modelo ? moviles.filter((m) => modeloDe(m) === modelo.clave) : []), [moviles, modelo])
  // 1.5.0: la SIM se valida con todas las capacidades; las pestañas de capacidad, con la SIM; y el selector, con la capacidad.
  const mismoModelo = modelo !== null && modelo.clave === elegido
  const simsDelModelo = pestanasSim(todos, verNoCuenta, verReservados, null)
  const sim = mismoModelo && simsDelModelo?.some((p) => p.sim !== null && p.sim === simElegida && p.activa) ? simElegida : null
  const pestanas = pestanasCapacidad(todos, verNoCuenta, verReservados, sim)
  const capacidad = mismoModelo && pestanas.some((p) => p.capacidad !== null && p.capacidad === capacidadElegida && p.activa)
    ? capacidadElegida : null
  const pestanasDeSim = pestanasSim(todos, verNoCuenta, verReservados, capacidad)
  const clave = modelo ? claveFiltros(modelo.clave, capacidad) : null
  const { filtros, sku } = filtrosDe.clave === clave ? filtrosDe : { filtros: FILTROS_VACIOS, sku: null }
  const cambiarFiltros = (f: Filtros, s: FiltroSku | null) => setEstado((e) => ({ ...e, filtrosDe: { clave, filtros: f, sku: s } }))
  const abrirModelo = (d: Destino) => {
    // 1.5.0: sin SIM en el destino, se queda la de ahora si es el mismo modelo y tiene algo en esa capacidad; si no, «Todas».
    const simSirve = sim !== null && !!pestanasSim(todos, verNoCuenta, verReservados, d.capacidad)?.some((p) => p.sim === sim && p.activa)
    const simNueva = d.sim !== undefined ? d.sim : d.modelo === modelo?.clave && simSirve ? sim : null
    // Volver a pulsar lo que ya está abierto no borra sus filtros; elegir un SKU sí los cambia.
    if (d.sku === null && d.modelo === modelo?.clave && d.capacidad === capacidad && simNueva === sim) return
    // 0.9.28: la columna «Cap.» solo está con «Todas»; al elegir una capacidad, un orden por «Cap.» se quita.
    setEstado((e) => ({ ...e, ordenMoviles: d.capacidad === null ? e.ordenMoviles : e.ordenMoviles.filter((o) => o.id !== 'capacidad'), elegido: d.modelo, capacidad: d.capacidad, sim: simNueva, filtrosDe: { clave: claveFiltros(d.modelo, d.capacidad), filtros: FILTROS_VACIOS, sku: d.sku } }))
  }
  // 1.5.0: cambiar de SIM no toca los filtros (su clave es el modelo y la capacidad). Fija también el modelo y la capacidad que se
  // ven, por si el modelo abierto es el primero de la lista sin haberlo elegido.
  const elegirSim = (s: Sim | null) => {
    if (modelo) setEstado((e) => ({ ...e, elegido: modelo.clave, capacidad, sim: s }))
  }
  const delModelo = useMemo(
    () => (modelo?.moviles ?? []).filter((m) => (capacidad === null || capacidadDe(m) === capacidad) && pasaSim(m, sim) && pasaSku(m, sku)),
    [modelo, capacidad, sim, sku],
  )
  const filas = useMemo(() => ordenarTabla(delModelo.filter((m) => pasa(m, filtros))), [delModelo, filtros])
  // 1.2.1: el número de «Ver reservados» es el de lo que se ve (modelo abierto, pestaña de capacidad, SKU y filtros), esté el
  // interruptor como esté; nunca el total del stock, que confundía. Sale de `todos` (no de `delModelo`, que sin el interruptor no
  // trae los reservados).
  const nReservados = useMemo(
    () => todos.filter((m) => esReservado(m) && (capacidad === null || capacidadDe(m) === capacidad) && pasaSim(m, sim) && pasaSku(m, sku) && pasa(m, filtros)).length,
    [todos, capacidad, sim, sku, filtros],
  )
  const activos = contarFiltros(filtros) + (sku ? 1 : 0)
  const enStock = moviles.filter(cuentaComoStock).length
  const abrir = useCallback((imeiSn: string) => navigate(`/reparaciones/imeis/${encodeURIComponent(imeiSn)}`, { state: { desde: '/telefonos/stock' } }), [navigate])
  const columnas = useMemo(() => columnasMoviles(abrir, { conCapacidad: capacidad === null, sku }), [abrir, capacidad, sku])
  // 0.9.28: el orden vive en el estado de la página (sigue al volver del detalle de un IMEI). Sin la columna «Cap.» a la vista,
  // un orden por ella no cuenta.
  const orden = useMemo(() => (capacidad === null ? ordenMoviles : ordenMoviles.filter((o) => o.id !== 'capacidad')), [ordenMoviles, capacidad])
  const cambiarOrden = useCallback((o: SortingState) => setEstado((e) => ({ ...e, ordenMoviles: o })), [setEstado])
  // Móvil: el paso de «Móviles», las tarjetas en el orden de la tabla y los interruptores (en el paso Modelos y en la hoja «Filtros»).
  const setPaso = (p: Paso) => setEstado((e) => ({ ...e, pasoMovil: p }))
  const filasMovil = useMemo(() => ordenarComoTabla(filas, orden), [filas, orden])
  const interruptores: PropsInterruptores = {
    verNoCuenta, verReservados, nReservados,
    onNoCuenta: () => setEstado((e) => ({ ...e, verNoCuenta: !e.verNoCuenta })),
    onReservados: () => setEstado((e) => ({ ...e, verReservados: !e.verReservados })),
  }
  const buscadorModelo = (
    <BuscadorModelo lista={lista} moviles={moviles} texto={textoModelo} sugerencias={sugerencias}
      onTexto={(t) => setEstado((e) => ({ ...e, textoModelo: t }))} onAbrir={(d) => { abrirModelo(d); if (movil) setPaso('modelo') }} />
  )
  const sinModelo = modelo ? null : sinCargar ? 'No se pudo cargar el stock de teléfonos.' : stock.data ? 'No hay móviles en stock.' : null
  return (
    <div className="flex h-[calc(100vh-var(--spacing-navbar))] flex-col p-10 max-[1500px]:p-5 max-md:h-auto max-md:p-3">
      <div className="mb-2 flex shrink-0 flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-azul-medio max-md:text-[19px]">Stock de teléfonos</h1>
        {!sinCargar && <PildoraContador texto={`${enStock} ${enStock === 1 ? 'móvil' : 'móviles'} en stock`} />}
        <PildoraNsys />
        <div role="group" aria-label="Vista" className="ml-auto flex overflow-hidden rounded-lg border border-borde-input max-md:ml-0 max-md:grid max-md:w-full max-md:grid-cols-3">
          {([['moviles', 'Móviles'], ['por-pasar', 'Por pasar a NSYS'], ['que-revisar', 'Qué revisar']] as const).map(([v, texto]) => (
            <button key={v} type="button" aria-pressed={vista === v} onClick={() => setEstado((e) => ({ ...e, vista: v }))}
              className={cn('cursor-pointer border-r border-borde-input px-3.5 py-1 text-[12px] font-semibold last:border-r-0 max-md:min-h-11 max-md:px-1 max-md:text-[13px] max-md:leading-tight',
                vista === v ? 'bg-azul-noche text-superficie' : 'bg-superficie text-azul-medio hover:bg-seleccion-suave')}>
              {texto}
              {v === 'por-pasar' && <>{' '}<span className={cn(vista === v ? 'text-superficie' : 'text-taller-text', 'max-md:block')}>{`(${nPorPasar})`}</span></>}
              {v === 'que-revisar' && stock.data && <>{' '}<span className={cn(vista === v ? 'text-superficie' : 'text-taller-text', 'max-md:block')}>{`(${nQueRevisar})`}</span></>}
            </button>
          ))}
        </div>
      </div>
      <BandaNsys />
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-4 max-md:flex-nowrap max-md:gap-2">
        {/* Si se escribe un IMEI mientras el stock carga, no se elige nada después: la búsqueda solo elige con las listas ya cargadas. */}
        <BuscadorImei onElegir={abrir} onPegarVarios={setVarios}
          palabras={vista === 'que-revisar' ? { texto: queRevisar.buscar, onTexto: (t) => setEstado((e) => ({ ...e, queRevisar: buscarQueRevisar(e.queRevisar, t, { revisar, subir }) })) } : undefined} />
        <BotonSecundario onClick={() => setVarios('')} className="max-md:h-11 max-md:shrink-0">{movil ? 'Pegar varios' : 'Pegar varios IMEIs'}</BotonSecundario>
        {!movil && <InterruptoresStock {...interruptores} />}
      </div>
      {vista === 'por-pasar' ? <PorPasarNsys tarjetas={porPasar.data ?? null} cargando={porPasar.isPending} error={porPasar.isError && !porPasar.data} onAbrirImei={abrir} />
        : vista === 'que-revisar' ? <VistaQueRevisar revisar={revisar} subir={subir} cargando={stock.isPending} error={sinCargar} onAbrirImei={abrir} /> : movil ? (
          <MovilesMovil paso={pasoMovil} onPaso={setPaso} modelos={visibles} buscador={buscadorModelo} elegido={modelo?.clave ?? null}
            interruptores={interruptores} onAbrirModelo={(m, c) => abrirModelo({ modelo: m, capacidad: c, sku: null })}
            modelo={modelo} capacidad={capacidad} pestanas={pestanas} pestanasDeSim={pestanasDeSim} sim={sim} onElegirSim={elegirSim}
            sku={sku} onQuitarSku={() => cambiarFiltros(filtros, null)} delModelo={delModelo} filtros={filtros}
            onCambiarFiltros={(f) => cambiarFiltros(f, sku)} activos={activos} onQuitarFiltros={() => cambiarFiltros(FILTROS_VACIOS, null)}
            filas={filasMovil} orden={orden} onOrden={cambiarOrden} onAbrirImei={abrir} mensaje={sinModelo} pie={PIE} />
        ) : (
      <div className="grid min-h-0 flex-1 grid-cols-[270px_1fr] gap-3 max-[1500px]:grid-cols-[230px_1fr]">
        <ListaModelos modelos={visibles} elegido={modelo?.clave ?? null} capacidad={capacidad}
          onAbrir={(m, c) => abrirModelo({ modelo: m, capacidad: c, sku: null })}
          buscador={buscadorModelo} />
        <section aria-label="Móviles del modelo" className="flex min-h-0 min-w-0 flex-col gap-2 rounded-md bg-superficie p-3">
          {modelo && (
            <>
              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                <h2 className="text-base font-bold text-azul-noche">{modelo.clave}</h2>
                <PestanasCapacidad pestanas={pestanas} elegida={capacidad} onElegir={(c) => abrirModelo({ modelo: modelo.clave, capacidad: c, sku: null })} />
                {pestanasDeSim && <SelectorSim pestanas={pestanasDeSim} elegida={sim} onElegir={elegirSim} />}
                <PildoraContador texto={`${filas.length} ${filas.length === 1 ? 'móvil' : 'móviles'}`} />
                {sku && <PastillaSku sku={sku} onQuitar={() => cambiarFiltros(filtros, null)} />}
                {activos > 0 && (
                  <button type="button" onClick={() => cambiarFiltros(FILTROS_VACIOS, null)} className="cursor-pointer text-[12px] font-bold text-texto-accion hover:underline">
                    Quitar filtros ({activos})
                  </button>
                )}
              </div>
              {/* Con muchos colores, la tabla color × grado no pasa del 45 % del panel y se desplaza sola: la de móviles siempre conserva sitio (spec §4.6). */}
              <div className="flex max-h-[45%] shrink-0 items-start gap-4 overflow-auto">
                <MatrizColorGrado moviles={delModelo} filtros={filtros} onCambiar={(f) => cambiarFiltros(f, sku)} />
                <FiltrosMoviles moviles={delModelo} filtros={filtros} onCambiar={(f) => cambiarFiltros(f, sku)} />
              </div>
              <div role="region" aria-label="Tabla de móviles" className="min-h-0 flex-1">
                <DataTable columns={columnas} data={filas} vacio="Ningún móvil con estos filtros" ajuste="fluido" alturaMax="100%"
                  ordenacion orden={orden} onOrden={cambiarOrden}
                  getRowId={(m) => `${m.imeiSn}|${m.lote}`} onAbrir={(m) => abrir(m.imeiSn)}
                  filaClase={(m) => cn('border-l-4', esReservado(m) ? 'border-l-[#1565C0] bg-[#f7fbff]' : 'border-l-transparent', !cuentaComoStock(m) && !esReservado(m) && 'text-texto-suave')} />
              </div>
              <p className="shrink-0 text-[11.5px] text-azul-gris">{PIE}</p>
            </>
          )}
          {!modelo && sinCargar && <p className="p-4 text-[12px] text-azul-gris">No se pudo cargar el stock de teléfonos.</p>}
          {!modelo && !sinCargar && stock.data && <p className="p-4 text-[12px] text-azul-gris">No hay móviles en stock.</p>}
        </section>
      </div>
      )}
      <ComprobarImeis abierto={varios !== null} textoInicial={varios ?? ''} onCerrar={() => setVarios(null)} onAbrirImei={abrir} />
    </div>
  )
}
