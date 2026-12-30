import { useEffect, useEffectEvent, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { cn } from '@/shared/lib/utils'
import { sinMovimiento } from '@/shared/ui/Deslizante'
import { colorPunta, escalonDe, nivelDe } from '../tramos'
import { LlamaEscalon } from './Llama'
import { celebracion, contar, golpear, MODOS, useBucles, usePestanaOculta, useRecorrido } from './movimiento'
import './fuego.css'

/** Hacia dónde salta cada brizna de la chispa (px) y cuándo (s). */
const BRIZNAS = [[14, -11, 0], [17, 2, 0.2], [9, 13, 0.42], [-7, -16, 0.6], [3, -18, 0.78], [-9, 13, 0.33]]

function Chispa() {
  return (
    <span className="fuego-chispa" aria-hidden="true">
      {BRIZNAS.map(([x, y, d]) => (
        <i key={d} className="fuego-brizna" style={{ '--fuego-x': `${x}px`, '--fuego-y': `${y}px`, '--fuego-d': `-${d}s` } as CSSProperties} />
      ))}
      <svg className="fuego-estrella" viewBox="-15 -15 30 30">
        <path className="fuego-estrella-fuera" d="M0-14C1.6-4 4-1.6 13 0C4 1.6 1.6 4 0 14C-1.6 4-4 1.6-13 0C-4-1.6-1.6-4 0-14Z" />
        <path className="fuego-estrella-dentro" d="M0-8C1-2.4 2.4-1 7.5 0C2.4 1 1 2.4 0 8C-1 2.4-2.4 1-7.5 0C-2.4-1-1-2.4 0-8Z" />
      </svg>
    </span>
  )
}

function ponerBarra(raiz: HTMLElement, p: number, ms: number, curva: string) {
  raiz.style.setProperty('--fuego-dur', `${ms}ms`)
  raiz.style.setProperty('--fuego-curva', curva)
  raiz.style.setProperty('--fuego-p', `${p}`)
}

/** La barra del día: una mecha que tira hacia delante, echa chispas desde el 90 % y prende al 100 %. `pct` va ya redondeado, y lo lleno
 *  marca siempre ese porcentaje: lo que asoma por delante es solo luz. En la cabecera la llama va a la derecha; en el detalle,
 *  encima. `desdeCero`: al entrar se llena desde cero (lo normal en la cabecera) o aparece ya en su sitio. `celebrar` se mira al cambiar `pct`: quien lo usa puede quitarlo después sin cortar la celebración. */
export function BarraFuego({ pct, terminado, tamano, desdeCero = tamano === 'cabecera', celebrar = false, etiqueta, className }: {
  pct: number; terminado: boolean; tamano: 'cabecera' | 'detalle'; desdeCero?: boolean; celebrar?: boolean; etiqueta: string; className?: string
}) {
  const raiz = useRef<HTMLSpanElement>(null)
  const barra = useRef<HTMLSpanElement>(null) // la llama se ocupa de las suyas
  const anterior = useRef<number | null>(null) // el último `pct`; null al entrar
  const contado = useRef(0) // por dónde va la punta
  const [paso, ir] = useRecorrido(() => (desdeCero && !sinMovimiento() ? -2 : escalonDe(pct)))
  const oculta = usePestanaOculta()
  const celebraAhora = useEffectEvent(() => celebrar)
  const nivel = nivelDe(paso.escalon)

  useLayoutEffect(() => {
    const el = raiz.current
    if (!el) return
    const de = anterior.current
    const entra = de === null && desdeCero && !sinMovimiento()
    const sube = de !== null && pct > de
    const modo = entra ? MODOS.entrar : sube ? MODOS.guardar : MODOS.normal
    const lleno = Math.min(100, pct)
    if (entra) {
      ponerBarra(el, 0, 0, 'linear')
      void el.offsetWidth // fija el cero antes de moverla
    }
    // Con el destino en el 100 % no hay estirón: ahí ya no queda sitio para pasarse.
    ponerBarra(el, lleno, de === null && !entra ? 0 : modo.ms, sube && lleno === 100 ? MODOS.normal.curva : modo.curva)
    anterior.current = pct
    ir(escalonDe(pct), modo.espera, celebraAhora())
    if (sube) golpear(el)
    // La punta se calienta por el camino.
    const puntas = el.querySelectorAll<HTMLElement>('.fuego-viaja, .fuego-bulto')
    return contar(entra ? 0 : de === null ? pct : contado.current, pct, modo.ms, (n) => {
      contado.current = n
      const color = colorPunta(Math.min(100, n))
      puntas.forEach((p) => p.style.setProperty('--fuego-tip', color))
    })
  }, [pct, desdeCero, ir])
  useLayoutEffect(() => () => { anterior.current = null }, [])

  useBucles(barra, `${nivel} ${oculta}`)
  useEffect(() => {
    if (raiz.current && paso.fiesta) celebracion(raiz.current, paso.fiesta === 'grande')
  }, [paso])

  return (
    <span
      ref={raiz}
      className={cn('fuego fuego-marco', `fuego-${tamano}`, className)}
      data-nivel={nivel}
      data-escalon={paso.escalon}
      data-encendida={nivel >= 2 ? '' : undefined}
      data-terminado={terminado ? '' : undefined}
      data-oculta={oculta ? '' : undefined}
    >
      <span
        ref={barra}
        className="fuego-barra"
        role="progressbar"
        aria-label="Tu progreso de hoy"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(100, pct)}
        aria-valuetext={etiqueta}
      >
        <span className="fuego-bulto" />
        <span className="fuego-pista">
          <span className="fuego-lleno">
            <span className="fuego-color" />
            <span className="fuego-nivelc" />
            <span className="fuego-flujo">
              <span className="fuego-rizo" />
              <span className="fuego-ola" />
            </span>
          </span>
          <span className="fuego-viaja">
            <span className="fuego-anhelo" />
            <span className="fuego-cabeza" />
          </span>
          <span className="fuego-brillo" />
        </span>
        <span className="fuego-riel">
          <span className="fuego-viaja">
            <span className="fuego-latido" />
            <span className="fuego-fogonazo" />
            <Chispa />
          </span>
        </span>
      </span>
      <span className="fuego-hueco">
        <LlamaEscalon escalon={paso.escalon} />
      </span>
    </span>
  )
}
