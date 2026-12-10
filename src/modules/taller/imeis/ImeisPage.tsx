import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'
import { esErrorGestionadoGlobalmente, mensajeDeError, MSG_TELEFONO_MODIFICADO, StaleDataError } from '@/shared/api/errors'
import { useBuscarMoviles } from '@/shared/api/nsys'
import { descargarCsv } from '@/shared/lib/csv'
import { formatear } from '@/shared/lib/fechas'
import { imeisValidos } from '@/shared/lib/filtroImei'
import { diaNsys, nombreMovilNsys } from '@/shared/lib/telefonoNsys'
import { useStore } from '@/shared/lib/store'
import { cn } from '@/shared/lib/utils'
import { useSession } from '@/shared/session/SessionProvider'
import { tiene } from '@/shared/session/roles'
import { useAlerta } from '@/shared/ui/AlertaProvider'
import { CeldaFechas } from '@/shared/ui/CeldaFechas'
import { ContextMenuItem, ContextMenuSeparator } from '@/shared/ui/context-menu'
import { CREMA_EN_FILA_SELECCIONADA, DataTable } from '@/shared/ui/DataTable'
import { useRegistrarExportable } from '@/shared/ui/exportable'
import { MarcaIncidencia } from '@/shared/ui/MarcaIncidencia'
import { MenuCopiarCelda } from '@/shared/ui/MenuCopiarCelda'
import { PildoraContador } from '@/shared/ui/PildoraContador'
import { SelectorLista } from '@/shared/ui/SelectorLista'
import { TextoExpandible } from '@/shared/ui/TextoExpandible'
import { useClientesActivos, useEditarClienteTelefono, useEditarObservacionTelefono } from '../api'
import { CeldaEstadoTrabajo } from '../componentes/CeldaEstadoTrabajo'
import { DialogoObservacion } from '../componentes/DialogoObservacion'
import { filtrosImeis, ultimoImeiVisto } from '../estado'
import { etiquetaContador } from '../lib/filtros'
import { resumenTipos, type GrupoImei } from '../lib/grupoImei'
import { descripcionTrabajo } from '../lib/modelos'
import { agruparVisibles, opcionesCliente } from './agrupacion'
import { BarraFiltrosImeis } from './BarraFiltrosImeis'
import { FMT } from './constantes'
import { CABECERAS_RESUMEN, filaResumen } from './csvImeis'
import { useTrabajos, useTrabajosCargados } from './useTrabajos'

const SIN_CLIENTE_CLAVE = ''

function textoCeldaGrupo(g: GrupoImei, columna: string): string | null {
  switch (columna) {
    case 'imei': return g.imei
    case 'modelo': return descripcionTrabajo(g)
    case 'fechas': return `${formatear(g.fechaMasAntigua, FMT) || '—'} → ${formatear(g.fechaMasReciente, FMT) || '—'}`
    case 'trabajos': return resumenTipos(g)
    case 'observacion': return g.observacion ?? ''
    case 'cliente': return g.cliente ?? ''
    default: return null
  }
}

