import { X } from 'lucide-react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import type { MiProgreso } from '@/shared/api/client'
import { useEsMovil } from '@/shared/lib/movil'
import { crearStore, useStore } from '@/shared/lib/store'
import { useSession } from '@/shared/session/SessionProvider'
import { avisar } from '@/shared/ui/avisos'
import { ATRIBUTO_ENCIMA_DE_VENTANAS } from '@/shared/ui/dialog'
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover'
import { useMiProgreso } from './api'
import { DetalleProgreso } from './DetalleProgreso'
import { BarraFuego } from './fuego/BarraFuego'
import { MiniLlama } from './fuego/MiniLlama'
import { usePestanaOculta } from './fuego/movimiento'
import { etiquetaDe, mensajeDe } from './mensajes'
import { Porcentaje } from './Porcentaje'
import { apuntarCelebrado, leerCelebrado } from './recuerdo'
import { escalonDe, nivelDe, type Nivel } from './tramos'
import './progreso.css'

const TITULO = 'Tu progreso de hoy'

/** «Todo terminado» se apunta como nivel 1: la chispa, que tiene ese nivel, no se celebra. */
const NIVEL_TERMINADO: Nivel = 1

/** El nivel que toca celebrar con este dato; 0 si ninguno o si ya se celebró hoy. */
function porCelebrar(idUsu: number, p: MiProgreso): Nivel {
  const nivel = p.terminado ? NIVEL_TERMINADO : nivelDe(escalonDe(p.pct ?? 0))
  if (nivel < 2 && !p.terminado) return 0
  return nivel > leerCelebrado(idUsu, p.fecha) ? nivel : 0
}

/** Lo que hace falta para pintar el indicador, aquí o en el formulario. `desdeCero`: la barra se llena al salir; si no, aparece en su sitio. */
type Vista = { clave: string; p: MiProgreso; vuelta: number; celebrar: boolean; desdeCero: boolean }

/** Con el formulario de reparación abierto, el indicador se pinta en él y no en la cabecera: uno solo a la vez. */
const sitio = crearStore<'cabecera' | 'formulario' | 'terminando'>('cabecera')
const vistaFormulario = crearStore<Vista | null>(null)

/** El progreso de hoy del técnico, en la cabecera de la web (spec 2026-12-29-progreso-tecnicos §6). Sin datos no pinta nada. La fecha va en la
 *  clave: al cambiar el día se empieza de cero, sin animar la bajada. */
export function ProgresoCabecera() {
  const { sesion } = useSession()
  const { progreso } = useMiProgreso()
  if (!sesion || !progreso || (progreso.pct === null && !progreso.conObjetivo)) return null
  const clave = `${sesion.idUsu}-${progreso.fecha}`
  return <Progreso key={clave} clave={clave} idUsu={sesion.idUsu} ultimo={progreso} />
}

/** El sitio del indicador en la cabecera del formulario de reparación. Lo que enseña y lo que celebra lo decide `Progreso`, que sigue montado en
 *  la cabecera de la web. `terminando`: lo que llegue espera a que se cierre, para verlo subir en la cabecera. */
export function ProgresoFormulario({ terminando }: { terminando: boolean }) {
  useLayoutEffect(() => sitio.set(terminando ? 'terminando' : 'formulario'), [terminando])
  useLayoutEffect(() => () => sitio.set('cabecera'), [])
  const [vista] = useStore(vistaFormulario)
  return vista && (
    <div className="progreso-formulario" data-sube-avisos>
      <Indicador key={vista.clave} {...vista} />
    </div>
  )
}

function Progreso({ clave, idUsu, ultimo }: { clave: string; idUsu: number; ultimo: MiProgreso }) {
  const [donde] = useStore(sitio)
  const enFormulario = donde !== 'cabecera'
  const oculta = usePestanaOculta()
  const [p, setP] = useState(ultimo)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tiene que ir después de pintar la cabecera con lo de antes: si no, no subiría
    if (donde !== 'terminando') setP(ultimo)
  }, [ultimo, donde])
  // Solo se llena desde cero la primera vez: al pasar de un sitio a otro, sigue donde estaba.
  const [entrada, setEntrada] = useState({ enFormulario, desdeCero: true })
  if (entrada.enFormulario !== enFormulario) setEntrada({ enFormulario, desdeCero: false })
  // Lo último que se vio. Solo cambia con el porcentaje o al terminar todo: un refresco igual ni cambia el mensaje ni celebra.
  const [visto, setVisto] = useState(() => ({ pct: p.pct, terminado: p.terminado, vuelta: 0, celebrar: porCelebrar(idUsu, p) }))
  if (visto.pct !== p.pct || visto.terminado !== p.terminado) {
    const sube = (p.pct ?? 0) > (visto.pct ?? 0)
    setVisto({ pct: p.pct, terminado: p.terminado, vuelta: visto.vuelta + (sube ? 1 : 0), celebrar: porCelebrar(idUsu, p) })
  }
  const mensaje = mensajeDe(p, { vuelta: visto.vuelta })
  const aviso = mensaje.fino ? `${mensaje.texto} ${mensaje.fino}` : mensaje.texto
  useEffect(() => {
    if (oculta) return // el aviso dura 4 s: se guarda para cuando se vea, si otra pestaña no lo ha dado ya
    if (visto.celebrar <= leerCelebrado(idUsu, p.fecha)) return
    apuntarCelebrado(idUsu, p.fecha, visto.celebrar)
    avisar({ texto: aviso, tipo: 'ok' })
  }, [visto, idUsu, p.fecha, aviso, oculta])

  const { vuelta } = visto
  const celebrar = visto.celebrar > 0
  const { desdeCero } = entrada
  const vista = useMemo<Vista>(() => ({ clave, p, vuelta, celebrar, desdeCero }), [clave, p, vuelta, celebrar, desdeCero])
  useLayoutEffect(() => vistaFormulario.set(enFormulario ? vista : null), [enFormulario, vista])
  useLayoutEffect(() => () => vistaFormulario.set(null), [])
  return enFormulario
    ? <div className="progreso-cabecera invisible"><div className="pc-indicador"><Cifras p={p} quieto /></div></div>
    : <div className="progreso-cabecera"><Indicador {...vista} /></div>
}

