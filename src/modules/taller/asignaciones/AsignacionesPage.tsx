import { useEffect, useMemo, useState } from 'react'
import type { ReparacionResumen } from '@/shared/api/client'
import { descargarCsv } from '@/shared/lib/csv'
import { hoyMadrid } from '@/shared/lib/fechas'
import { useSession } from '@/shared/session/SessionProvider'
import { tiene } from '@/shared/session/roles'
import { BotonPrimario, BotonSecundario } from '@/shared/ui/Botones'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { DataTable } from '@/shared/ui/DataTable'
import { EtiquetaActualizado } from '@/shared/ui/EtiquetaActualizado'
import { useRegistrarExportable } from '@/shared/ui/exportable'
import { PildoraContador } from '@/shared/ui/PildoraContador'
import { useTecnicos } from '../api'
import { opcionesCliente } from '../imeis/agrupacion'
import { etiquetaContador } from '../lib/filtros'
import { useAsignacionesTodas, useBorrarAsignacion } from './api'
import { BarraFiltros } from './BarraFiltros'
import { claseFilaAsignacion, crearColumnas } from './columnas'
import { contarTecnicosPorImei } from './conteoTecnicos'
import { CABECERAS_ASIGNACIONES, filaAsignacionCsv, NOMBRE_CSV_ASIGNACIONES } from './csv'
import { useEditores } from './editores/useEditores'
import { aplicarFiltros, contarFiltros, FILTROS_VACIOS, incorporarClientesNuevos, type EstadoFiltros } from './filtros'
import { MenuAsignacion } from './MenuAsignacion'
import { AsignacionesMovil } from './movil/AsignacionesMovil'
import { HojaFiltrosAsignaciones } from './movil/HojaFiltrosAsignaciones'
import { AsignarTrabajosDialog } from './modal/AsignarTrabajosDialog'
import { TecnicosGlassDialog } from './TecnicosGlassDialog'
import { useAccionConDeshacer } from './useAccionConDeshacer'
import { useEsMovil } from '@/shared/lib/movil'
import { useInteraccionesAbiertas } from '@/shared/lib/useInteraccionesAbiertas'
import { abrirPanelCarga, recibirFiltroPorTecnico } from '@/shared/lib/panelCarga'

/** Tope del contador, calco de actualizarContador() del JavaFX ("999+ asignaciones"). */
const TOPE_CONTADOR = 999

/**
 * Vista de asignaciones pendientes del supertécnico (spec 3a): las tres categorías en una sola tabla, sin ordenación
 * por columna (D5). La lista llega ya ordenada por `useAsignacionesTodas`, así que aquí solo se filtra.
 */
