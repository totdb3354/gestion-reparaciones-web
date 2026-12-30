import { useEffect, useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import type { ReparacionResumen } from '@/shared/api/client'
import { descargarCsv } from '@/shared/lib/csv'
import { formatear } from '@/shared/lib/fechas'
import { imeisValidos } from '@/shared/lib/filtroImei'
import { useEsMovil } from '@/shared/lib/movil'
import { useStore } from '@/shared/lib/store'
import { useSession } from '@/shared/session/SessionProvider'
import { tiene } from '@/shared/session/roles'
import { avisar } from '@/shared/ui/avisos'
import { copiarAlPortapapeles } from '@/shared/ui/copiar'
import { HojaAcciones } from '@/shared/ui/HojaAcciones'
import { BotonPrimario, BotonSecundario } from '@/shared/ui/Botones'
import { Checkbox } from '@/shared/ui/checkbox'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { DataTable } from '@/shared/ui/DataTable'
import { TextoExpandible } from '@/shared/ui/TextoExpandible'
import { EtiquetaActualizado } from '@/shared/ui/EtiquetaActualizado'
import { useRegistrarExportable } from '@/shared/ui/exportable'
import { FiltroImei } from '@/shared/ui/FiltroImei'
import { MenuCopiarCelda } from '@/shared/ui/MenuCopiarCelda'
import { PildoraContador } from '@/shared/ui/PildoraContador'
import { useAsignaciones, useBorrarAsignacionPulido, useCompletarPulidos } from '../api'
import { BotonPapelera } from '../componentes/BotonPapelera'
import { TogglesPendientes } from '../componentes/TogglesPendientes'
import { filtroImeiPendientes } from '../estado'
import { etiquetaContador, pasaImeis } from '../lib/filtros'
import { descripcionTrabajo } from '../lib/modelos'
import { ListaTarjetas } from './PartesTarjeta'
import { TarjetaPulido } from './TarjetaPulido'
import { FMT_PENDIENTES, textoCeldaPendiente } from './textoCelda'
import { CABECERAS_PULIDOS_PENDIENTES, filaPulidoPendiente, NOMBRE_CSV_PULIDOS_PENDIENTES } from './csvPulidos'

// Solo 'cliente' y 'asignadoPor' son propios de Pulidos (docs/paridad/pendientes.md: "y en Pulidos también Cliente
// y Asignado por"); textoCeldaPendiente no los copia en Reparaciones/Glass, así que aquí no se puede delegar. El
// resto de columnas son un calco exacto de textoCeldaPendiente: delegar en vez de duplicar la lógica de copia.
function textoCelda(rep: ReparacionResumen, columna: string): string | null {
  switch (columna) {
    case 'cliente': return rep.cliente ?? ''
    case 'asignadoPor': return rep.nombreTecnicoAsigna ?? ''
    default: return textoCeldaPendiente(rep, columna)
  }
}

/** Cuántos y cuáles va a completar: una línea por IMEI (con el modelo, la capacidad y el color si los tiene), las cinco primeras y cuántas más. */
const MAX_LINEAS_CONFIRMAR = 5
function textoConfirmarCompletar(reps: ReparacionResumen[]): string {
  const lineas = reps.slice(0, MAX_LINEAS_CONFIRMAR).map((r) => { const modelo = descripcionTrabajo(r); return modelo ? `${r.imei} · ${modelo}` : r.imei })
  if (reps.length > MAX_LINEAS_CONFIRMAR) lineas.push(`… y ${reps.length - MAX_LINEAS_CONFIRMAR} más`)
  return [`Has seleccionado ${etiquetaContador(reps.length, 'pulido', 'pulidos')}:`, ...lineas].join('\n')
}

export function PulidosPendientesPage() {
  const { sesion } = useSession()
  const movil = useEsMovil()
  const [hojaDe, setHojaDe] = useState<ReparacionResumen | null>(null)
  const [botonHoja, setBotonHoja] = useState<HTMLElement | null>(null)
  const esSuper = tiene(sesion, 'LOGISTICA')
  const { data = [], dataUpdatedAt, isRefetchError, refetch } = useAsignaciones('PULIDO')
  const [filtroImei, setFiltroImei] = useStore(filtroImeiPendientes)
  const [seleccionados, setSeleccionados] = useState<Set<string>>(new Set())
  // La selección sobrevive a las recargas y solo pierde los pulidos que ya no están en la lista. El JavaFX la vaciaba en cada
  // carga; con los avisos en directo la lista se recarga cuando cualquiera guarda algo en el taller, y se perdía a medio marcar.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- la recarga no es un evento de esta vista: llega de TanStack Query (sondeo, foco, aviso, "Actualizado") y solo se ve en data, así que no hay un manejador en el que quitar los que ya no están
  useEffect(() => setSeleccionados((prev) => {
    const siguen = data.filter((r) => prev.has(r.idRep)).map((r) => r.idRep)
    return siguen.length === prev.size ? prev : new Set(siguen)
  }), [data])
  const [seleccionada, setSeleccionada] = useState<string | null>(null)
  const [aBorrar, setABorrar] = useState<ReparacionResumen | null>(null)
  const completar = useCompletarPulidos()
  const borrar = useBorrarAsignacionPulido()

  const visibles = useMemo(() => { const imeis = imeisValidos(filtroImei); return data.filter((r) => pasaImeis(r.imei, imeis)) }, [data, filtroImei])
  // Solo cuenta lo que se ve. El JavaFX marcaba con «Seleccionar todo» también lo que el filtro ocultaba y lo completaba:
  // con el filtro por IMEI en un pulido se completaban todos (incidencia del taller, 2026-10-20). Una casilla marcada que
  // el filtro oculta se conserva, pero ni se cuenta ni se completa.
  const marcados = useMemo(() => visibles.filter((r) => seleccionados.has(r.idRep)), [visibles, seleccionados])
  // Lo que enseña el diálogo de confirmación y lo que se manda al confirmar: una recarga con el diálogo abierto puede
  // quitar pulidos de la selección, pero no cambia lo que el técnico está confirmando.
  const [aCompletar, setACompletar] = useState<ReparacionResumen[] | null>(null)

  function marcar(id: string, marcado: boolean) {
    setSeleccionados((prev) => { const s = new Set(prev); if (marcado) s.add(id); else s.delete(id); return s })
  }
  function seleccionarTodo() {
    setSeleccionados((prev) => (visibles.length > 0 && visibles.every((r) => prev.has(r.idRep)) ? new Set() : new Set(visibles.map((r) => r.idRep))))
  }
  // Calco de completarSeleccionados, con confirmación: la selección se vacía (y la lista se recarga, useCompletarPulidos)
  // solo si el guardado va bien; si falla, el diálogo de error y la selección se quedan.
  function completarSeleccionados() {
    if (marcados.length > 0) setACompletar(marcados)
  }
  function confirmarCompletar() {
    if (aCompletar) completar.mutate(aCompletar.map((r) => r.idRep), { onSuccess: () => setSeleccionados(new Set()) })
    setACompletar(null)
  }

  const columnas = useMemo<ColumnDef<ReparacionResumen>[]>(() => {
    const base: ColumnDef<ReparacionResumen>[] = [
      { id: 'check', header: '', size: 40, maxSize: 40, cell: ({ row }) => <Checkbox aria-label={`Seleccionar ${row.original.idRep}`} checked={seleccionados.has(row.original.idRep)} onCheckedChange={(v) => marcar(row.original.idRep, v === true)} /> },
      { id: 'id', accessorKey: 'idRep', header: 'Id Asignación', size: 90, maxSize: 90 },
      { id: 'imei', accessorKey: 'imei', header: 'IMEI', size: 130, maxSize: 130 },
      { id: 'modelo', header: 'Modelo', size: 200, accessorFn: (r) => descripcionTrabajo(r), cell: ({ getValue }) => <TextoExpandible titulo="Modelo" texto={getValue<string>()} /> },
      { id: 'fecha', header: 'Fecha asignación', size: 130, maxSize: 130, accessorFn: (r) => formatear(r.fechaAsig, FMT_PENDIENTES) },
      { id: 'comentario', header: 'Comentario', size: 90, cell: ({ row }) => <TextoExpandible titulo="Comentario" texto={row.original.comentarioAsignacion} /> },
      { id: 'cliente', header: 'Cliente', size: 110, accessorFn: (r) => r.cliente ?? '' },
      { id: 'asignadoPor', header: 'Asignado por', size: 120, accessorFn: (r) => r.nombreTecnicoAsigna ?? '—' },
    ]
    if (esSuper) base.push({ id: 'borrar', header: '', size: 50, maxSize: 50, cell: ({ row }) => <BotonPapelera onClick={() => setABorrar(row.original)} /> })
    return base
  }, [esSuper, seleccionados])

  useRegistrarExportable(() => descargarCsv(NOMBRE_CSV_PULIDOS_PENDIENTES, CABECERAS_PULIDOS_PENDIENTES, visibles.map(filaPulidoPendiente)))

  return (
    <div className="p-10 max-md:p-3 max-md:pb-24">
      <TogglesPendientes />
      <div className="mb-3 flex items-center gap-3">
        <h1 className="text-2xl font-bold text-azul-medio max-md:text-[17px]">Mis pulidos pendientes</h1>
        <PildoraContador texto={etiquetaContador(visibles.length, 'pendiente', 'pendientes', 999)} />
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-3 max-md:gap-2">
        <FiltroImei valor={filtroImei} onChange={setFiltroImei} className="max-md:h-11 max-md:w-full max-md:basis-full" />
        <BotonSecundario onClick={() => setFiltroImei('')} className="max-md:h-11">Limpiar filtros</BotonSecundario>
        <BotonSecundario className="ml-6 max-md:ml-0 max-md:h-11" onClick={seleccionarTodo}>Seleccionar todo</BotonSecundario>
        {/* Deshabilitado también mientras se guarda: la selección ya no se vacía al pulsar y un segundo clic repetiría el
            lote (en el JavaFX la llamada bloquea la ventana). */}
        {!movil && <BotonPrimario disabled={marcados.length === 0 || completar.isPending} onClick={completarSeleccionados}>Completar seleccionados</BotonPrimario>}
      </div>
      {movil ? (
        <ListaTarjetas vacio="No tienes pulidos pendientes">
          {visibles.map((r) => (
            <TarjetaPulido key={r.idRep} rep={r} marcado={seleccionados.has(r.idRep)} onAlternar={() => marcar(r.idRep, !seleccionados.has(r.idRep))} onMas={(boton) => { setBotonHoja(boton); setHojaDe(r) }} />
          ))}
        </ListaTarjetas>
      ) : (
        <DataTable
          columns={columnas}
          data={visibles}
          vacio="No tienes pulidos pendientes"
          ajuste="fluido"
          getRowId={(r) => r.idRep}
          seleccionada={seleccionada}
          onSeleccionar={setSeleccionada}
          menuFila={(r, celda) => <MenuCopiarCelda texto={textoCelda(r, celda.columnaId)} celda={celda} />}
        />
      )}
      {movil && (
        <div data-barra-inferior className="fixed inset-x-0 bottom-0 z-20 border-t border-fila-sep bg-superficie px-3 pt-2.5 pb-3.5">
          <BotonPrimario className="h-11 w-full" disabled={marcados.length === 0 || completar.isPending} onClick={completarSeleccionados}>
            {`Completar seleccionados${marcados.length > 0 ? ` (${marcados.length})` : ''}`}
          </BotonPrimario>
        </div>
      )}
      <HojaAcciones
        abierta={hojaDe !== null}
        titulo={hojaDe?.imei ?? ''}
        subtitulo={hojaDe ? `${hojaDe.idRep} · ${descripcionTrabajo(hojaDe)}` : undefined}
        opciones={[{ clave: 'copiar', texto: 'Copiar IMEI' }, ...(esSuper ? [{ clave: 'borrar', texto: 'Borrar asignación', peligro: true }] : [])]}
        onElegir={(clave) => {
          if (!hojaDe) return
          if (clave === 'copiar') { void copiarAlPortapapeles(hojaDe.imei); avisar({ texto: `IMEI ${hojaDe.imei} copiado`, tipo: 'ok' }) }
          if (clave === 'borrar') setABorrar(hojaDe)
        }}
        onCerrar={() => setHojaDe(null)}
        devolverFocoA={botonHoja}
      />
      <EtiquetaActualizado actualizadoEn={dataUpdatedAt} sinActualizar={isRefetchError} onRecargar={() => refetch({ throwOnError: true })} />
      <ConfirmDialog
        abierto={aCompletar !== null}
        titulo={`Completar ${etiquetaContador(aCompletar?.length ?? 0, 'pulido', 'pulidos')}`}
        descripcion={textoConfirmarCompletar(aCompletar ?? [])}
        textoAccion={`Completar ${etiquetaContador(aCompletar?.length ?? 0, 'pulido', 'pulidos')}`}
        onCancelar={() => setACompletar(null)}
        onConfirmar={confirmarCompletar}
      />
      <ConfirmDialog
        abierto={aBorrar !== null}
        titulo={`Borrar asignación ${aBorrar?.idRep ?? ''}`}
        descripcion="El pulido dejará de estar asignado y desaparecerá de tus pendientes."
        textoAccion="Borrar asignación"
        onCancelar={() => setABorrar(null)}
        onConfirmar={() => { if (aBorrar) borrar.mutate(aBorrar.idRep); setABorrar(null) }}
      />
    </div>
  )
}
