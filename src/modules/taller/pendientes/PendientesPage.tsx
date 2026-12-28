import { useMemo, useState } from 'react'
import { Outlet } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'
import { avisar } from '@/shared/ui/avisos'
import { useEsMovil } from '@/shared/lib/movil'
import { HojaAcciones, type OpcionHoja } from '@/shared/ui/HojaAcciones'
import { copiarAlPortapapeles } from '@/shared/ui/copiar'
import type { ReparacionResumen } from '@/shared/api/client'
import { descargarCsv, textoForzado } from '@/shared/lib/csv'
import { formatear, hoyMadrid } from '@/shared/lib/fechas'
import { imeisValidos } from '@/shared/lib/filtroImei'
import { useStore } from '@/shared/lib/store'
import { cn } from '@/shared/lib/utils'
import { useSession } from '@/shared/session/SessionProvider'
import { tiene } from '@/shared/session/roles'
import { BadgeTipo } from '@/shared/ui/BadgeTipo'
import { BotonSecundario } from '@/shared/ui/Botones'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { DataTable } from '@/shared/ui/DataTable'
import { TextoExpandible } from '@/shared/ui/TextoExpandible'
import { EtiquetaActualizado } from '@/shared/ui/EtiquetaActualizado'
import { useRegistrarExportable } from '@/shared/ui/exportable'
import { FiltroImei } from '@/shared/ui/FiltroImei'
import { MultiSelect } from '@/shared/ui/MultiSelect'
import { PildoraContador } from '@/shared/ui/PildoraContador'
import { useAsignaciones, useBorrarAsignacion, useCancelarIncidencia, useDeshacerLlegada, useEntregaGlass, useMarcarLlegada, useMarcarPantallaRota, usePorCerrar } from '../api'
import { BadgesEstadoPendiente } from '../componentes/BadgesEstadoPendiente'
import { BotonPapelera } from '../componentes/BotonPapelera'
import { CeldaImeiPendiente } from '../componentes/CeldaImeiPendiente'
import { TogglesPendientes } from '../componentes/TogglesPendientes'
import { filtroImeiPendientes, tipoPendientes } from '../estado'
import { avisoDeshacer, avisoEntrega, avisoLlegada } from '../lib/entregaGlass'
import { marcaDeOpcion } from '../lib/pantallaRota'
import { etiquetaContador, ordenarPendientes, pasaImeis, pasaTipo, type TipoPendiente } from '../lib/filtros'
import { descripcionTrabajo } from '../lib/modelos'
import { opcionesPendiente, type ClaveOpcionPendiente } from '../lib/opcionesPendiente'
import { BotonAnadir } from './BotonAnadir'
import { MenuPendiente } from './MenuPendiente'
import { ListaTarjetas } from './PartesTarjeta'
import { TarjetaPendiente } from './TarjetaPendiente'
import { FMT_PENDIENTES } from './textoCelda'

const FMT_CSV = 'dd/MM/yyyy HH:mm'
const OPCIONES_TIPO: { clave: TipoPendiente; etiqueta: string }[] = [
  { clave: 'solicitud', etiqueta: 'Solicitudes pieza' },
  { clave: 'incidencia', etiqueta: 'Incidencias' },
  { clave: 'asignacion', etiqueta: 'Asignaciones' },
]

