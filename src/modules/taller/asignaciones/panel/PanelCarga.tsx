import { useEffect, useRef, useState, type ReactNode, type Ref, type RefObject } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate } from 'react-router'
import { CLAVE_CARGA_TECNICOS } from '@/shared/api/cargaTecnicos'
import type { CargaTecnicosRespuesta } from '@/shared/api/client'
import {
  abrirPanelCarga, cambiarAlcancePanelCarga, cerrarPanelCarga, minimizarPanelCarga, moverPanelCarga, pedirFiltroPorTecnico,
  usePanelCarga, type EstadoPanelCarga, type PanelCarga as Recordado,
} from '@/shared/lib/panelCarga'
import { cn } from '@/shared/lib/utils'
import { ATRIBUTO_ENCIMA_DE_VENTANAS } from '@/shared/ui/dialog'
import { useSession } from '@/shared/session/SessionProvider'
import { tiene } from '@/shared/session/roles'
import { useCargaTecnicos } from '../api'
import { altoMiniBarra, CLASE_BARRA_NIVEL, cuantosAlta, nivelCarga, ordenarPorCarga, pctTotal, separarAusentes, TEXTO_NO_VIENEN_HOY } from '../carga'
import { FilaTecnico } from './FilaTecnico'
import { SalidaDiaDialog } from './SalidaDiaDialog'
import { ToggleAlcance } from './ToggleAlcance'
import { useArrastre } from './useArrastre'
import { useColocarAnclado } from './useColocarAnclado'

const RUTA_ASIGNACIONES = '/reparaciones/asignaciones'
/** Pantallas donde el panel flotante no se pinta. */
const RUTAS_SIN_PANEL = ['/telefonos/pedidos']
const MSG_ERROR = 'No se pudo cargar la carga de técnicos.'
const MSG_SIN_TECNICOS = 'Sin técnicos activos'
/** Nombre accesible de la lista: puede haber otras listas en la pantalla. */
const ETIQUETA_LISTA = 'Carga por técnico'
/** Hay una ventana abierta si existe su fondo oscuro (el mismo criterio que usa la capa CSS del panel). */
const hayVentanaAbierta = () => document.querySelector('[data-slot="dialog-overlay"]') !== null

/** Panel flotante «Carga de técnicos» (spec 0.9.20): en cualquier pantalla, solo para quien asigna (LOGISTICA) o mide (RENDIMIENTO); para el resto
 *  no monta nada ni pide nada. Abierto, minimizado (pastilla) o cerrado, según lo que recuerde el navegador. */
export function PanelCarga() {
  const { sesion } = useSession()
  const { pathname } = useLocation()
  if (!tiene(sesion, 'LOGISTICA') && !tiene(sesion, 'RENDIMIENTO')) return null
  // En «Teléfonos › Pedidos» no se pinta (taparía las cabeceras de la tabla). No se toca lo recordado: al salir vuelve como estaba.
  if (RUTAS_SIN_PANEL.includes(pathname.replace(/\/+$/, ''))) return null
  return <PanelCargaVisible />
}

