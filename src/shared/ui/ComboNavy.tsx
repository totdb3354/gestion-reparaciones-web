import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { Popover, PopoverContent, PopoverTrigger } from './popover'

/** `color`: tono del círculo de muestra (null = color desconocido, círculo gris discontinuo; sin el campo, no hay
 *  círculo). `grupo`: título del bloque, que se pinta antes de su primera opción. `resaltada`: anillo verde (p. ej. los
 *  chasis del color de la tapa). `titulo`: `title` de la opción. `etiquetaBoton`: lo que enseña el botón cerrado cuando
 *  esta opción es la elegida (por defecto `etiqueta`). `apagada` (1.7.0): se ve en gris y no se puede elegir (el motivo va
 *  en `pie`). Todos opcionales: sin ellos el combo se pinta como siempre. */
export type OpcionCombo = {
  valor: string
  etiqueta: string
  clase?: string
  color?: string | null
  grupo?: string
  resaltada?: boolean
  titulo?: string
  etiquetaBoton?: string
  /** 1.7.0: se ve en gris y no se puede elegir (el motivo va en `pie`). */
  apagada?: boolean
}

type Props = {
  valor: string | null
  opciones: OpcionCombo[]
  onChange: (valor: string) => void
  textoVacio: string
  /** Ancho en px, o `'full'` para llenar el ancho del contenedor (`w-full`; JavaFX: `setMaxWidth(Double.MAX_VALUE)`). */
  ancho: number | 'full'
  tamanoTexto?: 11 | 12
  /** Móvil: disparador de 44 px de alto y 14 px de letra (solo aspecto «navy»). */
  grande?: boolean
  /** Filas visibles de la lista antes de desplazar (8 en el combo de SKU). */
  visibles?: number
  disabled?: boolean
  /** Aviso de apertura/cierre para quien necesite congelar algo mientras el desplegable está abierto (p. ej. el
   *  refresco periódico de una tabla, que al recargar movería la fila bajo el cursor). Opcional: sin ella el combo
   *  se comporta igual que siempre. */
  onOpenChange?: (abierta: boolean) => void
  /** Aspecto del disparador: «navy» (el de siempre), «botón», que imita a BotonSecundario (borde y texto azul noche
   *  sobre crema), para un combo que hace de botón de acción, como «+ Otro proveedor» del pie de «Nuevo pedido», o «tipo»
   *  (1.7.0: la píldora del tipo de trabajo, con el fondo y el texto de la `clase` de la opción elegida, como BadgeTipo,
   *  y una flecha). */
  aspecto?: 'navy' | 'boton' | 'tipo'
  /** 1.7.0: nota en ámbar debajo de la lista (p. ej. por qué una opción está apagada). */
  pie?: string
  /** 1.20.0: al abrir, la lista ya viene desplazada hasta la opción elegida (listas largas, como las horas), con el foco en
   *  ella: Tab sigue desde ahí. Solo se mueve la lista, no la página. Por defecto se abre arriba, como siempre. */
  irAlElegido?: boolean
  'aria-label': string
}

const ALTO_OPCION_PX = 28
/** Móvil (`grande`): filas de 44 px, el mínimo táctil. */
const ALTO_OPCION_GRANDE_PX = 44
const ALTO_TITULO_PX = 22
const RELLENO_LISTA_PX = 8
const CLASE_TEXTO: Record<11 | 12, string> = { 11: 'text-[11px]', 12: 'text-[12px]' }

/** El guardia de `cambiarAbierto`, aparte para poder testearlo sin depender de que la UI permita alcanzar cada
 *  combinación (hoy no se puede "abrir" con `disabled` a `true`: el trigger es un `<button disabled>` que no
 *  dispara el click). `null` = no hay cambio real que emitir: ni al pedir lo mismo que ya está, ni al "abrir"
 *  estando `disabled` (que colapsa a "seguir cerrado" si ya estaba cerrado). */
export function siguienteAbiertoOMismo(abrir: boolean, disabled: boolean, actual: boolean): boolean | null {
  const siguiente = abrir && !disabled
  return siguiente === actual ? null : siguiente
}

/** Círculo de color con borde fino en todos (para que blanco, starlight o plata se vean sobre fondo blanco); el color
 *  desconocido, gris y discontinuo. `sobreOscuro`: el círculo va sobre navy (botón cerrado, opción activa), donde un
 *  borde oscuro no se ve y un negro desaparecería: borde claro. */
function MuestraColor({ color, sobreOscuro = false }: { color: string | null; sobreOscuro?: boolean }) {
  if (color === null) {
    return <span aria-hidden="true" data-testid="muestra-color" data-desconocido="true" className="inline-block size-3 shrink-0 rounded-full border border-dashed border-gris-borde bg-superficie" />
  }
  return <span aria-hidden="true" data-testid="muestra-color" className={cn('inline-block size-3 shrink-0 rounded-full border', sobreOscuro ? 'border-white/70' : 'border-black/25')} style={{ backgroundColor: color }} />
}

