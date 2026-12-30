import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { sinMovimiento } from '@/shared/ui/Deslizante'
import { nivelDe } from '../tramos'

/** Cómo llega la barra a su sitio: duración, curva y espera antes de encender (primero el tirón, luego prende). Al subir se pasa un
 *  poco y vuelve. */
export const MODOS = {
  entrar: { ms: 1300, curva: 'cubic-bezier(.3,.55,.25,1)', espera: 1050 },
  guardar: { ms: 900, curva: 'cubic-bezier(.3,1.75,.45,1)', espera: 260 },
  normal: { ms: 650, curva: 'cubic-bezier(.3,.9,.3,1)', espera: 120 },
} as const

/** Cuenta de `de` a `a` en `ms`, frenando al final, y llama a `poner` con cada entero nuevo. Devuelve cómo pararla. Sin movimiento, directo. */
export function contar(de: number, a: number, ms: number, poner: (n: number) => void): () => void {
  if (de === a || sinMovimiento()) {
    poner(a)
    return () => {}
  }
  const inicio = performance.now()
  let marco = 0
  let puesto: number | null = null
  const paso = (t: number) => {
    const k = Math.min(1, Math.max(0, (t - inicio) / ms))
    const n = Math.round(de + (a - de) * (1 - (1 - k) ** 2.2))
    if (n !== puesto) {
      puesto = n
      poner(n)
    }
    if (k < 1) marco = requestAnimationFrame(paso)
  }
  paso(inicio)
  return () => cancelAnimationFrame(marco)
}

export type Fiesta = 'grande' | 'chica' | null

/** Va del escalón `desde` a `meta`. Al subir varios los recorre uno a uno, para que la llama crezca y pase por sus colores: medio
 *  segundo como mucho. Al bajar, o sin movimiento, directo. Devuelve cómo pararlo. */
export function recorrer(desde: number, meta: number, espera: number, alPaso: (escalon: number, fiesta: Fiesta) => void): () => void {
  const saltos = meta - desde
  const final: Fiesta = desde < 0 ? 'grande' : 'chica'
  const ritmo = Math.min(150, 500 / saltos)
  let reloj = 0
  let visto = desde
  const avanzar = () => {
    const escalon = Math.max(0, visto + 1)
    const color = nivelDe(escalon) !== nivelDe(visto)
    visto = escalon
    alPaso(escalon, escalon === meta ? final : color ? 'chica' : null)
    if (escalon < meta) reloj = window.setTimeout(avanzar, ritmo)
  }
  const salir = () => {
    if (meta < 0 || saltos <= 1 || sinMovimiento()) alPaso(meta, meta >= 0 && saltos > 0 ? final : null)
    else avanzar()
  }
  if (saltos > 0 && espera > 0 && !sinMovimiento()) reloj = window.setTimeout(salir, espera)
  else salir()
  return () => window.clearTimeout(reloj)
}

/** El escalón que se ve y cómo llevarlo a otro. `fiesta` va en el paso que hay que celebrar, solo si se pidió al llamar a `ir`. */
export function useRecorrido(inicial: () => number) {
  const [paso, setPaso] = useState<{ escalon: number; fiesta: Fiesta }>(() => ({ escalon: inicial(), fiesta: null }))
  const visto = useRef(paso.escalon)
  const parar = useRef<(() => void) | null>(null)
  // Celebración pedida y aún sin dar: si llega otro dato durante la espera, no se pierde.
  const pendiente = useRef(false)
  const ir = useCallback((meta: number, espera: number, celebra: boolean) => {
    parar.current?.()
    if (meta === visto.current) {
      pendiente.current = false
      return
    }
    pendiente.current = meta >= 0 && (celebra || pendiente.current)
    parar.current = recorrer(visto.current, meta, espera, (escalon, fiesta) => {
      visto.current = escalon
      setPaso({ escalon, fiesta: pendiente.current ? fiesta : null })
      if (escalon === meta) pendiente.current = false
    })
  }, [])
  useEffect(() => () => parar.current?.(), [])
  return [paso, ir] as const
}

const alCambiarPestana = (f: () => void) => {
  document.addEventListener('visibilitychange', f)
  return () => document.removeEventListener('visibilitychange', f)
}

/** ¿Está oculta la pestaña? Con ella oculta no se mueve nada. */
export const usePestanaOculta = () => useSyncExternalStore(alCambiarPestana, () => document.hidden)

/** Copia con la API cada animación CSS sin fin de `raiz` (mismos fotogramas y tiempos: el movimiento se escribe solo en `fuego.css`) y
 *  apaga la original. Con las de CSS, Chromium despierta el hilo principal en cada vuelta, porque React escucha `animationiteration`;
 *  con las de la API, no. Todas salen en hora: la ola y el latido van a la par. Devuelve cómo deshacerlo. */
export function relanzar(raiz: HTMLElement): () => void {
  if (typeof raiz.animate !== 'function' || typeof raiz.getAnimations !== 'function') return () => {} // jsdom
  // primero se leen todas y después se apagan: cada escritura obligaría a recalcular estilos
  const css = raiz.getAnimations({ subtree: true }).flatMap((a) => {
    const efecto = a.effect as KeyframeEffect | null
    if (!('animationName' in a) || efecto?.getTiming().iterations !== Infinity) return []
    return [{ nombre: (a as CSSAnimation).animationName, el: efecto.target as HTMLElement, fotogramas: efecto.getKeyframes(), tiempos: efecto.getTiming(), quieta: a.playState === 'paused' }]
  })
  const copias = css.map(({ nombre, el, fotogramas, tiempos, quieta }) => {
    el.style.animationName = 'none'
    const copia = el.animate(fotogramas, tiempos)
    copia.id = nombre
    if (quieta) copia.pause()
    else copia.startTime = 0
    return copia
  })
  return () => {
    copias.forEach((c) => c.cancel())
    css.forEach(({ el }) => (el.style.animationName = ''))
  }
}