function PanelCargaVisible() {
  const recordado = usePanelCarga()
  // Abierto o minimizado pide (la pastilla enseña datos); cerrado, nada.
  const consulta = useCargaTecnicos(recordado.estado !== 'cerrado')
  // Ratón encima (o arrastrando): se pinta la última copia, para que ninguna fila se mueva bajo el cursor. Se apunta en QUÉ
  // estado entró el ratón: al minimizar o cerrar con el ratón encima, el `pointerleave` no llega (la caja desaparece), y así
  // la pastilla o el panel nuevos no se quedan congelados. Además, en cada cambio de estado se olvida el «encima»: si no, al
  // volver a ese estado desde fuera (teclado, botón de la barra azul) sin pasar el ratón, el panel seguiría congelado.
  const [encimaDe, setEncimaDe] = useState<EstadoPanelCarga | null>(null)
  const [estadoVisto, setEstadoVisto] = useState(recordado.estado)
  if (estadoVisto !== recordado.estado) {
    setEstadoVisto(recordado.estado)
    setEncimaDe(null)
  }
  // Al guardar una salida (spec 2026-12-28 §6.2) no se congela hasta pintar la carga siguiente, aunque el ratón entre antes de
  // que llegue. Se apunta la fecha de los datos de ese momento, leída de la caché: la del render sería la de cuando se pulsó
  // «Guardar», y pudo llegar otra carga entretanto. La lectura pedida antes de guardar no cuenta: la regla general del
  // QueryClient ya la ha cancelado al volver a pedir. Si la nueva falla, se espera a la siguiente que llegue.
  const queryClient = useQueryClient()
  const [guardadoCon, setGuardadoCon] = useState<number | null>(null)
  const descongelar = () => setGuardadoCon(queryClient.getQueryState(CLAVE_CARGA_TECNICOS)?.dataUpdatedAt ?? null)
  if (guardadoCon !== null && consulta.dataUpdatedAt !== guardadoCon) setGuardadoCon(null)
  // Con `guardadoCon` aún puesto, este render ya pinta (y copia) la carga nueva; el siguiente vuelve a congelar.
  const datos = useCongelado(consulta.data, encimaDe === recordado.estado && guardadoCon === null)
  const raton = { onPointerEnter: () => setEncimaDe(recordado.estado), onPointerLeave: () => setEncimaDe(null) }

  if (recordado.estado === 'cerrado') return null
  if (recordado.estado === 'minimizado') return <Pastilla recordado={recordado} datos={datos} {...raton} />
  return <Ventana recordado={recordado} datos={datos} error={consulta.isError} onDescongelar={descongelar} {...raton} />
}

/** `valor`, salvo mientras `congelado`: entonces, el último que se pintó. Solo congela si ya hay algo pintado (`copia`
 *  definida): con el ratón encima durante la primera carga no hay nada que conservar y los datos salen al llegar. Ajuste de
 *  estado durante el render, sin efecto. */
function useCongelado<T>(valor: T, congelado: boolean): T {
  const [copia, setCopia] = useState(valor)
  const congela = congelado && copia !== undefined
  if (!congela && copia !== valor) setCopia(valor)
  return congela ? copia : valor
}

/** Ratón encima según el DOM, no según React: la burbuja y la ventana son portales y, colgando del panel, React las cuenta
 *  como «dentro»; al cerrarse bajo el ratón no llega la salida y el panel se quedaría congelado.
 *  La caja de `ref` tiene que pintarse siempre: el efecto no se entera si aparece o cambia más tarde. */
function useRatonEncima(ref: RefObject<HTMLElement | null>, entrar: () => void, salir: () => void) {
  useEffect(() => {
    const caja = ref.current
    if (!caja) return
    caja.addEventListener('pointerenter', entrar)
    caja.addEventListener('pointerleave', salir)
    return () => {
      caja.removeEventListener('pointerenter', entrar)
      caja.removeEventListener('pointerleave', salir)
    }
  }, [ref, entrar, salir])
}

/** Pulsar un técnico: Asignaciones con su filtro en solitario; el panel sigue abierto (spec 0.9.20 §2). Con una ventana
 *  abierta fuera de Asignaciones no hace nada: navegar la cerraría y se perdería lo que tuviera sin guardar. En Asignaciones
 *  sí: filtra la tabla de detrás y la ventana no se toca. */
function useElegirTecnico() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return (idTec: number) => {
    if (hayVentanaAbierta() && pathname !== RUTA_ASIGNACIONES) return
    pedirFiltroPorTecnico(idTec)
    if (pathname !== RUTA_ASIGNACIONES) navigate(RUTA_ASIGNACIONES)
  }
}

type PropsVista = {
  recordado: Recordado
  datos: CargaTecnicosRespuesta | undefined
  onPointerEnter: () => void
  onPointerLeave: () => void
}