export function PendientesPage({ tipo }: { tipo: 'REPARACION' | 'GLASS' }) {
  const glass = tipo === 'GLASS'
  const { sesion } = useSession()
  const esSuper = tiene(sesion, 'LOGISTICA')
  const idTec = sesion?.idTec ?? null
  const { data = [], dataUpdatedAt, isRefetchError, refetch } = useAsignaciones(tipo)
  const [filtroImei, setFiltroImei] = useStore(filtroImeiPendientes)
  const [tipos, setTipos] = useStore(tipoPendientes[tipo])
  const [seleccionada, setSeleccionada] = useState<string | null>(null)
  const [aBorrar, setABorrar] = useState<ReparacionResumen | null>(null)
  const hoy = hoyMadrid()
  const porCerrar = usePorCerrar()
  const entrega = useEntregaGlass()
  const llegada = useMarcarLlegada()
  const pantallaRota = useMarcarPantallaRota()
  const deshacerLlegada = useDeshacerLlegada()
  const borrarAsignacion = useBorrarAsignacion()
  const cancelarIncidencia = useCancelarIncidencia()
  const movil = useEsMovil()
  const [hojaDe, setHojaDe] = useState<ReparacionResumen | null>(null)
  const [botonHoja, setBotonHoja] = useState<HTMLElement | null>(null)

  const visibles = useMemo(() => {
    const imeis = imeisValidos(filtroImei)
    return ordenarPendientes(data.filter((r) => pasaImeis(r.imei, imeis) && pasaTipo(r, tipos)))
  }, [data, filtroImei, tipos])

  const columnas = useMemo<ColumnDef<ReparacionResumen>[]>(() => {
    const base: ColumnDef<ReparacionResumen>[] = [
      { id: 'id', accessorKey: 'idRep', header: 'Id Asignación', size: 90, maxSize: 90 },
      { id: 'tipo', header: 'Tipo', size: 90, maxSize: 90, cell: ({ row }) => <BadgeTipo idRep={row.original.idRep} esChasis={row.original.esChasis} /> },
      { id: 'imei', header: 'IMEI', size: 130, maxSize: 130, cell: ({ row }) => <CeldaImeiPendiente rep={row.original} /> },
      { id: 'modelo', header: 'Modelo', size: 200, accessorFn: (r) => descripcionTrabajo(r), cell: ({ getValue }) => <TextoExpandible titulo="Modelo" texto={getValue<string>()} /> },
      { id: 'fecha', header: 'Fecha asignación', size: 130, maxSize: 130, accessorFn: (r) => formatear(r.fechaAsig, FMT_PENDIENTES) },
      { id: 'comentario', header: 'Comentario', size: 90, cell: ({ row }) => <TextoExpandible titulo="Comentario" texto={row.original.comentarioAsignacion} /> },
      { id: 'cliente', header: 'Cliente', size: 110, accessorFn: (r) => r.cliente ?? '' },
      { id: 'asignadoPor', header: 'Asignado por', size: 120, accessorFn: (r) => r.nombreTecnicoAsigna ?? '—' },
      { id: 'estado', header: 'Estado', size: 100, maxSize: 100, cell: ({ row }) => <BadgesEstadoPendiente rep={row.original} hoy={hoy} /> },
      { id: 'accion', header: '', size: 150, maxSize: 150, cell: ({ row }) => <BotonAnadir rep={row.original} glass={glass} /> },
    ]
    if (esSuper) base.push({ id: 'borrar', header: '', size: 45, maxSize: 45, cell: ({ row }) => <BotonPapelera onClick={() => setABorrar(row.original)} /> })
    return base
  }, [esSuper, glass, hoy])

  useRegistrarExportable(() => {
    const cabeceras = ['ID Reparación', 'IMEI', ...(esSuper ? ['Técnico'] : []), 'Fecha asig.', 'Fecha fin', 'Componente', 'Observaciones', 'Incidencia', 'Resuelto', 'ID Rep. anterior']
    const filas = visibles.map((r) => [
      r.idRep, textoForzado(r.imei), ...(esSuper ? [r.nombreTecnico ?? ''] : []),
      formatear(r.fechaAsig, FMT_CSV), formatear(r.fechaFin, FMT_CSV), r.tipoComponente ?? '', r.observaciones ?? '',
      r.esIncidencia ? (r.incidencia ?? 'Sí') : 'No', r.esResuelto ? 'Sí' : 'No', r.idRepAnterior ?? '',
    ])
    descargarCsv('mis_pendientes', cabeceras, filas)
  })

  const acciones = {
    porCerrar: (r: ReparacionResumen) => porCerrar.mutate({ idRep: r.idRep, porCerrar: !r.porCerrar }),
    // Sin entrega → entregar; con entrega → deshacer. `!` y no `=== null`: una clave ausente (undefined) también es "sin entrega".
    // Al acabar, el aviso breve cuenta qué pasó con el «Abrir» (spec 2026-10-13); con un servidor que aún responde 204 no hay aviso.
    entrega: (r: ReparacionResumen) => {
      const entregar = !r.glassEntregadoAt
      entrega.mutate({ idRep: r.idRep, entregado: entregar }, {
        onSuccess: (res) => { if (res) avisar(entregar ? avisoEntrega(res, r.glassTecnicoNombre) : avisoDeshacer(res, false)) },
      })
    },
    pantallaGlass: (r: ReparacionResumen) => pantallaRota.mutate({ idRep: r.idRep, tipo: marcaDeOpcion('pantallaGlass') }),
    pantallaAbrir: (r: ReparacionResumen) => pantallaRota.mutate({ idRep: r.idRep, tipo: marcaDeOpcion('pantallaAbrir') }),
    quitarPantalla: (r: ReparacionResumen) => pantallaRota.mutate({ idRep: r.idRep, tipo: marcaDeOpcion('quitarPantalla') }),
    llegada: (r: ReparacionResumen) => llegada.mutate(r.idRep, { onSuccess: (res) => { if (res) avisar(avisoLlegada(res)) } }),
    deshacerLlegada: (r: ReparacionResumen) =>
      deshacerLlegada.mutate(r.idRep, { onSuccess: (res) => { if (res) avisar(avisoDeshacer(res, true)) } }),
  }

  /** Opciones de la hoja «⋯» (móvil): Copiar IMEI, las del clic derecho y, para el supertécnico, Borrar (en el escritorio, la papelera). */
  function opcionesHoja(r: ReparacionResumen): OpcionHoja[] {
    return [
      { clave: 'copiar', texto: 'Copiar IMEI' },
      ...opcionesPendiente(r, glass, idTec),
      ...(esSuper ? [{ clave: 'borrar', texto: 'Borrar asignación', peligro: true }] : []),
    ]
  }
  function elegirEnHoja(r: ReparacionResumen, clave: string) {
    if (clave === 'copiar') { void copiarAlPortapapeles(r.imei); avisar({ texto: `IMEI ${r.imei} copiado`, tipo: 'ok' }); return }
    if (clave === 'borrar') { setABorrar(r); return }
    acciones[clave as ClaveOpcionPendiente](r)
  }

  function confirmarBorrado() {
    if (!aBorrar) return
    const rep = aBorrar
    setABorrar(null)
    // Por la incidencia de la que viene la fila, no por IMEI: el móvil puede tener abiertas asignaciones de otros técnicos.
    if (rep.esIncidencia && rep.idRepAnterior) cancelarIncidencia.mutate(rep.idRepAnterior)
    else borrarAsignacion.mutate(rep.idRep)
  }

  return (
    <div className="p-10 max-md:p-3">
      <TogglesPendientes />
      <div className="mb-3 flex items-center gap-3">
        <h1 className="text-2xl font-bold text-azul-medio max-md:text-[17px]">Mis asignaciones pendientes</h1>
        <PildoraContador texto={etiquetaContador(visibles.length, 'pendiente', 'pendientes', 999)} />
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-3 max-md:gap-2">
        <FiltroImei valor={filtroImei} onChange={setFiltroImei} className="max-md:h-11 max-md:w-full max-md:basis-full" />
        <MultiSelect
          opciones={OPCIONES_TIPO}
          clave={(o) => o.clave}
          etiqueta={(o) => o.etiqueta}
          seleccion={tipos as Set<string>}
          onChange={(s) => setTipos(s as Set<TipoPendiente>)}
          textoVacio="Tipo"
          textoPlural={(n) => `${n} filtros`}
          textoTodas="Todas"
          className="min-w-[130px] max-md:flex-1"
        />
        <BotonSecundario onClick={() => { setFiltroImei(''); setTipos(new Set()) }} className="max-md:h-11">Limpiar filtros</BotonSecundario>
      </div>
      {movil ? (
        <ListaTarjetas vacio="No tienes asignaciones pendientes">
          {visibles.map((r) => <TarjetaPendiente key={r.idRep} rep={r} glass={glass} hoy={hoy} onMas={(boton) => { setBotonHoja(boton); setHojaDe(r) }} />)}
        </ListaTarjetas>
      ) : (
        <DataTable
          columns={columnas}
          data={visibles}
          vacio="No tienes asignaciones pendientes"
          ajuste="fluido"
          getRowId={(r) => r.idRep}
          seleccionada={seleccionada}
          onSeleccionar={setSeleccionada}
          filaClase={(r) => cn('border-l-8', r.esSolicitud > 0 ? 'border-l-fila-solicitud-brd' : r.esIncidencia ? 'border-l-fila-incidencia-brd' : 'border-l-transparent')}
          menuFila={(r, celda) => <MenuPendiente rep={r} celda={celda} glass={glass} idTec={idTec} acciones={acciones} />}
        />
      )}
      <EtiquetaActualizado actualizadoEn={dataUpdatedAt} sinActualizar={isRefetchError} onRecargar={() => refetch({ throwOnError: true })} />
      <ConfirmDialog
        abierto={aBorrar !== null}
        titulo={`Borrar asignación ${aBorrar?.idRep ?? ''}`}
        descripcion={aBorrar?.esIncidencia && aBorrar.idRepAnterior ? 'El técnico dejará de verla en su lista de pendientes y la incidencia se marcará como no activa en la tabla principal.' : 'El técnico dejará de verla en su lista de pendientes.'}
        textoAccion="Borrar asignación"
        onCancelar={() => setABorrar(null)}
        onConfirmar={confirmarBorrado}
      />
      <HojaAcciones
        abierta={hojaDe !== null}
        titulo={hojaDe?.imei ?? ''}
        subtitulo={hojaDe ? `${hojaDe.idRep} · ${descripcionTrabajo(hojaDe)}` : undefined}
        opciones={hojaDe ? opcionesHoja(hojaDe) : []}
        onElegir={(clave) => { if (hojaDe) elegirEnHoja(hojaDe, clave) }}
        onCerrar={() => setHojaDe(null)}
        devolverFocoA={botonHoja}
      />
      {/* El formulario de reparación es una ruta hija: se pinta aquí, como diálogo modal sobre la lista. */}
      <Outlet />
    </div>
  )
}