const REDUCIR = '(prefers-reduced-motion: reduce)'
const alCambiarReducir = (f: () => void) => {
  const consulta = window.matchMedia?.(REDUCIR)
  consulta?.addEventListener('change', f)
  return () => consulta?.removeEventListener('change', f)
}

/** Mantiene en la API las animaciones sin fin de `ref`. `estado` resume todo lo que cambia cuáles hay o si están en pausa: al cambiar, se
 *  devuelve el mando al CSS y se vuelven a copiar. */
export function useBucles(ref: RefObject<HTMLElement | null>, estado: string) {
  const reducido = useSyncExternalStore(alCambiarReducir, sinMovimiento)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const seVe = () => el.getClientRects().length > 0
    let visto = seVe()
    let deshacer = relanzar(el)
    // Con `display: none` (poco sitio) las de CSS se cancelan solas y las copias no; y al volver a verse hay que copiarlas de nuevo.
    const ojo = new ResizeObserver(() => {
      if (seVe() === visto) return
      visto = !visto
      deshacer()
      deshacer = relanzar(el)
    })
    ojo.observe(el)
    return () => {
      ojo.disconnect()
      deshacer()
    }
  }, [ref, estado, reducido])
}

const puedeAnimar = (raiz: HTMLElement) => typeof raiz.animate === 'function' && !sinMovimiento()

/** El golpe de subir: destello en la punta, y la barra se infla y vuelve. */
export function golpear(raiz: HTMLElement) {
  if (!puedeAnimar(raiz)) return
  raiz.querySelector('.fuego-fogonazo')?.animate(
    [{ opacity: 0, transform: 'scale(.25)' }, { opacity: 0.95, transform: 'scale(.9)', offset: 0.25 }, { opacity: 0, transform: 'scale(1.5)' }],
    { duration: 650, easing: 'ease-out' },
  )
  raiz.querySelector('.fuego-pista')?.animate(
    [{ transform: 'scaleY(1)' }, { transform: 'scaleY(1.4)', offset: 0.22 }, { transform: 'scaleY(.84)', offset: 0.55 }, { transform: 'scaleY(1.08)', offset: 0.78 }, { transform: 'scaleY(1)' }],
    { duration: 700, easing: 'ease-out' },
  )
}

/** La celebración: la llama se agacha, salta y suelta un puñado de ascuas. La grande (al llegar al 100 %), además, con un destello por
 *  la barra. En la cabecera va recogida, para no salirse. Menos de 1,3 s, y las ascuas se quitan solas. */
export function celebracion(raiz: HTMLElement, grande: boolean) {
  if (!puedeAnimar(raiz)) return
  const llama = raiz.querySelector<HTMLElement>('.fuego-llama')
  if (llama) {
    const cabecera = raiz.classList.contains('fuego-cabecera')
    const salto = cabecera ? (grande ? 'scale(1.1,1.2)' : 'scale(1.05,1.1)') : grande ? 'scale(1.12,1.38)' : 'scale(1.06,1.24)'
    llama.animate(
      [{ transform: 'scale(1,1)' }, { transform: 'scale(1.12,.86)', offset: 0.16 }, { transform: salto, offset: 0.42 }, { transform: 'scale(.97,.93)', offset: 0.72 }, { transform: 'scale(1,1)' }],
      { duration: grande ? 950 : 650, easing: 'ease-out' },
    )
    const cuantas = grande ? (cabecera ? 9 : 18) : 7
    const radio = cabecera ? 22 : 46
    for (let i = 0; i < cuantas; i++) {
      const ascua = document.createElement('i')
      const t = 2 + Math.random() * (cabecera ? 1.5 : 3.5)
      ascua.className = 'fuego-ascua'
      ascua.style.cssText = `width:${t}px;height:${t}px;background:var(${i % 3 ? '--fuego-l1' : '--fuego-m2'})`
      llama.append(ascua)
      const angulo = -Math.PI * (0.12 + (0.76 * (i + Math.random() * 0.6)) / cuantas)
      const d = radio * (0.7 + Math.random() * 0.7)
      const x = Math.cos(angulo) * d * (cabecera ? 0.8 : 1.35)
      const y = Math.sin(angulo) * d
      ascua.animate(
        [{ transform: 'translate(0,0) scale(.4)', opacity: 0 }, { opacity: 1, offset: 0.15 }, { transform: `translate(${x * 0.85}px,${y}px) scale(1.1)`, opacity: 1, offset: 0.55 }, { transform: `translate(${x}px,${y * 0.72}px) scale(.2)`, opacity: 0 }],
        { duration: 800 + Math.random() * 250, delay: 200, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'both' },
      ).onfinish = () => ascua.remove()
    }
  }
  if (grande) {
    raiz.querySelector('.fuego-brillo')?.animate(
      [{ transform: 'translateX(-100%)', opacity: 1 }, { transform: 'translateX(290%)', opacity: 1 }],
      { duration: 750, delay: 150, easing: 'ease-in-out' },
    )
  }
}
