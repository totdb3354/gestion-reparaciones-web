import { Fragment, useState } from 'react'
import type { FilaAltaNsys, FilaCajaNsys, FilaColorNsys, FilaDescartadaNsys, FilaGradoNsys, FilaIgnoradaNsys, FilaRevisarNsys, FilaSinGradoNsys } from '@/shared/api/client'
import { COMPRUEBALO, diaNsys, ETIQUETA_AVISO, queHacerAviso, SIN_PRODUCTO_NSYS, textoAvisoTaller } from '@/shared/lib/telefonoNsys'
import { useEsMovil } from '@/shared/lib/movil'
import { cn } from '@/shared/lib/utils'
import { CeldaHecho } from './CeldaHecho'
import { EnlaceIgnorar } from './EnlaceIgnorar'
import { PildoraGrado } from './PildoraGrado'
import { ListaFilas, TarjetaFila, type Columna } from './TarjetaFila'
import {
  ETIQUETA_SIN_GRADO, marcada, gruposCajas, modeloDeFila, modeloDelTaller, notaGradoNsys, pendientes, QUE_HACER_SIN_GRADO, SIN_CAJA, textoBateriaDeFila, textoCaja, textoDescartado, textoDescartadoAntes,
  textoDesde, textoEnNsys, textoGradoNsys, textoIgnorado, textoIgnoradoAntes, textoPorQue, textoUltimoTrabajo, textoUltimoTrabajoSinGrado, textoVerDescartados, textoGrupoCaja, textoVerIgnorados, textoVuelta, type ConHecho, type GrupoCaja,
} from './porPasar'

/** Las cinco listas de «Por pasar a NSYS» (spec 0.9.22 §3.2-§3.5). El IMEI abre el detalle del móvil, como en la 0.9.21. */

const CELDA = 'px-2 py-1.5 align-top'
const GRIS = 'block text-[11px] text-azul-gris'
const CAMBIA_COLOR = 'inline-block rounded border border-taller-bg bg-taller-bg px-1.5 font-bold text-taller-text'
const CAMBIA_GRADO = 'inline-block rounded border border-tipo-reparacion-bg bg-tipo-reparacion-bg px-1.5 font-bold text-tipo-reparacion-text'
const FUERA = 'mt-0.5 inline-block rounded bg-fila-solicitud-bg px-1.5 text-[10.5px] font-bold text-fila-solicitud-brd'
const PEQUENO = 'h-[26px] cursor-pointer rounded-lg border border-borde-input bg-superficie px-2.5 text-[12px] font-semibold whitespace-nowrap text-azul-medio hover:bg-seleccion-suave disabled:cursor-not-allowed disabled:opacity-40 max-md:h-11 max-md:px-4 max-md:text-[14px]'
const ETIQUETA: Record<string, string> = {
  SIN_COLOR: 'bg-fila-solicitud-bg text-fila-solicitud-brd', SIN_GRADO: 'bg-tipo-reparacion-bg text-tipo-reparacion-text',
  SIN_DESHACER: 'bg-urgente-bg text-fila-urgente-brd',
}

type ConHechoProps<T> = {
  filas: T[]; vacio: string; ocupado: boolean; onAbrirImei: (imeiSn: string) => void
  onMarcar: (imeis: string[]) => void; onDeshacer: (imeiSn: string) => void
}

function Imei({ imeiSn, onAbrir }: { imeiSn: string; onAbrir: (imeiSn: string) => void }) {
  return (
    <button type="button" aria-label={`Abrir ${imeiSn}`} onClick={() => onAbrir(imeiSn)}
      className="cursor-pointer font-mono text-[11.5px] text-azul-noche hover:underline max-md:min-h-11 max-md:text-[15px] max-md:font-bold">{imeiSn}</button>
  )
}

const AMBAR = 'mt-0.5 block max-w-[260px] text-[11px] whitespace-normal text-ambar-grafico'

/** La línea ámbar de un vendido o de baja que ha vuelto (0.9.22 pieza 4 §7) y, si un trabajo nuevo superó su ignorado, «Salió otra
 *  vez…» (0.9.27 §5.3); nada en un móvil en la empresa. */
