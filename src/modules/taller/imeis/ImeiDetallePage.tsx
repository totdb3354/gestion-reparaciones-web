import { useEffect, useMemo, useState } from 'react'
import { Outlet, useLocation, useNavigate, useParams } from 'react-router'
import type { ReparacionResumen } from '@/shared/api/client'
import { descargarCsv } from '@/shared/lib/csv'
import { useEsMovil } from '@/shared/lib/movil'
import { useStore } from '@/shared/lib/store'
import { cn } from '@/shared/lib/utils'
import { useSession } from '@/shared/session/SessionProvider'
import { tiene } from '@/shared/session/roles'
import { avisar } from '@/shared/ui/avisos'
import { BotonSecundario } from '@/shared/ui/Botones'
import { copiarAlPortapapeles } from '@/shared/ui/copiar'
import { DataTable } from '@/shared/ui/DataTable'
import { useRegistrarExportable } from '@/shared/ui/exportable'
import type { OpcionHoja } from '@/shared/ui/HojaAcciones'
import { MenuHistorial, type AccionesHistorial } from '../componentes/MenuHistorial'
import { TITULOS_BORRAR, useAccionesTrabajo } from '../componentes/useAccionesTrabajo'
import { filtrosImeis, ultimoImeiVisto } from '../estado'
import { columnasTrabajo, textoCeldaTrabajo } from '../historial/columnasTrabajo'
import { estadoIncidencia } from '../lib/filtros'
import { movilDe } from '../lib/grupoImei'
import { opcionesHistorial, type ClaveOpcionHistorial } from '../lib/opcionesHistorial'
import { descripcionTrabajo } from '../lib/modelos'
import { esAjeno, filasDetalle, textoTrabajos } from './agrupacion'
import { BarraFiltrosImeis } from './BarraFiltrosImeis'
import { FMT } from './constantes'
import { CABECERAS_DETALLE, filaDetalle } from './csvImeis'
import { useFichaMovil, useRastro } from './apiNsys'
import { CorregirTallerDialog } from './CorregirTallerDialog'
import { FichaMovil } from './FichaMovil'
import { usePresencia } from '@/shared/ui/Deslizante'
import { PanelRastro } from './PanelRastro'
import { TrabajosMovil } from './TrabajosMovil'
import { useTrabajos, useTrabajosCargados } from './useTrabajos'

/** Detalle de un IMEI: calco de AgrupadoController en modo DETALLE (título "Agrupado por IMEI" sin contador, filtros, barra
 *  "← Volver · IMEI · modelo · N trabajos" justo encima de la tabla y tabla de trabajos con Tipo). */
const CLAVES_HISTORIAL: readonly string[] = ['editar', 'borrar', 'corregirCliente', 'anadirIncidencia', 'cancelarIncidencia'] satisfies ClaveOpcionHistorial[]
const esClaveHistorial = (clave: string): clave is ClaveOpcionHistorial => CLAVES_HISTORIAL.includes(clave)

