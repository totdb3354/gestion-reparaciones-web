import type { SortingState } from '@tanstack/react-table'
import { useCallback, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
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
  capacidadDe, contarFiltros, cuentaComoStock, esReservado, FILTROS_VACIOS, modeloDe, modelosLista, ordenarTabla, pasa, pasaSku, pestanasCapacidad,
  preparar, type Filtros, type FiltroSku,
} from './modelo'
import { PastillaSku } from './PastillaSku'
import { PestanasCapacidad } from './PestanasCapacidad'
import { totalPendientes } from './porPasar'
import { PorPasarNsys } from './PorPasarNsys'
import { listaRevisar, listaSubir, totalQueRevisar } from './queRevisar'
import { VistaQueRevisar } from './VistaQueRevisar'
import { BandaNsys, PildoraNsys } from './PildoraNsys'

const PIE = '"Quién lo tiene" sale de las asignaciones abiertas del ERP, al momento; la caja, de la última exportación de NSYS. Pasa el ratón por encima para ver desde cuándo. El IMEI abre el detalle del móvil. Los reservados salen de Pedidos: el ERP los apartó para un pedido sin IMEI; si logística pica otro, el reservado vuelve a stock solo.'

/** «Stock de teléfonos» (0.9.17, spec «Pieza 1 del módulo de teléfonos» §9.2; 0.9.18, spec «Columna compacta, SKU, Quién lo
 *  tiene y Revisado» §4): una fila por modelo a la izquierda, con el buscador de modelo o SKU, y a la derecha el modelo con
 *  sus pestañas de capacidad, la tabla color × grado, los filtros y sus móviles. Ocupa la ventana sin scroll de página: el
 *  scroll va dentro de la columna y de la tabla. Solo lectura: los datos vienen del espejo de NSYS y de las asignaciones
 *  abiertas del ERP. Un móvil abre su detalle de IMEIs, con la ficha de NSYS y el rastro. */