/** Capa del panel y la pastilla (spec 0.9.20 §2, «Capas»): z-30 normalmente (bajo la campana, el rastro y los menús); con
 *  una ventana abierta (existe su fondo oscuro), por encima de ella (z-[55]) y por debajo de la capa de carga (z-[60]).
 *  1.6.0: en el móvil (< 768 px), la posición que pone `useColocarAnclado` se pisa con `max-md:!…`: el panel va abajo a todo el ancho
 *  y la pastilla abajo a la derecha. Arrastrar no la mueve.
 *  También en el móvil las ventanas van a pantalla entera y su pie (los botones) quedaría tapado: allí el panel se queda en z-30,
 *  por debajo de ellas (`max-md:` va después en el CSS y gana a la variante de ventana abierta). */
const CAPA = 'z-30 [body:has([data-slot=dialog-overlay])_&]:z-[55] max-md:[body:has([data-slot=dialog-overlay])_&]:z-30'
/** Móvil: si la pantalla tiene una barra fija abajo (`data-barra-inferior`, p. ej. «Completar seleccionados» de Pulidos, 68 px), el
 *  panel y la pastilla se suben por encima de ella (76 px = 68 + 8 de hueco). Sin barra, no cambia nada; en el escritorio tampoco. */
const ENCIMA = { [ATRIBUTO_ENCIMA_DE_VENTANAS]: '' }