export function ImeiDetallePage() {
  const { imei = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  // Desde el stock de teléfonos se vuelve a él (con su modelo y filtros); desde cualquier otro sitio, a la lista de IMEIs.
  const volverA = (location.state as { desde?: string } | null)?.desde === '/telefonos/stock' ? '/telefonos/stock' : '/reparaciones/imeis'
  const { sesion } = useSession()
  const puedeEditar = tiene(sesion, 'LOGISTICA')
  const trabajos = useTrabajos()
  // 0.9.17: la ficha de NSYS y el rastro, solo para SUPERTECNICO y ADMIN; el TECNICO ve el detalle como hoy.
  const veNsys = tiene(sesion, 'LOGISTICA')
  const ficha = useFichaMovil(imei, veNsys)
  const rastro = useRastro(imei, veNsys && !!ficha.data)
  const [rastroAbierto, setRastroAbierto] = useState(false)
  // El panel del rastro se queda montado mientras sale (desliza hacia la derecha).
  const rastroPresente = usePresencia(rastroAbierto && rastro.data ? rastro.data : null)
  const [corrigiendo, setCorrigiendo] = useState(false)
  const cargados = useTrabajosCargados()
  const sinTrabajos = cargados && !trabajos.some((t) => t.imei === imei)
  const [filtros] = useStore(filtrosImeis)
  // El maestro lo reselecciona al volver (también con el botón atrás del navegador).
  useEffect(() => { ultimoImeiVisto.set(imei) }, [imei])
  const detalle = useMemo(() => filasDetalle(trabajos, imei, filtros), [trabajos, imei, filtros])
  // 0.9.21: «iPhone 16 128GB Negro», con la capacidad y el color de NSYS de los trabajos del IMEI.
  const modelo = descripcionTrabajo(movilDe(trabajos.filter((t) => t.imei === imei)))
  const [seleccionada, setSeleccionada] = useState<string | null>(null)
  // Cada clic en un enlace "Id Rep. Anterior" pide a la tabla desplazarse hasta esa fila y enfocarse, aunque ya estuviera
  // seleccionada (AgrupadoController hace select(i); scrollTo(i); requestFocus() en cada clic).
  const [peticionDesplazamiento, setPeticionDesplazamiento] = useState(0)
  const { acciones, dialogos } = useAccionesTrabajo({ tituloBorrar: TITULOS_BORRAR.trabajo, avisoReferencia: 'Este trabajo está siendo referenciado' })
  // El :imei de la URL, no el de la reparación: al cerrar se vuelve exactamente a este detalle.
  const accionesMenu: AccionesHistorial = { ...acciones, editar: (rep) => void navigate(`/reparaciones/imeis/${imei}/editar/${rep.idRep}`, { state: location.state }) }
  const columnas = useMemo(() => columnasTrabajo({
    conTipo: true,
    patronFechas: FMT,
    tituloId: 'Id',
    onIrA: (idRep) => { setSeleccionada(idRep); setPeticionDesplazamiento((n) => n + 1) },
  }), [])
  const conFiltroTecnico = filtros.tecnicos.size > 0
  // Móvil: la hoja «⋯» de cada trabajo, con las opciones del clic derecho (opcionesHistorial) y «Copiar Id» (no hay celda que copiar).
  const movil = useEsMovil()
  const irA = (idRep: string) => { setSeleccionada(idRep); setPeticionDesplazamiento((n) => n + 1) }
  const opcionesHoja = (r: ReparacionResumen): OpcionHoja[] => [
    ...opcionesHistorial(r, puedeEditar, tiene(sesion, 'LOGISTICA')).map((o) => ({ clave: o.clave, texto: o.texto, peligro: o.clave === 'borrar' })),
    { clave: 'copiarId', texto: 'Copiar Id' },
  ]
  const elegirEnHoja = (r: ReparacionResumen, clave: string) => {
    if (clave === 'copiarId') {
      void copiarAlPortapapeles(r.idRep)
      avisar({ texto: `Id ${r.idRep} copiado`, tipo: 'ok' })
      return
    }
    if (esClaveHistorial(clave)) accionesMenu[clave](r)
  }

  useRegistrarExportable(() => descargarCsv(`agrupado_${imei}`, CABECERAS_DETALLE, detalle.filas.map(filaDetalle)))

  return (
    <div className="p-10 max-md:p-3">
      {/* El título de AgrupadoView.fxml es fijo (sin fx:id): se queda en el detalle; lblContador se oculta. */}
      {movil ? (
        <div className="mb-2 flex items-center gap-3">
          <BotonSecundario onClick={() => navigate(volverA)} className="h-11">← Volver</BotonSecundario>
          <span className="text-[13px] text-azul-gris">{textoTrabajos(detalle, conFiltroTecnico).replace(/^•\s*/, '')}</span>
        </div>
      ) : (
        <h1 className="mb-2 text-2xl font-bold text-azul-medio">Agrupado por IMEI</h1>
      )}
      {/* Sin ficha (técnico, o IMEI que no está en NSYS), el IMEI y el modelo, que en el escritorio van en la barra de encima de la tabla. */}
      {movil && !(veNsys && ficha.data) && (
        <p className="mb-2 text-[14px] font-bold text-azul-medio">{`IMEI: ${imei}`}{modelo && <span className="font-normal text-azul-gris">{` • ${modelo}`}</span>}</p>
      )}
      {veNsys && ficha.data && <FichaMovil ficha={ficha.data} eventos={rastro.data?.length ?? null} onVerRastro={() => setRastroAbierto(true)}
        onCorregir={() => setCorrigiendo(true)} />}
      {/* 0.9.21: solo SUPERTECNICO y ADMIN (veNsys) y solo si el IMEI está en el espejo (ficha.data). */}
      {veNsys && ficha.data && <CorregirTallerDialog ficha={ficha.data} abierto={corrigiendo} onCerrar={() => setCorrigiendo(false)} />}
      <BarraFiltrosImeis modo="detalle" />
      {movil ? (
        <TrabajosMovil filas={detalle.filas} vacio={veNsys && sinTrabajos ? 'Este móvil no ha pasado por el taller' : ''} patronFechas={FMT}
          esAjena={(r) => esAjeno(r, filtros)} seleccionada={seleccionada} peticion={peticionDesplazamiento} onIrA={irA}
          opciones={opcionesHoja} onElegir={elegirEnHoja} />
      ) : (
        <>
        {/* crearBarraNavegacion la inserta justo antes de la tabla, debajo de los filtros: HBox(12) con padding 6 0 6 0. */}
        <div className="flex items-center gap-3 py-1.5">
          <BotonSecundario onClick={() => navigate(volverA)}>← Volver</BotonSecundario>
          <span aria-hidden="true" className="h-6 w-px bg-fila-sep" />
          <span className="text-[13px] font-bold text-azul-medio">IMEI: {imei}</span>
          {modelo && <span className="text-[12px] text-azul-gris">• {modelo}</span>}
          <span className="text-[12px] text-azul-gris">{textoTrabajos(detalle, conFiltroTecnico)}</span>
        </div>
        <DataTable
          columns={columnas}
          data={detalle.filas}
          vacio={veNsys && sinTrabajos ? 'Este móvil no ha pasado por el taller' : ''}
          ajuste="estirar"
          // tabla.setFixedCellSize(44), la misma tabla que el maestro
          altoFila={44}
          getRowId={(r) => r.idRep}
          seleccionada={seleccionada}
          onSeleccionar={setSeleccionada}
          pedirDesplazamiento={peticionDesplazamiento}
          filaClase={(r) => cn('border-l-8', estadoIncidencia(r) === 'abiertas' ? 'border-l-fila-incidencia-brd' : estadoIncidencia(r) === 'cerradas' ? 'border-l-fila-reparado-brd' : 'border-l-transparent', esAjeno(r, filtros) && 'opacity-45')}
          menuFila={(r, celda) => <MenuHistorial rep={r} celda={celda} texto={textoCeldaTrabajo(r, celda.columnaId, FMT)} puedeEditar={puedeEditar} puedeCorregirCliente={tiene(sesion, 'LOGISTICA')} acciones={accionesMenu} />}
        />
        </>
      )}
      {rastroPresente.valor && (
        <PanelRastro imei={imei} eventos={rastroPresente.valor} saliendo={rastroPresente.saliendo} onCerrar={() => setRastroAbierto(false)}
          onIrATrabajo={(idRep) => { setSeleccionada(idRep); setPeticionDesplazamiento((n) => n + 1) }} />
      )}
      {dialogos}
      <Outlet />
    </div>
  )
}