/** Maestro "Agrupado por IMEI": calco de AgrupadoController en modo MAESTRO (sin columna Revisión ni etiqueta "Actualizado"). */
export function ImeisPage() {
  const { sesion } = useSession()
  const puedeEditar = tiene(sesion, 'LOGISTICA')
  const navigate = useNavigate()
  const { mostrarError } = useAlerta()
  const trabajos = useTrabajos()
  const [filtros] = useStore(filtrosImeis)
  const grupos = useMemo(() => agruparVisibles(trabajos, filtros), [trabajos, filtros])
  const clientes = useMemo(() => opcionesCliente(trabajos), [trabajos])
  // 0.9.17: al filtrar por un IMEI, el supertécnico y el admin ven también los móviles de NSYS sin trabajos del taller.
  const veNsys = tiene(sesion, 'LOGISTICA')
  // Solo con un IMEI completo (15 dígitos, el primero escrito): con uno a medias saldría una lista de móviles sin relación.
  const imeiCompleto = [...imeisValidos(filtros.imei)][0] ?? ''
  const { data: enNsys = [] } = useBuscarMoviles(imeiCompleto, veNsys && imeiCompleto !== '')
  // Contra todos los trabajos, no contra los grupos visibles: un IMEI con trabajos fuera de las fechas del filtro no es «sin trabajos».
  const cargados = useTrabajosCargados()
  const sinTrabajos = !cargados ? [] : enNsys.filter((m) => !trabajos.some((t) => t.imei === m.imeiSn))
  // Al volver del detalle, el maestro reselecciona ese IMEI (y DataTable desplaza hasta él); el aviso se consume una vez.
  const [seleccionada, setSeleccionada] = useState<string | null>(() => ultimoImeiVisto.get())
  useEffect(() => { ultimoImeiVisto.reset() }, [])
  // Calco de adaptarFiltrosMaestro (`cbIncidenciasCerradas.setSelected(false)`): al entrar al maestro se desmarca
  // "Cerradas", que solo existe en el detalle; así tampoco vuelve marcada al abrir otro detalle.
  useEffect(() => {
    filtrosImeis.set((f) => (f.incidencias.has('cerradas') ? { ...f, incidencias: new Set([...f.incidencias].filter((k) => k !== 'cerradas')) } : f))
  }, [])
  const [conObservacion, setConObservacion] = useState<GrupoImei | null>(null)
  const [conCliente, setConCliente] = useState<GrupoImei | null>(null)
  const { data: clientesActivos = [] } = useClientesActivos()
  const editarObservacion = useEditarObservacionTelefono()
  const editarCliente = useEditarClienteTelefono()

  const abrir = useCallback((imei: string) => navigate(`/reparaciones/imeis/${imei}`), [navigate])
  const alFallar = (e: unknown) => {
    if (esErrorGestionadoGlobalmente(e)) return
    mostrarError(e instanceof StaleDataError ? MSG_TELEFONO_MODIFICADO : `No se pudo guardar: ${mensajeDeError(e)}`)
  }

  // Mínimos del TableView del maestro: resetarModo fija IMEI 180, Modelo 150, Fechas 130, Trabajos 160 y Estado 130;
  // Observación y Cliente no tienen prefWidth en AgrupadoView.fxml y quedan en su minWidth, 150 (el prefWidth por
  // defecto, 80, acotado a [150, 300]). El JavaFX no redimensiona (`param -> true`) y deja el sobrante en blanco; la web
  // (ajuste fluido, adaptación decidida) deja fijas IMEI, Fechas y Estado y reparte el sobrante entre las de texto.
  const columnas = useMemo<ColumnDef<GrupoImei>[]>(() => [
    {
      id: 'imei', header: 'IMEI teléfono', size: 180, maxSize: 180,
      cell: ({ row }) => (
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[12px] font-bold text-azul-medio ${CREMA_EN_FILA_SELECCIONADA}`}>{row.original.imei}</span>
            <button type="button" aria-label={`Ver trabajos de ${row.original.imei}`} onClick={(e) => { e.stopPropagation(); abrir(row.original.imei) }} className="shrink-0 cursor-pointer">
              <img src="/Historial.png" alt="" className="h-[25px] w-[25px]" />
            </button>
          </div>
          {/* La pastilla va en su propia línea: junto al IMEI y al botón no cabe en los 180 px y tapaba «Ver trabajos». Sin incidencia el div queda vacío y no ocupa. */}
          <div className="empty:hidden"><MarcaIncidencia imei={row.original.imei} /></div>
        </div>
      ),
    },
    { id: 'modelo', header: 'Modelo', size: 200, accessorFn: (g) => descripcionTrabajo(g) },
    { id: 'fechas', header: 'Fechas', size: 130, maxSize: 130, cell: ({ row }) => <CeldaFechas inicio={row.original.fechaMasAntigua} fin={row.original.fechaMasReciente} patron={FMT} /> },
    { id: 'trabajos', header: 'Trabajos', size: 160, accessorFn: resumenTipos },
    { id: 'estado', header: 'Estado', size: 130, maxSize: 130, cell: ({ row }) => <CeldaEstadoTrabajo esIncidencia={row.original.incAbiertas > 0} esResuelto={false} /> },
    { id: 'observacion', header: 'Observación', size: 100, cell: ({ row }) => <TextoExpandible titulo="Observación" texto={row.original.observacion} /> },
    { id: 'cliente', header: 'Cliente', size: 150, cell: ({ row }) => <TextoExpandible titulo="Cliente" texto={row.original.cliente} /> },
  ], [abrir])

  useRegistrarExportable(() => descargarCsv('agrupado_resumen', CABECERAS_RESUMEN, grupos.map(filaResumen)))

  const opcionesClienteActivo = [{ clave: SIN_CLIENTE_CLAVE, etiqueta: '— Sin cliente —' }, ...clientesActivos.map((c) => ({ clave: String(c.idCli), etiqueta: c.nombre }))]
  const claveClienteActual = conCliente?.cliente ? (clientesActivos.find((c) => c.nombre === conCliente.cliente)?.idCli.toString() ?? null) : null

  return (
    <div className="p-10">
      <div className="mb-2 flex items-center gap-3">
        <h1 className="text-2xl font-bold text-azul-medio">Agrupado por IMEI</h1>
        <PildoraContador texto={etiquetaContador(grupos.length, 'IMEI', 'IMEIs')} />
      </div>
      <BarraFiltrosImeis modo="maestro" opcionesCliente={clientes} />
      {sinTrabajos.length > 0 && (
        <div role="status" className="mb-2 rounded-lg border border-fila-edicion-brd bg-seleccion-suave px-3 py-2 text-[12.5px] text-azul-medio">
          {sinTrabajos.length === 1 ? 'También hay 1 móvil' : `También hay ${sinTrabajos.length} móviles`} sin trabajos del taller con ese IMEI:{' '}
          {sinTrabajos.map((m, i) => (
            <span key={m.imeiSn}>
              {i > 0 && ' · '}
              <button type="button" onClick={() => abrir(m.imeiSn)} className="cursor-pointer font-bold text-texto-accion underline">{m.imeiSn}</button>
              {` (${nombreMovilNsys(m)}${m.fechaVenta ? `, vendido el ${diaNsys(m.fechaVenta)}` : ''})`}
            </span>
          ))}
        </div>
      )}
      <DataTable
        columns={columnas}
        data={grupos}
        vacio=""
        ajuste="fluido"
        // tabla.setFixedCellSize(44), la misma tabla que el detalle
        altoFila={44}
        getRowId={(g) => g.imei}
        seleccionada={seleccionada}
        onSeleccionar={setSeleccionada}
        filasContexto={3}
        onAbrir={(g) => abrir(g.imei)}
        // Las filas del maestro conservan #EEF0F5 al pasar el ratón (el hover de la tabla no lo cambia) y llevan cursor de mano.
        filaClase={(g) => cn('cursor-pointer border-l-4 bg-fila-maestro-bg hover:bg-fila-maestro-bg', g.incAbiertas > 0 ? 'border-l-fila-incidencia-brd' : 'border-l-azul-medio')}
        menuFila={(g, celda) => (
          <>
            <MenuCopiarCelda texto={textoCeldaGrupo(g, celda.columnaId)} celda={celda} />
            {puedeEditar && g.telefonoUpdatedAt !== null && (
              <>
                <ContextMenuSeparator />
                <ContextMenuItem onSelect={() => setConObservacion(g)}>Editar observación</ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuItem onSelect={() => setConCliente(g)}>Editar cliente</ContextMenuItem>
              </>
            )}
          </>
        )}
      />
      <DialogoObservacion grupo={conObservacion} enviando={editarObservacion.isPending} onCerrar={() => setConObservacion(null)}
        onGuardar={(observacion) => {
          // g (no conObservacion) es a quien se le comprueba y estrecha telefonoUpdatedAt: TypeScript no propaga
          // el estrechamiento de un opcional encadenado a una variable distinta asignada antes de comprobarlo.
          const g = conObservacion
          if (!g?.telefonoUpdatedAt) return
          // Se cierra cuando el guardado sale bien. Si otro usuario modificó el teléfono (409), se cierra también y la lista
          // se recarga (onSettled de la mutación): reintentar con el mismo updatedAt daría 409 siempre (calco de
          // AgrupadoController.abrirDialogoObservacionTelefono). Con cualquier otro fallo sigue abierto con lo escrito.
          editarObservacion.mutate({ imei: g.imei, observacion, updatedAt: g.telefonoUpdatedAt }, {
            onSuccess: () => setConObservacion(null),
            onError: (e) => {
              if (e instanceof StaleDataError) setConObservacion(null)
              alFallar(e)
            },
          })
        }} />
      <SelectorLista abierto={conCliente !== null} titulo="Seleccionar cliente" placeholderBuscar="Buscar cliente..." opciones={opcionesClienteActivo} claveActual={claveClienteActual}
        textoNada="Nada seleccionado" textoSeleccionar="Seleccionar" onCancelar={() => setConCliente(null)}
        onSeleccionar={(clave) => {
          const g = conCliente
          if (!g?.telefonoUpdatedAt) return
          setConCliente(null)
          editarCliente.mutate({ imei: g.imei, idCli: clave === SIN_CLIENTE_CLAVE ? null : Number(clave), updatedAt: g.telefonoUpdatedAt }, { onError: alFallar })
        }} />
    </div>
  )
}
