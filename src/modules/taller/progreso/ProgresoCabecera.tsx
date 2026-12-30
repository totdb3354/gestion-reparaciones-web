import { X } from 'lucide-react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { useEffect, useState } from 'react'
import type { MiProgreso } from '@/shared/api/client'
import { useEsMovil } from '@/shared/lib/movil'
import { useSession } from '@/shared/session/SessionProvider'
import { avisar } from '@/shared/ui/avisos'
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

/** El progreso de hoy del técnico, en la cabecera de la web (spec 2026-12-29-progreso-tecnicos §6). Sin datos no pinta nada. La fecha va en la
 *  clave: al cambiar el día se empieza de cero, sin animar la bajada. */
export function ProgresoCabecera() {
  const { sesion } = useSession()
  const { progreso } = useMiProgreso()
  if (!sesion || !progreso || (progreso.pct === null && !progreso.conObjetivo)) return null
  return <Indicador key={`${sesion.idUsu}-${progreso.fecha}`} idUsu={sesion.idUsu} progreso={progreso} />
}

function Indicador({ idUsu, progreso: p }: { idUsu: number; progreso: MiProgreso }) {
  const movil = useEsMovil()
  const oculta = usePestanaOculta()
  const [abierto, setAbierto] = useState(false)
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

  const etiqueta = etiquetaDe(p)
  const boton = { className: 'pc-boton', 'aria-label': `${TITULO}. ${etiqueta}` }
  const detalle = <DetalleProgreso progreso={p} mensaje={mensaje} />
  return (
    <div className="progreso-cabecera">
      <div className="pc-indicador">
        {movil ? (
          <DialogPrimitive.Root open={abierto} onOpenChange={setAbierto}>
            <DialogPrimitive.Trigger {...boton} />
            <DialogPrimitive.Portal>
              <DialogPrimitive.Overlay data-slot="dialog-overlay" className="fixed inset-0 z-50 bg-black/45" />
              <DialogPrimitive.Content
                aria-describedby={undefined}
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
        {/* Encima del botón y sin recibir clics: así la barra sigue siendo un `progressbar` para los lectores de pantalla. */}
        <div className="pc-dentro">
          {p.pct !== null && (
            <>
              <Porcentaje pct={p.pct} desdeCero />
              <BarraFuego pct={p.pct} terminado={p.terminado} tamano="cabecera" celebrar={visto.celebrar > 0} etiqueta={etiqueta} className="pc-barra" />
              {p.terminado && <span aria-hidden="true" className="pc-hecho">✓</span>}
            </>
          )}
          {p.conObjetivo && (
            <span aria-hidden="true" data-testid="racha-cabecera" className="pc-racha-cabecera">
              <MiniLlama viva apagada={p.racha === 0} className="pc-mini" />
              {p.racha}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