/** Combo navy de selección única (modelo y SKU del formulario): píldora navy con la etiqueta de la opción elegida y lista
 *  blanca con la opción activa en navy. `clase` colorea el texto de una opción (SKU por stock) en la lista y en el botón. El
 *  color no se mezcla con `cn`: se elige una clase u otra, para no depender de cómo resuelva tailwind-merge dos `text-*`. */
export function ComboNavy({ valor, opciones, onChange, textoVacio, ancho, tamanoTexto = 12, grande = false, visibles, disabled = false, onOpenChange, aspecto = 'navy', pie, irAlElegido = false, 'aria-label': etiquetaAccesible }: Props) {
  const [abierto, setAbierto] = useState(false)
  const boton = aspecto === 'boton'
  const tipo = aspecto === 'tipo'
  const actual = opciones.find((o) => o.valor === valor) ?? null
  const tamano = CLASE_TEXTO[tamanoTexto]
  // Las filas de título de bloque también ocupan alto en la lista: sin contarlas se verían menos opciones de las pedidas.
  const titulos = opciones.filter((o, i) => o.grupo !== undefined && o.grupo !== opciones[i - 1]?.grupo).length
  // Simetría del aviso: si la celda se desmonta con la lista abierta (la fila sale del sondeo, un cambio de ruta),
  // `cambiarAbierto` ya no vuelve a llamarse y quien escucha `onOpenChange` se queda con el `true` sin su `false`.
  // Para quien lo usa para congelar algo mientras el desplegable está abierto (D4), eso lo deja congelado para
  // siempre. `abiertoRef` es la fuente de verdad de "¿hay un `true` sin su `false` pendiente?": la muta el propio
  // manejador (permitido por react-hooks/refs, que solo prohíbe mutar una ref en el cuerpo del componente, no
  // dentro de un manejador de eventos), así que nunca va un render por detrás del estado real.
  //
  // NO cubre `disabled` que pasa a `true` con la lista abierta: `open` sigue en `true`, la lista sigue abierta y no
  // se emite ningún `false` (ver el comentario de `disabled` en Props). Ningún llamante de hoy junta un `disabled`
  // que pueda volverse `true` en caliente con un `onOpenChange` (CeldaTecnico no pasa `disabled`; FilaComponente y
  // CabeceraFormulario, que sí lo pasan, no pasan `onOpenChange`), así que queda documentado y no cerrado.
  const abiertoRef = useRef(abierto)
  const onOpenChangeRef = useRef(onOpenChange)
  // Sin deps: se sincroniza tras CADA render (nunca durante), para que el efecto de desmontaje de abajo, que solo
  // debe correr una vez, invoque siempre el `onOpenChange` vigente en ese momento.
  useEffect(() => {
    onOpenChangeRef.current = onOpenChange
  })
  // El aviso no puede colgar del onOpenChange del Popover: la lista va controlada y elegir una opción la cierra a
  // mano, sin pasar por Radix. Aquí pasan los dos caminos, así que es el único sitio donde `abierto` cambia. Solo
  // emite ante un cambio real (comparado con `abiertoRef`, no con el `abierto` del último render, que puede ir un
  // render por detrás): así ni "abrir" con `disabled` a `true` (siguiente es `false` sin que hubiera apertura) ni
  // cerrar-y-desmontar en el mismo commit (el efecto de desmontaje vería `abiertoRef` ya en `false`) duplican o
  // inventan un `false`.
  const cambiarAbierto = (abrir: boolean) => {
    const siguiente = siguienteAbiertoOMismo(abrir, disabled, abiertoRef.current)
    if (siguiente === null) return
    abiertoRef.current = siguiente
    setAbierto(siguiente)
    onOpenChange?.(siguiente)
  }
  useEffect(() => () => { if (abiertoRef.current) onOpenChangeRef.current?.(false) }, [])
  // Ref y no efecto: el portal monta la lista después de abrir. Estable, para que un repintado con la lista abierta no la mueva.
  const listaRef = useRef<HTMLUListElement | null>(null)
  const alMontarLista = useCallback((lista: HTMLUListElement | null) => {
    listaRef.current = lista
    const elegida = irAlElegido ? lista?.querySelector<HTMLElement>('[role="option"][aria-selected="true"]') : null
    if (lista && elegida) lista.scrollTop = elegida.offsetTop - lista.offsetTop - (lista.clientHeight - elegida.offsetHeight) / 2
  }, [irAlElegido])
  // Radix lleva el foco a la primera opción: con la lista en la elegida, el primer Tab saltaría arriba.
  const alEnfocar = (e: Event) => {
    const elegida = listaRef.current?.querySelector<HTMLButtonElement>('[role="option"][aria-selected="true"] button:enabled')
    if (!elegida) return
    e.preventDefault()
    elegida.focus({ preventScroll: true })
  }
  return (
    <Popover open={abierto} onOpenChange={cambiarAbierto}>
      <PopoverTrigger
        role="combobox"
        aria-haspopup="listbox"
        aria-label={etiquetaAccesible}
        title={actual?.titulo}
        disabled={disabled}
        style={ancho === 'full' ? undefined : { width: ancho }}
        className={cn(
          boton
            ? 'flex h-auto shrink-0 items-center justify-center gap-1 rounded-3xl border border-azul-noche bg-crema px-4 py-2 font-bold text-azul-noche hover:bg-badge-neutro-bg disabled:cursor-default disabled:opacity-50 disabled:hover:bg-crema'
            : tipo
              ? 'flex h-[22px] shrink-0 items-center justify-between gap-1 rounded-[10px] px-2.5 font-bold disabled:cursor-default'
              : 'flex h-[27px] shrink-0 items-center justify-between gap-1 rounded-3xl bg-azul-noche px-3 font-bold hover:bg-azul-noche-hover disabled:cursor-default disabled:opacity-60 disabled:hover:bg-azul-noche',
          ancho === 'full' && 'w-full',
          tamano,
          grande && !boton && !tipo && 'h-11 text-[14px]',
          // Con aspecto «botón» el texto va siempre en azul noche (arriba): la clase de la opción solo colorea la píldora navy.
          !boton && (actual?.clase || 'text-texto-nav-activo'),
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {actual?.color !== undefined && <MuestraColor color={actual.color} sobreOscuro={!boton} />}
          <span className="truncate">{actual ? (actual.etiquetaBoton ?? actual.etiqueta) : textoVacio}</span>
        </span>
        <ChevronDown aria-hidden="true" className={cn('size-3.5 shrink-0', boton ? 'text-azul-noche' : tipo ? 'text-current' : 'text-texto-nav-activo')} />
      </PopoverTrigger>
      <PopoverContent align="start" onOpenAutoFocus={irAlElegido ? alEnfocar : undefined} style={ancho === 'full' ? undefined : { minWidth: ancho }} className={cn(ancho === 'full' && 'min-w-(--radix-popover-trigger-width)', 'w-auto rounded-lg border border-fila-sep bg-superficie p-0 shadow-md')}>
        <ul
          ref={alMontarLista}
          role="listbox"
          aria-label={etiquetaAccesible}
          style={visibles !== undefined ? { maxHeight: visibles * (grande ? ALTO_OPCION_GRANDE_PX : ALTO_OPCION_PX) + titulos * ALTO_TITULO_PX + RELLENO_LISTA_PX } : undefined}
          className={cn('overflow-auto py-1', visibles === undefined && 'max-h-72')}
        >
          {opciones.map((o, i) => {
            const activa = o.valor === valor
            const tituloBloque = o.grupo !== undefined && o.grupo !== opciones[i - 1]?.grupo ? o.grupo : null
            return (
              <Fragment key={o.valor}>
                {tituloBloque !== null && (
                  <li role="presentation" className="px-3 pt-1.5 pb-0.5 text-[10px] leading-[14px] font-bold tracking-wide text-azul-gris uppercase">
                    {tituloBloque}
                  </li>
                )}
                <li role="option" aria-selected={activa} data-resaltada={o.resaltada ? 'true' : undefined}>
                  <button
                    type="button"
                    title={o.titulo}
                    disabled={o.apagada}
                    aria-disabled={o.apagada ? 'true' : undefined}
                    onClick={() => {
                      if (o.apagada) return
                      cambiarAbierto(false)
                      if (!activa) onChange(o.valor)
                    }}
                    className={cn(
                      'mx-1 flex h-7 w-[calc(100%-8px)] items-center gap-1.5 rounded-lg px-3 text-left font-bold',
                      tamano,
                      grande && 'h-11 text-[14px]',
                      activa
                        ? 'bg-azul-noche text-superficie'
                        : o.apagada
                          ? 'cursor-not-allowed text-texto-sub'
                          : cn('hover:bg-seleccion-suave', o.clase || 'text-azul-noche', o.resaltada && 'ring-2 ring-verde-ok ring-inset'),
                    )}
                  >
                    {o.color !== undefined && <MuestraColor color={o.color} sobreOscuro={activa} />}
                    <span className="truncate">{o.etiqueta}</span>
                  </button>
                </li>
              </Fragment>
            )
          })}
        </ul>
        {pie && (
          <p className="mx-1 mb-1 max-w-60 rounded-md bg-pill-aviso-bg px-2 py-1 text-[10.5px] leading-snug font-semibold text-pill-aviso-text">
            {pie}
          </p>
        )}
      </PopoverContent>
    </Popover>
  )
}