export function StockTelefonosPage() {
  const navigate = useNavigate()
  const stock = useStockTelefonos()
  // «Quién lo tiene» se calcula a la hora de la carga (dataUpdatedAt): el sondeo de 60 s lo vuelve a calcular.
  const moviles = useMemo(() => preparar(stock.data ?? [], stock.dataUpdatedAt), [stock.data, stock.dataUpdatedAt])
  const sinCargar = stock.isError && !stock.data
  const [{ verNoCuenta, verReservados, textoModelo, elegido, capacidad: capacidadElegida, filtrosDe, vista, queRevisar, ordenMoviles }, setEstado] = useStore(estadoStockTelefonos)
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
  const pestanas = pestanasCapacidad(todos, verNoCuenta, verReservados)
  const nReservados = moviles.filter((m) => esReservado(m) && !cuentaComoStock(m)).length
  const capacidad = modelo !== null && modelo.clave === elegido && pestanas.some((p) => p.capacidad !== null && p.capacidad === capacidadElegida && p.activa)
    ? capacidadElegida : null
  const clave = modelo ? claveFiltros(modelo.clave, capacidad) : null
  const { filtros, sku } = filtrosDe.clave === clave ? filtrosDe : { filtros: FILTROS_VACIOS, sku: null }
  const cambiarFiltros = (f: Filtros, s: FiltroSku | null) => setEstado((e) => ({ ...e, filtrosDe: { clave, filtros: f, sku: s } }))
  const abrirModelo = (d: Destino) => {
    // Volver a pulsar lo que ya está abierto no borra sus filtros; elegir un SKU sí los cambia.
    if (d.sku === null && d.modelo === modelo?.clave && d.capacidad === capacidad) return
    // 0.9.28: la columna «Cap.» solo está con «Todas»; al elegir una capacidad, un orden por «Cap.» se quita.
    setEstado((e) => ({ ...e, ordenMoviles: d.capacidad === null ? e.ordenMoviles : e.ordenMoviles.filter((o) => o.id !== 'capacidad'), elegido: d.modelo, capacidad: d.capacidad, filtrosDe: { clave: claveFiltros(d.modelo, d.capacidad), filtros: FILTROS_VACIOS, sku: d.sku } }))
  }
  const delModelo = useMemo(
    () => (modelo?.moviles ?? []).filter((m) => (capacidad === null || capacidadDe(m) === capacidad) && pasaSku(m, sku)),
    [modelo, capacidad, sku],
  )
  const filas = useMemo(() => ordenarTabla(delModelo.filter((m) => pasa(m, filtros))), [delModelo, filtros])
  const activos = contarFiltros(filtros) + (sku ? 1 : 0)
  const enStock = moviles.filter(cuentaComoStock).length
  const abrir = useCallback((imeiSn: string) => navigate(`/reparaciones/imeis/${encodeURIComponent(imeiSn)}`, { state: { desde: '/telefonos/stock' } }), [navigate])
  const columnas = useMemo(() => columnasMoviles(abrir, { conCapacidad: capacidad === null, sku }), [abrir, capacidad, sku])
  // 0.9.28: el orden vive en el estado de la página (sigue al volver del detalle de un IMEI). Sin la columna «Cap.» a la vista,
  // un orden por ella no cuenta.
  const orden = useMemo(() => (capacidad === null ? ordenMoviles : ordenMoviles.filter((o) => o.id !== 'capacidad')), [ordenMoviles, capacidad])
  const cambiarOrden = useCallback((o: SortingState) => setEstado((e) => ({ ...e, ordenMoviles: o })), [setEstado])
  return (
    <div className="flex h-[calc(100vh-var(--spacing-navbar))] flex-col p-10 max-[1500px]:p-5">
      <div className="mb-2 flex shrink-0 flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-azul-medio">Stock de teléfonos</h1>
        {!sinCargar && <PildoraContador texto={`${enStock} ${enStock === 1 ? 'móvil' : 'móviles'} en stock`} />}
        {nReservados > 0 && (
          <button type="button" onClick={() => setEstado((e) => ({ ...e, verReservados: true }))}
            title="Ver los móviles reservados para un pedido (no cuentan en el stock)"
            className="cursor-pointer rounded-xl border border-[#90CAF9] bg-[#E3F2FD] px-2.5 py-[2px] text-[12px] font-bold text-[#1565C0] hover:underline">
            {`${nReservados} reservados`}
          </button>
        )}
        <PildoraNsys />
        <div role="group" aria-label="Vista" className="ml-auto flex overflow-hidden rounded-lg border border-borde-input">
          {([['moviles', 'Móviles'], ['por-pasar', 'Por pasar a NSYS'], ['que-revisar', 'Qué revisar']] as const).map(([v, texto]) => (
            <button key={v} type="button" aria-pressed={vista === v} onClick={() => setEstado((e) => ({ ...e, vista: v }))}
              className={cn('cursor-pointer border-r border-borde-input px-3.5 py-1 text-[12px] font-semibold last:border-r-0',
                vista === v ? 'bg-azul-noche text-superficie' : 'bg-superficie text-azul-medio hover:bg-seleccion-suave')}>
              {texto}
              {v === 'por-pasar' && <>{' '}<span className={vista === v ? 'text-superficie' : 'text-taller-text'}>{`(${nPorPasar})`}</span></>}
              {v === 'que-revisar' && stock.data && <>{' '}<span className={vista === v ? 'text-superficie' : 'text-taller-text'}>{`(${nQueRevisar})`}</span></>}
            </button>
          ))}
        </div>
      </div>
      <BandaNsys />
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-4">
        {/* Si se escribe un IMEI mientras el stock carga, no se elige nada después: la búsqueda solo elige con las listas ya cargadas. */}
        <BuscadorImei onElegir={abrir} onPegarVarios={setVarios}
          palabras={vista === 'que-revisar' ? { texto: queRevisar.buscar, onTexto: (t) => setEstado((e) => ({ ...e, queRevisar: buscarQueRevisar(e.queRevisar, t, { revisar, subir }) })) } : undefined} />
        <BotonSecundario onClick={() => setVarios('')}>Pegar varios IMEIs</BotonSecundario>
        <button type="button" role="switch" aria-checked={verNoCuenta} onClick={() => setEstado((e) => ({ ...e, verNoCuenta: !e.verNoCuenta }))}
          className="flex cursor-pointer items-center gap-2 text-[12px] font-bold text-azul-medio">
          <span className={cn('relative h-[18px] w-[34px] rounded-full transition-colors', verNoCuenta ? 'bg-verde-ok' : 'bg-pill-borde')}>
            <span className={cn('absolute top-[2px] h-[14px] w-[14px] rounded-full bg-superficie transition-[left]', verNoCuenta ? 'left-[18px]' : 'left-[2px]')} />
          </span>
          Ver también lo que no cuenta como stock
        </button>
        <button type="button" role="switch" aria-checked={verReservados} onClick={() => setEstado((e) => ({ ...e, verReservados: !e.verReservados }))}
          className="flex cursor-pointer items-center gap-2 text-[12px] font-bold text-azul-medio">
          <span className={cn('relative h-[18px] w-[34px] rounded-full transition-colors', verReservados ? 'bg-[#1565C0]' : 'bg-pill-borde')}>
            <span className={cn('absolute top-[2px] h-[14px] w-[14px] rounded-full bg-superficie transition-[left]', verReservados ? 'left-[18px]' : 'left-[2px]')} />
          </span>
          Ver reservados <span className="font-semibold text-[#1565C0]">({nReservados})</span>
        </button>
      </div>
      {vista === 'por-pasar' ? <PorPasarNsys tarjetas={porPasar.data ?? null} cargando={porPasar.isPending} error={porPasar.isError && !porPasar.data} onAbrirImei={abrir} />
        : vista === 'que-revisar' ? <VistaQueRevisar revisar={revisar} subir={subir} cargando={stock.isPending} error={sinCargar} onAbrirImei={abrir} /> : (
      <div className="grid min-h-0 flex-1 grid-cols-[270px_1fr] gap-3 max-[1500px]:grid-cols-[230px_1fr]">
        <ListaModelos modelos={visibles} elegido={modelo?.clave ?? null} capacidad={capacidad}
          onAbrir={(m, c) => abrirModelo({ modelo: m, capacidad: c, sku: null })}
          buscador={<BuscadorModelo lista={lista} moviles={moviles} texto={textoModelo} sugerencias={sugerencias}
            onTexto={(t) => setEstado((e) => ({ ...e, textoModelo: t }))} onAbrir={abrirModelo} />} />
        <section aria-label="Móviles del modelo" className="flex min-h-0 min-w-0 flex-col gap-2 rounded-md bg-superficie p-3">
          {modelo && (
            <>
              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                <h2 className="text-base font-bold text-azul-noche">{modelo.clave}</h2>
                <PestanasCapacidad pestanas={pestanas} elegida={capacidad} onElegir={(c) => abrirModelo({ modelo: modelo.clave, capacidad: c, sku: null })} />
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