function Indicador({ p, vuelta, celebrar, desdeCero }: Vista) {
  const movil = useEsMovil()
  const [abierto, setAbierto] = useState(false)
  const boton = { className: 'pc-boton', 'aria-label': `${TITULO}. ${etiquetaDe(p)}` }
  const detalle = <DetalleProgreso progreso={p} mensaje={mensajeDe(p, { vuelta })} />
  return (
    <div className="pc-indicador">
      {movil ? (
        <DialogPrimitive.Root open={abierto} onOpenChange={setAbierto}>
          <DialogPrimitive.Trigger {...boton} />
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay data-slot="dialog-overlay" className="fixed inset-0 z-50 bg-black/45" />
            <DialogPrimitive.Content
              aria-describedby={undefined}
              onInteractOutside={(e) => {
                if (e.target instanceof Element && e.target.closest(`[${ATRIBUTO_ENCIMA_DE_VENTANAS}]`)) e.preventDefault()
              }}
              className="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-x-hidden overflow-y-auto rounded-t-2xl bg-superficie px-[18px] pt-2 pb-[18px] shadow-lg"
            >
              <div aria-hidden className="mx-auto mb-1.5 h-1.5 w-10 rounded-full bg-pill-borde" />
              <div className="-mr-2 flex items-center justify-between">
                <DialogPrimitive.Title className="text-[15px] font-bold text-azul-noche">{TITULO}</DialogPrimitive.Title>
                <DialogPrimitive.Close aria-label="Cerrar" className="flex size-11 cursor-pointer items-center justify-center rounded-lg text-azul-gris">
                  <X aria-hidden className="size-5" />
                </DialogPrimitive.Close>
              </div>
              {detalle}
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      ) : (
        <Popover open={abierto} onOpenChange={setAbierto}>
          <PopoverTrigger {...boton} />
          <PopoverContent
            aria-label={TITULO}
            align="end"
            sideOffset={8}
            collisionPadding={12}
            className="w-[368px] rounded-xl border-fila-sep bg-superficie px-[18px] pt-4 pb-3.5 text-azul-medio shadow-lg"
          >
            <div className="-mt-1 -mr-2 flex items-center justify-between">
              <h2 className="text-[14px] font-bold text-azul-noche">{TITULO}</h2>
              <button type="button" aria-label="Cerrar" onClick={() => setAbierto(false)} className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-azul-gris hover:bg-pill-bg">
                <X aria-hidden className="size-4" />
              </button>
            </div>
            {detalle}
          </PopoverContent>
        </Popover>
      )}
      <Cifras p={p} celebrar={celebrar} desdeCero={desdeCero} />
    </div>
  )
}

/** Encima del botón y sin recibir clics: así la barra sigue siendo un `progressbar` para los lectores de pantalla. `quieto`: ocupa lo mismo, sin
 *  barra ni fuego; es lo que guarda el sitio en la cabecera, sin verse, mientras el indicador está en el formulario. */
function Cifras({ p, celebrar = false, desdeCero = false, quieto = false }: { p: MiProgreso; celebrar?: boolean; desdeCero?: boolean; quieto?: boolean }) {
  const nivel = nivelDe(escalonDe(p.pct ?? 0))
  return (
    <div className="pc-dentro">
      {p.pct !== null && (
        <>
          <Porcentaje key={quieto ? p.pct : undefined} pct={p.pct} desdeCero={desdeCero} />
          {quieto ? (
            <span className="fuego-marco fuego-cabecera pc-barra" data-nivel={nivel} data-encendida={nivel >= 2 ? '' : undefined} />
          ) : (
            // Con `tamano="detalle"` BarraFuego sale ya en su sitio; la clase le da el aspecto de la cabecera.
            <BarraFuego pct={p.pct} terminado={p.terminado} tamano={desdeCero ? 'cabecera' : 'detalle'} celebrar={celebrar} etiqueta={etiquetaDe(p)} className="fuego-cabecera pc-barra" />
          )}
          {p.terminado && <span aria-hidden="true" className="pc-hecho">✓</span>}
        </>
      )}
      {p.conObjetivo && (
        <span aria-hidden="true" data-testid="racha-cabecera" className="pc-racha-cabecera">
          <MiniLlama viva={!quieto} apagada={p.racha === 0} className="pc-mini" />
          {p.racha}
        </span>
      )}
    </div>
  )
}