function Vuelta({ f }: { f: { vendidoEn: string | null; bajaEn: string | null; vueltoDesde: string | null; ignoradoAntesPor: string | null; ignoradoAntesEn: string | null } }) {
  const texto = textoVuelta(f)
  const otra = textoIgnoradoAntes(f)
  return (
    <>
      {texto && <span className={AMBAR}>{texto}</span>}
      {otra && <span className={cn(AMBAR, 'font-bold')}>{otra}</span>}
    </>
  )
}

/** Una lista con «Hecho»: «✓ Marcar todo (n)» (lo pendiente) y las filas marcadas en gris. En el escritorio, la tabla de siempre; en el
 *  móvil, «Marcar todo» a todo el ancho y una tarjeta por fila, con los mismos botones. */
function TablaConHecho<T extends ConHecho & { imeiSn: string }>({ nombre, columnas, filas, vacio, ocupado, onMarcar, onDeshacer, onDescartar, onIgnorar }:
  Omit<ConHechoProps<T>, 'onAbrirImei'> & { nombre: string; columnas: Columna<T>[]; onDescartar?: (imeiSn: string) => void; onIgnorar?: (imeiSn: string) => void }) {
  const movil = useEsMovil()
  const n = pendientes(filas).length
  const hecho = (f: T) => (
    <CeldaHecho fila={f} imeiSn={f.imeiSn} ocupado={ocupado} onMarcar={() => onMarcar([f.imeiSn])} onDeshacer={() => onDeshacer(f.imeiSn)}
      onDescartar={onDescartar ? () => onDescartar(f.imeiSn) : undefined} onIgnorar={onIgnorar && 'vueltoDesde' in f && f.vueltoDesde ? () => onIgnorar(f.imeiSn) : undefined} />
  )
  const marcarTodo = (
    <button type="button" disabled={n === 0 || ocupado} title="Marca como hechas todas las filas pendientes"
      onClick={() => onMarcar(pendientes(filas).map((f) => f.imeiSn))} className={movil ? cn(PEQUENO, 'w-full') : PEQUENO}>{`✓ Marcar todo (${n})`}</button>
  )
  if (movil) {
    return (
      <div className="flex flex-col gap-2.5">
        {marcarTodo}
        <ListaFilas nombre={nombre} vacio={vacio}>
          {filas.map((f) => <TarjetaFila key={f.imeiSn} fila={f} columnas={columnas} etiqueta={`${nombre}: ${f.imeiSn}`} gris={marcada(f)} acciones={hecho(f)} />)}
        </ListaFilas>
      </div>
    )
  }
  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-fila-sep">
      <table aria-label={nombre} className="w-full border-collapse text-[12.5px] text-azul-medio">
        <thead className="sticky top-0 bg-crema">
          <tr>
            {columnas.map((c) => <th key={c.nombre} scope="col" className="px-2 py-1.5 text-left font-bold whitespace-nowrap">{c.nombre}</th>)}
            <th scope="col" className="px-2 py-1.5 text-left">{marcarTodo}</th>
          </tr>
        </thead>
        <tbody>
          {filas.length === 0 && (
            <tr><td colSpan={columnas.length + 1} className="px-2 py-3 text-[12px] text-azul-gris">{vacio}</td></tr>
          )}
          {filas.map((f) => (
            <tr key={f.imeiSn} className={cn('border-t border-fila-sep', marcada(f) && 'bg-badge-neutro-bg text-texto-suave')}>
              {columnas.map((c) => <td key={c.nombre} className={cn(CELDA, c.clase)}>{c.celda(f)}</td>)}
              <td className={cn(CELDA, 'whitespace-nowrap')}>{hecho(f)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** El producto con el color nuevo resaltado (lo que cambia). */
function Resaltado({ texto, parte }: { texto: string; parte: string | null }) {
  const i = parte ? texto.lastIndexOf(parte) : -1
  if (!parte || i < 0) return <>{texto}</>
  return <>{texto.slice(0, i)}<span className={CAMBIA_COLOR}>{parte}</span>{texto.slice(i + parte.length)}</>
}

/** La caja de NSYS de la fila (0.9.26, spec «cajas del cambio de color» §3.1): tal cual; «sin caja» en gris; «—» con un servidor
 *  anterior. */
function Caja({ caja }: { caja: string | null | undefined }) {
  const texto = textoCaja(caja)
  return texto === SIN_CAJA ? <span className="text-azul-gris">{texto}</span> : <>{texto}</>
}

const columnasColor = (onAbrirImei: (imeiSn: string) => void): Columna<FilaColorNsys>[] => [
  { nombre: 'IMEI', celda: (f) => <><Imei imeiSn={f.imeiSn} onAbrir={onAbrirImei} /><Vuelta f={f} /></> },
  { nombre: 'Modelo', clase: 'whitespace-nowrap', celda: (f) => modeloDeFila(f) },
  {
    nombre: 'Color', clase: 'whitespace-nowrap',
    celda: (f) => (
      <>
        <span className={CAMBIA_COLOR}>{`${f.colorDe ?? '—'} → ${f.colorA ?? '—'}`}</span>
        {f.tambienGrado && <span className={GRIS}>también en «Cambio de grado» (después)</span>}
      </>
    ),
  },
  { nombre: 'En NSYS hoy', celda: (f) => f.productoNsys ?? '—' },
  { nombre: 'Caja', clase: 'whitespace-nowrap', celda: (f) => <Caja caja={f.caja} /> },
  {
    nombre: 'Poner en NSYS',
    celda: (f) => (
      <>
        {f.ponerProducto
          ? <b className="text-azul-noche"><Resaltado texto={f.ponerProducto} parte={f.colorA} />{f.compruebalo && <span className="font-semibold text-fila-solicitud-brd">{` (${COMPRUEBALO})`}</span>}</b>
          : <><span className="font-semibold text-fila-solicitud-brd">{SIN_PRODUCTO_NSYS}</span><br /><span className={FUERA}>no va en la plantilla</span></>}
        <span className={GRIS}>{`grado ${f.gradoNsys || '—'} `}<span className="text-texto-suave">(el de NSYS hoy)</span></span>
      </>
    ),
  },
  { nombre: 'Por qué', clase: 'min-w-[220px]', celda: (f) => f.porQue.map((p, i) => <span key={i} className="block">{textoPorQue(p)}</span>) },
  { nombre: 'Desde', clase: 'whitespace-nowrap', celda: (f) => textoDesde(f.desde) },
]

const columnasGrado = (onAbrirImei: (imeiSn: string) => void): Columna<FilaGradoNsys>[] => [
  { nombre: 'IMEI', celda: (f) => <><Imei imeiSn={f.imeiSn} onAbrir={onAbrirImei} /><Vuelta f={f} /></> },
  { nombre: 'Modelo', clase: 'whitespace-nowrap', celda: (f) => modeloDeFila(f) },
  {
    nombre: 'Grado', clase: 'whitespace-nowrap',
    celda: (f) => (
      <>
        <span className={CAMBIA_GRADO}>{`${f.gradoDe ?? '—'} → ${f.gradoA ?? '—'}`}</span>
        {f.conColor && <span className={GRIS}>primero su cambio de color</span>}
      </>
    ),
  },
  { nombre: 'Producto en NSYS hoy', celda: (f) => f.productoNsys ?? '—' },
  { nombre: 'Por qué', clase: 'min-w-[220px]', celda: (f) => f.porQue.map((p, i) => <span key={i} className="block">{textoPorQue(p)}</span>) },
  { nombre: 'Desde', clase: 'whitespace-nowrap', celda: (f) => textoDesde(f.desde) },
]

const columnasAltas = (onAbrirImei: (imeiSn: string) => void): Columna<FilaAltaNsys>[] => [
  {
    nombre: 'IMEI',
    celda: (f) => <><Imei imeiSn={f.imeiSn} onAbrir={onAbrirImei} />{textoDescartadoAntes(f) && <span className={AMBAR}>{textoDescartadoAntes(f)}</span>}</>,
  },
  { nombre: 'Modelo', clase: 'whitespace-nowrap', celda: (f) => <>{modeloDelTaller(f)}<span className={GRIS}>el del taller</span></> },
  { nombre: 'Último trabajo', clase: 'whitespace-nowrap', celda: (f) => textoUltimoTrabajo(f) },
  { nombre: 'Técnico', clase: 'whitespace-nowrap', celda: (f) => f.tecnico ?? '—' },
  { nombre: 'Cliente', clase: 'whitespace-nowrap', celda: (f) => f.cliente ?? '—' },
  { nombre: 'Trabajos', clase: 'text-right whitespace-nowrap', celda: (f) => f.trabajos },
  { nombre: 'Desde', clase: 'whitespace-nowrap', celda: (f) => diaNsys(f.desde) },
]

/** «Cambio de color» (§3.2). */
export function ListaColor({ onAbrirImei, ignorados, onIgnorar, onDeshacerIgnorado, ...props }: ConHechoProps<FilaColorNsys> & ConIgnorados) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <TablaConHecho {...props} nombre="Cambio de color" onIgnorar={onIgnorar}
        columnas={columnasColor(onAbrirImei)} />
        {ignorados.length > 0 && <Ignorados filas={ignorados} ocupado={props.ocupado} onDeshacer={onDeshacerIgnorado} />}
    </div>
  )
}

/** «Cambio de grado» (§3.3). */
export function ListaGrado({ onAbrirImei, ignorados, onIgnorar, onDeshacerIgnorado, ...props }: ConHechoProps<FilaGradoNsys> & ConIgnorados) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <TablaConHecho {...props} nombre="Cambio de grado" onIgnorar={onIgnorar}
        columnas={columnasGrado(onAbrirImei)} />
        {ignorados.length > 0 && <Ignorados filas={ignorados} ocupado={props.ocupado} onDeshacer={onDeshacerIgnorado} />}
    </div>
  )
}

const IMEI_GRIS = 'font-mono text-[11.5px] whitespace-nowrap'
/** El botón «deshacer» de Descartados e Ignorados: en el móvil, de 44 px. */
const DESHACER = 'cursor-pointer text-[11px] text-azul-noche hover:underline disabled:opacity-40'
const DESHACER_MOVIL = 'h-11 cursor-pointer rounded-lg border border-borde-input bg-superficie px-4 text-[14px] font-semibold text-azul-medio disabled:cursor-not-allowed disabled:opacity-40'
const PLEGABLE = 'cursor-pointer text-[12px] text-azul-gris hover:underline'

const COLUMNAS_DESCARTADOS: Columna<FilaDescartadaNsys>[] = [
  { nombre: 'IMEI', clase: IMEI_GRIS, celda: (f) => f.imeiSn },
  { nombre: 'Modelo', clase: 'whitespace-nowrap', celda: (f) => modeloDelTaller(f) },
  { nombre: 'Último trabajo', clase: 'whitespace-nowrap', celda: (f) => textoUltimoTrabajo(f) },
  { nombre: 'Descartado', clase: 'whitespace-nowrap', celda: (f) => textoDescartado(f) },
  { nombre: 'Motivo', clase: 'italic', celda: (f) => `«${f.motivo}»` },
]

const COLUMNAS_IGNORADOS: Columna<FilaIgnoradaNsys>[] = [
  { nombre: 'IMEI', clase: IMEI_GRIS, celda: (f) => f.imeiSn },
  { nombre: 'Modelo', clase: 'whitespace-nowrap', celda: (f) => modeloDeFila(f) },
  { nombre: 'En NSYS', clase: 'whitespace-nowrap', celda: (f) => textoEnNsys(f) },
  { nombre: 'Ignorado', clase: 'whitespace-nowrap', celda: (f) => textoIgnorado(f) },
]

const columnasSinGrado = (onAbrirImei: (imeiSn: string) => void): Columna<FilaSinGradoNsys>[] => [
  { nombre: 'IMEI', celda: (f) => <><Imei imeiSn={f.imeiSn} onAbrir={onAbrirImei} /><Vuelta f={f} /></> },
  { nombre: 'Modelo', clase: 'whitespace-nowrap', celda: (f) => modeloDeFila(f) },
  {
    nombre: 'Qué pasa', clase: 'min-w-[300px]',
    celda: (f) => {
      const bateria = textoBateriaDeFila(f)
      return (
        <>
          <span className={cn('mb-0.5 inline-block rounded px-1.5 text-[10.5px] font-bold', ETIQUETA.SIN_GRADO)}>{ETIQUETA_SIN_GRADO}</span>
          <span className="block">{textoGradoNsys(f)}</span>
          {bateria && <span className={GRIS}>{bateria}</span>}
        </>
      )
    },
  },
  { nombre: 'Qué hacer', clase: 'min-w-[220px] text-[12px]', celda: () => QUE_HACER_SIN_GRADO },
  { nombre: 'Reparación', clase: 'whitespace-nowrap', celda: (f) => textoUltimoTrabajoSinGrado(f) },
]

const columnasAviso = (onAbrirImei: (imeiSn: string) => void): Columna<FilaRevisarNsys>[] => [
  { nombre: 'IMEI', celda: (f) => <><Imei imeiSn={f.imeiSn} onAbrir={onAbrirImei} /><Vuelta f={f} /></> },
  { nombre: 'Modelo', clase: 'whitespace-nowrap', celda: (f) => modeloDeFila(f) },
  {
    nombre: 'Qué pasa', clase: 'min-w-[300px]',
    celda: (f) => (
      <>
        <span className={cn('mb-0.5 inline-block rounded px-1.5 text-[10.5px] font-bold', ETIQUETA[f.tipo])}>{ETIQUETA_AVISO[f.tipo] ?? f.tipo}</span>
        <span className="block">{textoAvisoTaller({ tipo: f.tipo, causa: f.causa, dato: f.dato, de: f.de, idRep: f.idRep, usuario: f.usuario, motivo: f.motivo })}</span>
      </>
    ),
  },
  { nombre: 'Qué hacer', clase: 'min-w-[220px] text-[12px]', celda: (f) => queHacerAviso(f.tipo, f.dato) },
  { nombre: 'Reparación', clase: 'whitespace-nowrap', celda: (f) => <>{f.idRep}<span className={GRIS}>{`${f.usuario ?? '—'} · ${textoDesde(f.fecha)}`}</span></> },
]

const columnasCajas = (onAbrirImei: (imeiSn: string) => void): Columna<FilaCajaNsys>[] => [
  { nombre: 'IMEI', clase: 'whitespace-nowrap', celda: (f) => <Imei imeiSn={f.imeiSn} onAbrir={onAbrirImei} /> },
  { nombre: 'Modelo', clase: 'whitespace-nowrap', celda: (f) => modeloDeFila(f) },
  { nombre: 'Color', clase: 'whitespace-nowrap', celda: (f) => f.color ?? '—' },
  {
    nombre: 'Grado', clase: 'whitespace-nowrap',
    celda: (f) => {
      const nota = notaGradoNsys(f)
      return <><PildoraGrado grado={f.grado} />{nota && <span className={GRIS}>{nota}</span>}</>
    },
  },
  {
    nombre: 'Caja de hoy en NSYS', clase: 'whitespace-nowrap',
    celda: (f) => <>{f.caja ? f.caja : <span className="font-semibold text-ambar-grafico">{SIN_CAJA}</span>}<span className={GRIS}>{f.ubicacion ?? '—'}</span></>,
  },
]

/** «Ver descartados (n)» de «No está en NSYS» (pieza 3 §5.3): plegado al entrar; desplegado, en gris, con «deshacer». Solo se
 *  pinta con descartados (sin ellos se desmonta y vuelve plegado). En el móvil, las filas en tarjetas. */
function Descartados({ filas, ocupado, onRecuperar }: { filas: FilaDescartadaNsys[]; ocupado: boolean; onRecuperar: (imeiSn: string) => void }) {
  const movil = useEsMovil()
  const [abierto, setAbierto] = useState(false)
  const deshacer = (f: FilaDescartadaNsys) => (
    <button type="button" disabled={ocupado} aria-label={`Deshacer descarte de ${f.imeiSn}`} onClick={() => onRecuperar(f.imeiSn)}
      className={movil ? DESHACER_MOVIL : DESHACER}>deshacer</button>
  )
  return (
    <div className="shrink-0">
      <button type="button" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}
        className={movil ? cn(PLEGABLE, 'min-h-11 text-[14px]') : PLEGABLE}>{textoVerDescartados(filas.length, abierto)}</button>
      {abierto && (movil ? (
        <div className="mt-1.5 flex flex-col gap-2">
          {filas.map((f) => <TarjetaFila key={f.imeiSn} fila={f} columnas={COLUMNAS_DESCARTADOS} etiqueta={`Descartado: ${f.imeiSn}`} gris acciones={deshacer(f)} />)}
        </div>
      ) : (
        <div className="mt-1.5 max-h-[220px] overflow-auto rounded-lg border border-fila-sep">
          <table aria-label="Descartados" className="w-full border-collapse bg-badge-neutro-bg text-[12.5px] text-texto-suave">
            <thead>
              <tr>{[...COLUMNAS_DESCARTADOS.map((c) => c.nombre), ''].map((c, i) => <th key={i} scope="col" className="px-2 py-1.5 text-left font-bold whitespace-nowrap">{c}</th>)}</tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.imeiSn} className="border-t border-fila-sep">
                  {COLUMNAS_DESCARTADOS.map((c) => <td key={c.nombre} className={cn(CELDA, c.clase)}>{c.celda(f)}</td>)}
                  <td className={cn(CELDA, 'whitespace-nowrap')}>{deshacer(f)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  )
}

/** «Ver ignorados (n)» al pie de Color, Grado y Revisar (0.9.27 §5.2): plegado al entrar; desplegado, en gris, con «deshacer». Solo
 *  se pinta con ignorados (sin ellos se desmonta y vuelve plegado). En el móvil, las filas en tarjetas. */
function Ignorados({ filas, ocupado, onDeshacer }: { filas: FilaIgnoradaNsys[]; ocupado: boolean; onDeshacer: (imeiSn: string) => void }) {
  const movil = useEsMovil()
  const [abierto, setAbierto] = useState(false)
  const deshacer = (f: FilaIgnoradaNsys) => (
    <button type="button" disabled={ocupado} aria-label={`Deshacer ignorar ${f.imeiSn}`} onClick={() => onDeshacer(f.imeiSn)}
      className={movil ? DESHACER_MOVIL : DESHACER}>deshacer</button>
  )
  return (
    <div className="shrink-0">
      <button type="button" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}
        className={movil ? cn(PLEGABLE, 'min-h-11 text-[14px]') : PLEGABLE}>{textoVerIgnorados(filas.length, abierto)}</button>
      {abierto && (movil ? (
        <div className="mt-1.5 flex flex-col gap-2">
          {filas.map((f) => <TarjetaFila key={f.imeiSn} fila={f} columnas={COLUMNAS_IGNORADOS} etiqueta={`Ignorado: ${f.imeiSn}`} gris acciones={deshacer(f)} />)}
        </div>
      ) : (
        <div className="mt-1.5 max-h-[220px] overflow-auto rounded-lg border border-fila-sep">
          <table aria-label="Ignorados" className="w-full border-collapse bg-badge-neutro-bg text-[12.5px] text-texto-suave">
            <thead>
              <tr>{[...COLUMNAS_IGNORADOS.map((c) => c.nombre), ''].map((c, i) => <th key={i} scope="col" className="px-2 py-1.5 text-left font-bold whitespace-nowrap">{c}</th>)}</tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.imeiSn} className="border-t border-fila-sep">
                  {COLUMNAS_IGNORADOS.map((c) => <td key={c.nombre} className={cn(CELDA, c.clase)}>{c.celda(f)}</td>)}
                  <td className={cn(CELDA, 'whitespace-nowrap')}>{deshacer(f)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  )
}

/** Lo de «ignorar» que reciben Color, Grado y Revisar (0.9.27). */
type ConIgnorados = { ignorados: FilaIgnoradaNsys[]; onIgnorar: (imeiSn: string) => void; onDeshacerIgnorado: (imeiSn: string) => void }

type AltasProps = ConHechoProps<FilaAltaNsys> & {
  descartadas: FilaDescartadaNsys[]; onDescartar: (imeiSn: string) => void; onRecuperar: (imeiSn: string) => void
}

/** «No está en NSYS» (§3.4), con «descartar» en cada fila sin marca y «Ver descartados» al pie (pieza 3). */
export function ListaAltas({ onAbrirImei, descartadas, onDescartar, onRecuperar, ...props }: AltasProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <TablaConHecho {...props} nombre="No está en NSYS" onDescartar={onDescartar}
        columnas={columnasAltas(onAbrirImei)} />
      {descartadas.length > 0 && <Descartados filas={descartadas} ocupado={props.ocupado} onRecuperar={onRecuperar} />}
    </div>
  )
}

type RevisarProps = {
  filas: FilaRevisarNsys[]; sinGrado: FilaSinGradoNsys[]; vacio: string; ocupado: boolean
  onAbrirImei: (imeiSn: string) => void; onRevisado: (idAviso: number) => void
} & ConIgnorados

/** «Revisar a mano» (§3.5): primero las filas «Sin grado en NSYS» (pieza 4: sin «Revisado»; se van solas al tener grado) y
 *  después los avisos, con «✓ Revisado» si ya estaba bien. «Corregir…» abre el móvil. En el móvil, una tarjeta por fila. */
export function ListaRevisar({ filas, sinGrado, vacio, ocupado, onAbrirImei, onRevisado, ignorados, onIgnorar, onDeshacerIgnorado }: RevisarProps) {
  const movil = useEsMovil()
  const deSinGrado = columnasSinGrado(onAbrirImei)
  const deAviso = columnasAviso(onAbrirImei)
  const accionesSinGrado = (f: FilaSinGradoNsys) => (
    <>
      <button type="button" aria-label={`Corregir ${f.imeiSn}`} onClick={() => onAbrirImei(f.imeiSn)} className={PEQUENO}>Corregir…</button>
      {f.vueltoDesde && <EnlaceIgnorar imeiSn={f.imeiSn} ocupado={ocupado} onIgnorar={() => onIgnorar(f.imeiSn)} className="ml-2" />}
    </>
  )
  const accionesAviso = (f: FilaRevisarNsys) => (
    <span className="flex gap-1.5 max-md:flex-wrap">
      <button type="button" disabled={ocupado} aria-label={`Revisado ${f.idRep} de ${f.imeiSn}`} onClick={() => onRevisado(f.idAviso)} className={PEQUENO}>✓ Revisado</button>
      <button type="button" aria-label={`Corregir ${f.imeiSn}`} onClick={() => onAbrirImei(f.imeiSn)} className={PEQUENO}>Corregir…</button>
      {f.vueltoDesde && <EnlaceIgnorar imeiSn={f.imeiSn} ocupado={ocupado} onIgnorar={() => onIgnorar(f.imeiSn)} />}
    </span>
  )
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      {movil ? (
        <ListaFilas nombre="Revisar a mano" vacio={vacio}>
          {sinGrado.map((f) => <TarjetaFila key={`sin-grado-${f.imeiSn}`} fila={f} columnas={deSinGrado} etiqueta={`Revisar a mano: ${f.imeiSn}`} acciones={accionesSinGrado(f)} />)}
          {filas.map((f) => <TarjetaFila key={f.idAviso} fila={f} columnas={deAviso} etiqueta={`Revisar a mano: ${f.imeiSn}`} acciones={accionesAviso(f)} />)}
        </ListaFilas>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-fila-sep">
          <table aria-label="Revisar a mano" className="w-full border-collapse text-[12.5px] text-azul-medio">
            <thead className="sticky top-0 bg-crema">
              <tr>{[...deAviso.map((c) => c.nombre), ''].map((c, i) => <th key={i} scope="col" className="px-2 py-1.5 text-left font-bold whitespace-nowrap">{c}</th>)}</tr>
            </thead>
            <tbody>
              {filas.length === 0 && sinGrado.length === 0 && (
                <tr><td colSpan={deAviso.length + 1} className="px-2 py-3 text-[12px] text-azul-gris">{vacio}</td></tr>
              )}
              {sinGrado.map((f) => (
                <tr key={`sin-grado-${f.imeiSn}`} className="border-t border-fila-sep">
                  {deSinGrado.map((c) => <td key={c.nombre} className={cn(CELDA, c.clase)}>{c.celda(f)}</td>)}
                  <td className={cn(CELDA, 'whitespace-nowrap')}>{accionesSinGrado(f)}</td>
                </tr>
              ))}
              {filas.map((f) => (
                <tr key={f.idAviso} className="border-t border-fila-sep">
                  {deAviso.map((c) => <td key={c.nombre} className={cn(CELDA, c.clase)}>{c.celda(f)}</td>)}
                  <td className={cn(CELDA, 'whitespace-nowrap')}>{accionesAviso(f)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {ignorados.length > 0 && <Ignorados filas={ignorados} ocupado={ocupado} onDeshacer={onDeshacerIgnorado} />}
    </div>
  )
}

type CajasProps = { filas: FilaCajaNsys[]; vacio: string; onAbrirImei: (imeiSn: string) => void; onCopiar: (grupo: GrupoCaja) => void }

/** «Fuera de su caja» (spec «Fuera de su caja» §5): los F, FD y RMA que no están en la caja de su grado, en grupos por la caja que
 *  toca, cada uno con «Copiar IMEIs». Sin «Hecho»: la fila se va sola cuando la importación ve la caja nueva. En el móvil, cada
 *  grupo con su botón a todo el ancho y sus móviles en tarjetas. */
export function ListaCajas({ filas, vacio, onAbrirImei, onCopiar }: CajasProps) {
  const movil = useEsMovil()
  const columnas = columnasCajas(onAbrirImei)
  const grupos = gruposCajas(filas)
  const copiar = (g: GrupoCaja, clase: string) => (
    <button type="button" aria-label={`Copiar IMEIs para ${g.cajaQueToca}`} onClick={() => onCopiar(g)} className={cn(PEQUENO, clase)}>{`Copiar IMEIs (${g.filas.length})`}</button>
  )
  if (movil) {
    return (
      <section aria-label="Fuera de su caja" className="flex flex-col gap-3">
        {filas.length === 0 && <p className="py-4 text-[13px] text-azul-gris">{vacio}</p>}
        {grupos.map((g) => (
          <div key={g.cajaQueToca} className="flex flex-col gap-2">
            <div className="rounded-[10px] bg-seleccion-suave px-3 py-2.5 text-azul-medio">
              <p className="text-[14px] font-bold">{`Llevar a «${g.cajaQueToca}»`}</p>
              <p className="text-[12.5px] text-azul-gris">{textoGrupoCaja(g)}</p>
              {copiar(g, 'mt-2 w-full')}
            </div>
            {g.filas.map((f, i) => <TarjetaFila key={`${f.imeiSn}|${i}`} fila={f} columnas={columnas} etiqueta={`Fuera de su caja: ${f.imeiSn}`} />)}
          </div>
        ))}
      </section>
    )
  }
  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-fila-sep">
      <table aria-label="Fuera de su caja" className="w-full border-collapse text-[12.5px] text-azul-medio">
        <thead className="sticky top-0 bg-crema">
          <tr>{columnas.map((c) => <th key={c.nombre} scope="col" className="px-2 py-1.5 text-left font-bold whitespace-nowrap">{c.nombre}</th>)}</tr>
        </thead>
        <tbody>
          {filas.length === 0 && (
            <tr><td colSpan={columnas.length} className="px-2 py-3 text-[12px] text-azul-gris">{vacio}</td></tr>
          )}
          {grupos.map((g) => (
            <Fragment key={g.cajaQueToca}>
              <tr className="border-t border-fila-sep bg-seleccion-suave">
                <td colSpan={columnas.length} className="px-2 py-1.5">
                  <span className="flex items-center gap-2.5">
                    <span className="text-[13px] font-bold">{`Llevar a «${g.cajaQueToca}»`}</span>
                    <span className="text-[12px] text-azul-gris">{textoGrupoCaja(g)}</span>
                    {copiar(g, 'ml-auto')}
                  </span>
                </td>
              </tr>
              {g.filas.map((f, i) => (
                <tr key={`${f.imeiSn}|${i}`} className="border-t border-fila-sep">
                  {columnas.map((c) => <td key={c.nombre} className={cn(CELDA, c.clase)}>{c.celda(f)}</td>)}
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  )
}