function Ventana({ recordado, datos, error, onPointerEnter, onPointerLeave, onDescongelar }: PropsVista & { error: boolean; onDescongelar: () => void }) {
  const cajaRef = useRef<HTMLElement>(null)
  useColocarAnclado(cajaRef, recordado.ancla)
  useRatonEncima(cajaRef, onPointerEnter, onPointerLeave)
  const asa = useArrastre(cajaRef, moverPanelCarga)
  const elegir = useElegirTecnico()
  // Elegir lleva a Asignaciones, que RENDIMIENTO sin LOGISTICA no tiene: esa fila no se pulsa.
  const { sesion } = useSession()
  const puedeElegir = tiene(sesion, 'LOGISTICA')
  // Salida del día (1.20.0): solo RENDIMIENTO (y ADMIN, que lo lleva) ve el reloj y abre la ventana.
  const puedeSalida = tiene(sesion, 'RENDIMIENTO')
  const [salidaDe, setSalidaDe] = useState<{ idTec: number; nombre: string } | null>(null)
  // La ventana se abre sin `DialogTrigger`, así que Radix no sabe a quién devolver el foco al cerrarla: se hace aquí.
  // Si el reloj ya no está (pasó a ausente, o su fila se fue), va al botón de minimizar, que está siempre.
  const focoAntes = useRef<Element | null>(null)
  const minimizarRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const antes = focoAntes.current
    if (salidaDe || !antes) return
    focoAntes.current = null
    const destino = antes.isConnected ? antes : minimizarRef.current
    if (destino instanceof HTMLElement) destino.focus()
  }, [salidaDe])
  // El foco vuelve al reloj pulsado, y no a `activeElement`: en macOS, Safari y Firefox no dan el foco al botón que se pulsa y
  // sería <body>. Con otra ventana abierta, al campo que lo tenía en ella (pulsar en el panel no se lo quita).
  const abrirSalida = (idTec: number, nombre: string, reloj: HTMLElement) => {
    focoAntes.current = hayVentanaAbierta() ? document.activeElement : reloj
    setSalidaDe({ idTec, nombre })
  }
  const filas = datos ? ordenarPorCarga(datos[recordado.alcance]) : null
  const { presentes, ausentes } = separarAusentes(filas ?? [])
  const fila = (f: (typeof presentes)[number]) => (
    <li key={f.idTec} className="py-[3px] transition-opacity duration-150 group-hover/carga:opacity-35 hover:opacity-100!">
      <FilaTecnico
        fila={f}
        alcance={recordado.alcance}
        onElegir={puedeElegir ? () => elegir(f.idTec) : undefined}
        onSalida={puedeSalida ? (reloj) => abrirSalida(f.idTec, f.nombre, reloj) : undefined}
      />
    </li>
  )
  return (
    <>
      <section
        ref={cajaRef}
        aria-label="Carga de técnicos"
        data-testid="panel-carga"
        {...ENCIMA}
        style={{ pointerEvents: 'auto' }}
        // Con una ventana abierta, tocar el panel no mueve el foco: se queda en el campo de la ventana (si no, Radix lo
        // devuelve ahí con el texto entero seleccionado y lo medio escrito se pisaría). Sin ventana, los botones toman el
        // foco como siempre. Los eventos de puntero, los clics y los arrastres no cambian.
        onMouseDown={(e) => { if (hayVentanaAbierta()) e.preventDefault() }}
        // Con la ventana de la salida abierta el panel no sube: a z-[55] le taparía el lado derecho (spec 2026-12-28 §6.2).
        className={cn(salidaDe ? 'z-30' : CAPA, 'fixed flex w-[440px] flex-col rounded-[10px] border border-pill-borde bg-superficie shadow-lg max-md:!top-auto max-md:!right-2 max-md:!bottom-2 max-md:!left-2 max-md:!w-auto max-md:[body:has([data-barra-inferior])_&]:!bottom-[76px] max-md:max-h-[60dvh] max-md:overflow-hidden')}
      >
        <div
          {...asa}
          title="Arrastra para moverlo"
          className="flex cursor-grab touch-none items-center gap-2 max-md:cursor-auto max-md:touch-auto border-b border-carga-pista py-2 pr-2.5 pl-3 select-none"
        >
          <span aria-hidden className="text-[12px] tracking-[-2px] text-texto-sub">⋮⋮</span>
          <h2 className="text-[13px] font-bold whitespace-nowrap text-azul-medio">Carga de técnicos</h2>
          <ToggleAlcance valor={recordado.alcance} onCambio={cambiarAlcancePanelCarga} />
          <span className="flex-1" />
          <BotonIcono ref={minimizarRef} etiqueta="Minimizar el panel de carga" titulo="Minimizar" onClick={minimizarPanelCarga}>–</BotonIcono>
          <BotonIcono etiqueta="Cerrar el panel de carga" titulo="Cerrar" onClick={cerrarPanelCarga}>×</BotonIcono>
        </div>
        <div
          // Con una ventana abierta, el bloqueo de scroll de Radix (oyente en `document`) cancela la rueda y el arrastre
          // táctil fuera de ella. Parar la propagación evita que lleguen y el navegador desplaza la lista de forma nativa
          // (suave, con inercia, táctil), con o sin ventana. Mismo patrón que `noCancelarDesplazamiento` en shared/ui/popover.tsx.
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          className="max-h-[min(460px,calc(100vh-140px))] min-h-[60px] max-md:max-h-[calc(60dvh-50px)] overflow-y-auto px-2 py-1.5"
        >
          {filas === null ? (
            error ? (
              <p role="alert" className="py-4 text-center text-[13px] text-texto-error">{MSG_ERROR}</p>
            ) : (
              <p className="py-4 text-center text-[13px] text-azul-gris">Cargando…</p>
            )
          ) : filas.length === 0 ? (
            <p className="py-4 text-center text-[13px] text-azul-gris">{MSG_SIN_TECNICOS}</p>
          ) : (
            // group/carga: al pasar el ratón por la lista, las demás filas se atenúan (como en la ventana de antes). La
            // separación es padding de cada <li>, no `gap` del <ul>, para que no haya hueco que atenúe sin resaltar nada.
            <ul aria-label={ETIQUETA_LISTA} className="group/carga flex flex-col">
              {presentes.map(fila)}
              {ausentes.length > 0 && (
                // Separador: no es una fila, así que no se atenúa con el ratón.
                <li className="flex items-center gap-2 px-1 pt-2 pb-0.5">
                  <span className="text-[10px] font-semibold tracking-wide text-azul-gris uppercase">{TEXTO_NO_VIENEN_HOY}</span>
                  <span aria-hidden className="h-px flex-1 bg-carga-pista" />
                </li>
              )}
              {ausentes.map(fila)}
            </ul>
          )}
        </div>
      </section>
      {/* Hermana de la <section>, no hija: dentro, su `onMouseDown` les quitaría el foco a los campos de la ventana. */}
      {salidaDe && (
        <SalidaDiaDialog
          idTec={salidaDe.idTec}
          nombre={salidaDe.nombre}
          onCerrar={() => setSalidaDe(null)}
          onGuardado={onDescongelar}
        />
      )}
    </>
  )
}