export function AsignacionesPage() {
  // La ruta la abren SUPERTECNICO y ADMIN (D6), y el ADMIN entra en solo lectura: sin "Asignar", sin papelera, sin
  // reasignar y sin tocar los técnicos de glass (spec §12). Es la capa visible, nada más: las escrituras que la
  // vista usa ya exigen el rol en el servidor, así que ocultar los controles es comodidad, no la protección.
  const { sesion } = useSession()
  const soloLectura = !tiene(sesion, 'LOGISTICA') // 1.4.0: el ADMIN incluye LOGISTICA y ya no está en solo lectura
  // D4: mientras haya un menú, un desplegable, un editor o la ventana de técnicos de glass abiertos, el sondeo se
  // congela. `marcar` es estable entre renders (useInteraccionesAbiertas lo memoiza sin dependencias), y eso es lo
  // que exigen BarraFiltros, MenuAsignacion, useEditores y el efecto del borrado: lo llevan en las dependencias de
  // su efecto, y con una identidad nueva por render el aviso parpadearía false→true y descongelaría el sondeo a
  // ratos, justo mientras el usuario interactúa.
  const { hayAlguna, marcar } = useInteraccionesAbiertas()
  const { data = [], dataUpdatedAt, isRefetchError, refetch } = useAsignacionesTodas({ activo: !hayAlguna })
  // Urgente y chasis se escriben al instante, como en el JavaFX, pero con unos segundos para deshacerlo (D2). El hook
  // vive aquí y no en el menú: el menú se desmonta al cerrarse y se llevaría el aviso por delante.
  const { ejecutar, aviso } = useAccionConDeshacer()
  // Los tres editores del menú contextual, con sus diálogos: viven aquí por el mismo motivo que el aviso de
  // deshacer, porque el menú se desmonta al elegir el ítem y se llevaría el diálogo por delante.
  const { editarComentario, editarModelo, editarCliente, dialogos } = useEditores({ onInteraccion: marcar })
  // Los técnicos del desplegable de la celda son los activos, como el `getAllActivos()` del combo del JavaFX.
  const { data: tecnicos = [] } = useTecnicos(true)
  const [seleccionada, setSeleccionada] = useState<string | null>(null)
  const [filtros, setFiltros] = useState<EstadoFiltros>(FILTROS_VACIOS)
  // La papelera de la última columna (calco de PendientesPage): la rama de tres endpoints según el tipo vive en
  // `useBorrarAsignacion` (./api), aquí solo se le pasa la fila. El diálogo también cuenta para D4: mientras esté
  // abierto el sondeo debe congelarse, o la recarga movería la fila bajo el cursor y confirmaría sobre otra.
  const [aBorrar, setABorrar] = useState<ReparacionResumen | null>(null)
  // Pulsar un técnico en el panel de carga (0.9.20): el filtro de técnico con ese técnico EN SOLITARIO y el resto como
  // estaba (calco de la ventana de antes: `idsTecFiltro.clear()` del JavaFX). Llega por un aviso de un solo uso porque el
  // panel vive en el marco, fuera de la vista: si se pulsó desde otra pantalla, se recoge al montarse.
  useEffect(() => recibirFiltroPorTecnico((idTec) => setFiltros((f) => ({ ...f, tecnicos: [idTec] }))), [])
  // El diálogo de técnicos de glass: se lleva la consulta de técnicos dentro, que es la misma que ya usa la vista.
  const [glassAbierto, setGlassAbierto] = useState(false)
  // El modal "Asignar trabajos" se monta solo mientras está abierto: cada apertura empieza con el estado vacío y
  // sus consultas (técnicos, carga, clientes) solo se piden entonces. Congela el sondeo como las otras ventanas.
  const [asignando, setAsignando] = useState(false)
  // Móvil (< 768 px): cabecera, hoja «Filtros» y tarjetas en lugar de la barra y la tabla. La hoja de filtros congela el sondeo
  // como el diálogo de borrar.
  const movil = useEsMovil()
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false)
  // Solo congela mientras la hoja se ve: si la pantalla pasa a escritorio con la hoja abierta (girar una tablet),
  // la hoja se desmonta y el sondeo tiene que volver.
  const hojaFiltrosVisible = movil && filtrosAbiertos
  // Si la pantalla pasa a escritorio con la hoja abierta, se cierra: al volver al móvil no debe reaparecer sola.
  // Patrón «ajustar el estado durante el render» (sin useEffect + setState).
  const [movilAnterior, setMovilAnterior] = useState(movil)
  if (movilAnterior !== movil) {
    setMovilAnterior(movil)
    if (!movil) setFiltrosAbiertos(false)
  }
  useEffect(() => {
    if (!hojaFiltrosVisible) return
    marcar(true)
    return () => marcar(false)
  }, [hojaFiltrosVisible, marcar])
  const borrarAsignacion = useBorrarAsignacion()
  useEffect(() => {
    if (!aBorrar) return
    marcar(true)
    return () => marcar(false)
  }, [aBorrar, marcar])
  // Se recalcula en cada render (como en PendientesPage): si se congelase en un useMemo sin depender de nada, los
  // badges de entrega de glass se quedarían diciendo "Llegó HH:mm" pasada la medianoche con la pestaña abierta.
  const hoy = hoyMadrid()

  // Los clientes del desplegable son los presentes en lo cargado, no un catálogo: se repueblan en cada carga
  // (calco de cargarClientes() del JavaFX). Reutiliza el helper del maestro de IMEIs, que ya hace eso mismo.
  const clientes = useMemo(() => opcionesCliente(data), [data])
  // Un cliente que llega por primera vez en una recarga entra marcado aunque el filtro esté a medias (calco de
  // poblarFiltroCliente del JavaFX). Patrón "ajustar el estado durante el render", sin useEffect + setState.
  const [clientesConocidos, setClientesConocidos] = useState<string[]>([])
  const incorporacion = incorporarClientesNuevos(filtros, clientesConocidos, clientes)
  if (incorporacion !== null) {
    setClientesConocidos(incorporacion.conocidos)
    if (incorporacion.filtros !== filtros) setFiltros(incorporacion.filtros)
  }

  // El contador de la cabecera cuenta las filas ya filtradas (spec §9); el badge del lateral sigue siendo el total.
  const visibles = useMemo(() => aplicarFiltros(data, filtros), [data, filtros])
  // "Descargar CSV" del menú de usuario (spec SP6 §6.5, G7): las filas visibles tras los filtros, en el orden de la tabla,
  // como el exportarCSV del hotfix con la tabla de asignaciones a la vista. Lo tienen quienes ven la vista
  // (SUPERTECNICO y ADMIN); el ADMIN también exporta aunque la vista sea de solo lectura.
  useRegistrarExportable(() => descargarCsv(NOMBRE_CSV_ASIGNACIONES, CABECERAS_ASIGNACIONES, visibles.map(filaAsignacionCsv)))
  // El "N asignados" de la celda IMEI: técnicos distintos por IMEI sobre la lista COMPLETA, no sobre `visibles`.
  // En el JavaFX se calcula en cargar(), antes de filtrar, así que filtrar la tabla no baja el contador de las
  // filas que quedan a la vista: el teléfono lo siguen teniendo dos técnicos aunque solo se vea uno.
  const asignadosPorImei = useMemo(() => contarTecnicosPorImei(data), [data])

  // `ejecutar` es el mismo que recibe el menú contextual: un único aviso para toda la vista, venga la escritura de
  // la celda de técnico o del menú.
  const columnas = useMemo(
    () => crearColumnas({ soloLectura, tecnicos, ejecutar, onInteraccion: marcar, onBorrar: setABorrar, hoy, asignadosPorImei, onTipoCambiado: setSeleccionada }),
    [soloLectura, tecnicos, ejecutar, marcar, hoy, asignadosPorImei],
  )

  return (
    <div className="p-10 max-md:p-3">
      {movil ? (
        <>
          <div className="mb-3 flex items-center gap-2">
            <h1 className="text-[17px] font-bold text-azul-medio">Asignaciones pendientes</h1>
            <PildoraContador texto={etiquetaContador(visibles.length, 'asignación', 'asignaciones', TOPE_CONTADOR)} />
          </div>
          <div className="mb-3 flex flex-wrap gap-2">
            {!soloLectura && <BotonPrimario className="h-11 flex-1" onClick={() => setAsignando(true)}>Asignar</BotonPrimario>}
            <BotonSecundario className="h-11" onClick={() => setFiltrosAbiertos(true)}>{contarFiltros(filtros) > 0 ? `Filtros (${contarFiltros(filtros)})` : 'Filtros'}</BotonSecundario>
            <BotonSecundario className="h-11" onClick={() => setGlassAbierto(true)}>Técnicos de glass</BotonSecundario>
            <BotonSecundario className="h-11" onClick={abrirPanelCarga}>Carga</BotonSecundario>
          </div>
          <HojaFiltrosAsignaciones abierta={filtrosAbiertos} onCerrar={() => setFiltrosAbiertos(false)} valor={filtros} onCambio={setFiltros}
            tecnicos={tecnicos} clientes={clientes} nVisibles={visibles.length} />
        </>
      ) : (
        <>
      {/* Calco del único HBox del FXML, que lleva la fila entera: título · pastilla del contador · hueco elástico
          (el `Region HBox.hgrow="ALWAYS"`, aquí el `ml-auto` del primer botón) · "Técnicos de glass" · "Carga
          técnicos". El `spacing="12"` del HBox es el `gap-3`. `flex-wrap` para que en pantallas estrechas los
          botones bajen en vez de comerse el título. */}
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-azul-medio">Asignaciones pendientes</h1>
        <PildoraContador texto={etiquetaContador(visibles.length, 'asignación', 'asignaciones', TOPE_CONTADOR)} />
        <BotonSecundario className="ml-auto" onClick={() => setGlassAbierto(true)}>Técnicos de glass</BotonSecundario>
        <BotonSecundario onClick={abrirPanelCarga}>Carga técnicos</BotonSecundario>
      </div>
      {/* Filtrado en memoria sobre lo ya cargado (spec 3a, D7): ningún control vuelve al servidor.
          `onInteraccion` es el aviso de desplegable abierto, que congela el sondeo mientras esté desplegado. */}
      <BarraFiltros valor={filtros} onCambio={setFiltros} tecnicos={tecnicos} clientes={clientes} onInteraccion={marcar} />
      {/* El "Asignar" del FlowPane del JavaFX va en su propia fila: con los cinco filtros delante, en una sola
          quedaría cortado en cuanto la ventana se estrecha. Para el ADMIN no existe (spec §12): la fila entera
          desaparece, no se queda un botón muerto. */}
      {!soloLectura && (
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <BotonPrimario onClick={() => setAsignando(true)}>Asignar</BotonPrimario>
        </div>
      )}
        </>
      )}
      {movil ? (
        <AsignacionesMovil filas={visibles} hoy={hoy} asignadosPorImei={asignadosPorImei} soloLectura={soloLectura} tecnicos={tecnicos}
          seleccionada={seleccionada} onSeleccionar={setSeleccionada} ejecutar={ejecutar} onInteraccion={marcar} onBorrar={setABorrar}
          onTipoCambiado={setSeleccionada} editores={{ editarComentario, editarModelo, editarCliente }} />
      ) : (
        <DataTable
          columns={columnas}
          data={visibles}
          vacio="No hay asignaciones pendientes"
          ajuste="estirar"
          getRowId={(r) => r.idRep}
          seleccionada={seleccionada}
          onSeleccionar={setSeleccionada}
          filaClase={claseFilaAsignacion}
          menuFila={(fila, celda) => (
            <MenuAsignacion
              fila={fila}
              celda={celda}
              soloLectura={soloLectura}
              ejecutar={ejecutar}
              onEditarComentario={editarComentario}
              onEditarModelo={editarModelo}
              onEditarCliente={editarCliente}
              onInteraccion={marcar}
            />
          )}
        />
      )}
      <EtiquetaActualizado actualizadoEn={dataUpdatedAt} sinActualizar={isRefetchError} onRecargar={() => refetch({ throwOnError: true })} />
      {/* Calco literal de ConfirmDialog.mostrar (PendientesSuperTecnicoController:596-600): sin motivo, a diferencia
          del borrado con justificación de useAccionesTrabajo. La rama de qué endpoint usar vive en
          `useBorrarAsignacion`, no aquí. */}
      <ConfirmDialog
        abierto={aBorrar !== null}
        titulo={`Borrar asignación ${aBorrar?.idRep ?? ''}`}
        descripcion={
          aBorrar?.esIncidencia && aBorrar.idRepAnterior
            ? 'El técnico dejará de verla en su lista de pendientes y la incidencia se marcará como no activa en la tabla principal.'
            : 'El técnico dejará de verla en su lista de pendientes.'
        }
        textoAccion="Borrar asignación"
        onCancelar={() => setABorrar(null)}
        onConfirmar={() => {
          const fila = aBorrar
          if (!fila) return
          setABorrar(null)
          borrarAsignacion.mutate({ fila })
        }}
      />
      {/* Quién entra en la glass automática: al aceptar solo se mandan los cambios, y si alguno falla el diálogo
          se queda abierto con el aviso. Para el ADMIN los checks van deshabilitados y solo queda "Cerrar". */}
      <TecnicosGlassDialog
        abierto={glassAbierto}
        soloLectura={soloLectura}
        onCerrar={() => setGlassAbierto(false)}
        onInteraccion={marcar}
      />
      {asignando && <AsignarTrabajosDialog tabla={data} onCerrar={() => setAsignando(false)} onInteraccion={marcar} />}
      {aviso}
      {dialogos}
    </div>
  )
}