function BotonIcono({ ref, etiqueta, titulo, onClick, children }: { ref?: Ref<HTMLButtonElement>; etiqueta: string; titulo: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      ref={ref}
      type="button"
      data-no-arrastre
      aria-label={etiqueta}
      title={titulo}
      onClick={onClick}
      className="flex size-6 cursor-pointer items-center justify-center rounded-md text-[15px] leading-none text-azul-gris hover:bg-pill-bg hover:text-azul-noche"
    >
      {children}
    </button>
  )
}

/** Minimizado: «Carga», una mini-barra por técnico (en el orden de la lista) y cuántos están al 90 % o más. La pastilla
 *  entera es el asa; un clic sin arrastrar la abre. Sin datos, solo «Carga». Abre el contenedor, no el botón interior:
 *  `useArrastre` captura el puntero en la pastilla y el navegador manda entonces el clic al contenedor, no al botón. El
 *  botón sigue ahí para el teclado: Intro o Espacio sobre él lanzan un clic que sube hasta el contenedor. */
function Pastilla({ recordado, datos, onPointerEnter, onPointerLeave }: PropsVista) {
  const cajaRef = useRef<HTMLDivElement>(null)
  useColocarAnclado(cajaRef, recordado.ancla)
  useRatonEncima(cajaRef, onPointerEnter, onPointerLeave)
  const asa = useArrastre(cajaRef, moverPanelCarga)
  const filas = datos ? ordenarPorCarga(datos[recordado.alcance]) : null
  const altas = filas ? cuantosAlta(filas) : 0
  const separadas = separarAusentes(filas ?? [])
  const enOrden = [...separadas.presentes, ...separadas.ausentes]
  return (
    <div
      ref={cajaRef}
      {...asa}
      data-testid="pastilla-carga"
      {...ENCIMA}
      style={{ pointerEvents: 'auto' }}
      // Igual que en el panel: con una ventana abierta, tocar la pastilla no le quita el foco a su campo.
      onMouseDown={(e) => { if (hayVentanaAbierta()) e.preventDefault() }}
      onClick={(e) => {
        if (e.target instanceof Element && e.target.closest('[data-no-arrastre]')) return
        abrirPanelCarga()
      }}
      title="Clic: abrir el panel · arrastra para moverla"
      className={cn(
        CAPA,
        'fixed flex cursor-grab touch-none max-md:cursor-pointer max-md:touch-auto items-center gap-2 rounded-[20px] bg-azul-noche py-[7px] pr-2 pl-3.5 text-[12px] font-bold whitespace-nowrap text-superficie shadow-lg select-none hover:bg-azul-noche-hover max-md:!top-auto max-md:!right-2 max-md:!bottom-2 max-md:!left-auto max-md:[body:has([data-barra-inferior])_&]:!bottom-[76px]',
      )}
    >
      <button type="button" aria-label="Abrir el panel de carga" className="flex cursor-pointer items-center gap-2">
        <span>Carga</span>
        {filas !== null && (
          <>
            <span aria-hidden className="flex h-4 items-end gap-0.5">
              {enOrden.map((f) => (
                <i
                  key={f.idTec}
                  className={cn('block w-1 rounded-[1px]', f.ausente || f.sinJornada ? 'bg-texto-sub' : CLASE_BARRA_NIVEL[nivelCarga(pctTotal(f))])}
                  style={{ height: `${altoMiniBarra(f)}px` }}
                />
              ))}
            </span>
            <span title="Técnicos al 90 % o más" className={cn('rounded-[10px] px-[7px] py-px text-[11px]', altas > 0 ? 'bg-carga-alta' : 'bg-white/18')}>
              {altas} al 90 %+
            </span>
          </>
        )}
      </button>
      <button
        type="button"
        data-no-arrastre
        onClick={cerrarPanelCarga}
        aria-label="Cerrar el panel de carga"
        title="Cerrar"
        className="flex size-5 cursor-pointer items-center justify-center rounded-full bg-white/12 text-[12px] leading-none"
      >
        ×
      </button>
    </div>
  )
}
