import { useState } from 'react'
import type { CambioSalidas } from '@/shared/api/client'
import { NoEncontradoError, ReglaNegocioError, SesionDeOtraPestanaError } from '@/shared/api/errors'
import { useEsMovil } from '@/shared/lib/movil'
import { cn } from '@/shared/lib/utils'
import { avisar } from '@/shared/ui/avisos'
import { Button } from '@/shared/ui/button'
import { ComboNavy } from '@/shared/ui/ComboNavy'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { useCambiarSalidas, useSalidas } from '../api'
import { aMin, fechaCorta, fechaLarga, formatearHoras, hastaPorDefecto, horaCorta, horas, lineasResumen, opcionesHora, planear, type Plan } from './salida'

const MSG_ERROR = 'No se pudo guardar la salida.'
const MSG_NO_ACTIVO = 'Ese técnico ya no está activo.'
/** Tiene horario pero hoy no está en `dias`: las tres razones del servidor (Salidas.laborables); no dice cuál es. */
const MSG_HOY_NO = 'Hoy no se puede marcar: es festivo, fin de semana o un día que no viene.'

/** Texto de la línea de error al guardar o quitar. null = ninguna: la sesión ya es de otra pestaña y esta se recarga o va al login. */
function mensajeError(e: unknown): string | null {
  if (e instanceof SesionDeOtraPestanaError) return null
  if (e instanceof NoEncontradoError) return MSG_NO_ACTIVO
  if (e instanceof ReglaNegocioError && e.status === 422) return e.message
  return MSG_ERROR
}

type Props = { idTec: number; nombre: string; onCerrar: () => void; onGuardado: () => void }

/**
 * «Sale hoy a las…» (spec 2026-12-28-salida-del-dia §6.2, prototipo aprobado el 28/12): hora de salida, solo hoy o hasta un
 * día, resumen antes de guardar y los días marcados con su ✕. Solo cambia la carga del panel. Va en la
 * capa normal de las ventanas (z-50): sus combos y su confirmación se abren en esa misma capa y con una más alta quedarían
 * detrás. Para no taparla, el panel de carga se queda en su capa normal mientras esta ventana está abierta.
 */
export function SalidaDiaDialog({ idTec, nombre, onCerrar, onGuardado }: Props) {
  const consulta = useSalidas(idTec)
  // Aquí y no en el cuerpo: mientras se guarda no se cierra (como CorregirClienteDialog o Técnicos de glass). TanStack no llama a
  // los avisos de `mutate` si quien la lanzó ya no está, y cerrar parecería cancelar algo que sí se guarda.
  const cambiar = useCambiarSalidas()
  return (
    <Dialog open onOpenChange={(o) => { if (!o && !cambiar.isPending) onCerrar() }}>
      <DialogContent className="max-h-[calc(100vh-24px)] max-w-[min(520px,calc(100%-2rem))] gap-3.5 overflow-y-auto p-6 max-md:h-dvh max-md:max-h-none max-md:w-screen max-md:max-w-none max-md:rounded-none max-md:p-4">
        <DialogHeader>
          <DialogTitle className="text-[16px] font-bold text-azul-medio">Salida de {nombre}</DialogTitle>
          <DialogDescription className="text-[12px] text-azul-gris">
            {consulta.data?.entradaHoy && consulta.data.salidaNormalHoy
              ? `Hoy entra a las ${horaCorta(consulta.data.entradaHoy)} y sale a las ${horaCorta(consulta.data.salidaNormalHoy)}. Solo cambia su carga del panel; no toca su rendimiento ni las estadísticas.`
              : 'Solo cambia su carga del panel; no toca su rendimiento ni las estadísticas.'}
          </DialogDescription>
        </DialogHeader>
        {consulta.isPending && <p className="text-[12.5px] text-azul-gris">Cargando…</p>}
        {consulta.isError && !consulta.data && <p className="text-[12.5px] text-texto-error">No se pudieron cargar sus horas de hoy.</p>}
        {consulta.data && consulta.data.entradaHoy && consulta.data.salidaNormalHoy && (
          // Otro técnico u otro día (pasada la medianoche): se empieza de cero, lo elegido no era para ellos.
          <Cuerpo key={`${idTec} ${consulta.data.hoy}`} idTec={idTec} vista={consulta.data} entrada={consulta.data.entradaHoy} normal={consulta.data.salidaNormalHoy}
            cambiar={cambiar} onCerrar={onCerrar} onGuardado={onGuardado} />
        )}
        {consulta.data && !(consulta.data.entradaHoy && consulta.data.salidaNormalHoy) && (
          <>
            <p className="text-[12.5px] text-azul-medio">Hoy no tiene horario.</p>
            <DialogFooter><Button variant="outline" onClick={onCerrar}>Cerrar</Button></DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

/**
 * Regla: «Guardar» no manda nada que la persona no haya elegido o visto al elegir. La vista puede cambiar con la ventana abierta
 * (se abre con lo que hubiera en la caché, y otra persona puede marcar o quitar), así que en el estado solo va lo elegido:
 * - `horaElegida`: null = ninguna; se enseña la marcada hoy o su salida normal, y en «Solo hoy» no hay nada que guardar.
 * - `hasta`: null = «Solo hoy». Si no, la hora y el día que se veían al pulsar «Hasta el…» (o los elegidos después). Si la hora
 *   que saldría ya no es esa, o no queda ningún día hasta ese, se vuelve a «Solo hoy» hasta que se pulse otra vez.
 */
function Cuerpo({ idTec, vista, entrada, normal, cambiar, onCerrar, onGuardado }: {
  idTec: number; vista: NonNullable<ReturnType<typeof useSalidas>['data']>; entrada: string; normal: string
  cambiar: ReturnType<typeof useCambiarSalidas>; onCerrar: () => void; onGuardado: () => void
}) {
  const movil = useEsMovil()
  const [horaElegida, setHoraElegida] = useState<string | null>(null)
  const [hasta, setHasta] = useState<{ hora: string; dia: string } | null>(null)
  /** Último día elegido en el combo, para volver a él al pasar por «Solo hoy». */
  const [diaElegido, setDiaElegido] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmar, setConfirmar] = useState(false)

  // Una hora que no es posterior a la entrada de hoy no vale (le cambiaron el horario después de marcarla): se ignora.
  const siVale = (h: string | null | undefined) => (h && aMin(h) > aMin(entrada) ? h : null)
  const elegida = siVale(horaElegida)
  const marcadaHoy = siVale(vista.marcadas.find((m) => m.fecha === vista.hoy)?.salida)
  const dePartida = marcadaHoy ?? normal
  const salida = elegida ?? dePartida

  const hoySePuede = vista.dias.some((d) => d.fecha === vista.hoy)
  const diasDespues = vista.dias.filter((d) => d.fecha > vista.hoy)
  const porDefecto = hastaPorDefecto(vista)
  /** Ese día o, si ya no está en la lista, el último de antes; nunca uno posterior. */
  const ultimoHasta = (dia: string) => diasDespues.filter((d) => d.fecha <= dia).at(-1)?.fecha ?? null

  // Lo que deja de valer se olvida (ajuste de estado durante el render): si solo se ignorara, volvería solo con otra recarga.
  const diaHasta = hasta && ultimoHasta(hasta.dia)
  if (horaElegida !== null && elegida === null) setHoraElegida(null)
  if (hasta && (salida !== hasta.hora || !diaHasta)) setHasta(null)
  else if (hasta && diaHasta && diaHasta !== hasta.dia) setHasta({ ...hasta, dia: diaHasta })

  // Sin elegir nada no se propone nada, tampoco quitar una marca de hoy que ya no vale (para eso está su ✕).
  const plan: Plan = hasta === null && elegida === null
    ? { poner: [], quitar: [], saltados: [] }
    : planear(vista, salida, hasta?.dia ?? null)
  const sinCambios = plan.poner.length === 0 && plan.quitar.length === 0
  const diasHasta = diasDespues.map((d) => ({ valor: d.fecha, etiqueta: fechaLarga(d.fecha) }))

  function enviar(cambio: Partial<CambioSalidas>, aviso: string, cerrar: boolean) {
    setError(null)
    cambiar.mutate({ idTec, cuerpo: { salida: null, hasta: null, quitar: null, ...cambio } }, {
      onSuccess: () => {
        // Tras quitar, «Solo hoy»: con «Hasta el…», «Guardar» ofrecería marcar otra vez lo quitado o quitar los demás días.
        // Y si se ha quitado la de hoy, la hora vuelve a la normal por lo mismo.
        if (cambio.quitar) setHasta(null)
        if (cambio.quitar?.includes(vista.hoy)) setHoraElegida(null)
        avisar({ texto: aviso, tipo: 'ok' })
        onGuardado()
        if (cerrar) onCerrar()
      },
      onError: (e) => setError(mensajeError(e)),
    })
  }

  function guardar() {
    const cuerpo = hasta ? { salida, hasta: hasta.dia } : { salida }
    const vuelven = plan.quitar.length ? `; vuelve a su salida normal el ${plan.quitar.map(fechaCorta).join(', ')}` : ''
    const aviso = plan.poner.length
      ? `Guardado: hasta las ${horaCorta(salida)} el ${plan.poner.map(fechaCorta).join(', ')}${vuelven}`
      : 'Guardado: vuelve a su salida normal'
    enviar(cuerpo, aviso, true)
  }

  // Cambiar algo borra el error de antes: ya no habla de lo que se ve.
  function elegirHora(h: string) {
    setError(null)
    // Volver a la de partida es no elegir nada: guardada como elegida, desharía lo que otra persona marcara después.
    setHoraElegida(h === dePartida ? null : h)
    if (hasta) setHasta({ ...hasta, hora: h })
  }
  function elegirDia(dia: string) {
    setError(null)
    setDiaElegido(dia)
    setHasta({ hora: salida, dia })
  }
  function pulsarHasta() {
    setError(null)
    const dia = (diaElegido && ultimoHasta(diaElegido)) ?? porDefecto
    if (!hasta && dia) setHasta({ hora: salida, dia })
  }
  function pulsarSoloHoy() {
    setError(null)
    setHasta(null)
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="w-[92px] font-bold text-azul-medio max-md:w-full">Sale a las</span>
        <div className="w-[150px] max-md:w-full">
          <ComboNavy aria-label="Sale a las" ancho="full" valor={salida} opciones={opcionesHora(entrada, normal, marcadaHoy, elegida)}
            onChange={elegirHora} textoVacio="—" grande={movil} irAlElegido />
        </div>
        {hoySePuede && (
          <span className="text-[12px] text-azul-gris">
            = {formatearHoras(horas(entrada, salida))} h hoy (normal: {formatearHoras(horas(entrada, normal))} h)
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="w-[92px] font-bold text-azul-medio max-md:w-full">Para</span>
        <div role="group" aria-label="Para" className="inline-flex overflow-hidden rounded border border-azul-gris max-md:flex max-md:w-full">
          {([['Solo hoy', hasta === null, false, pulsarSoloHoy], ['Hasta el…', hasta !== null, !porDefecto, pulsarHasta]] as const).map(([texto, puesto, apagado, pulsar]) => (
            <button key={texto} type="button" aria-pressed={puesto} disabled={apagado} onClick={pulsar}
              className={cn('px-3.5 py-1.5 text-[13px] font-semibold max-md:flex-1 disabled:opacity-45',
                puesto ? 'bg-azul-noche text-white' : 'bg-white text-azul-medio')}>
              {texto}
            </button>
          ))}
        </div>
        {hasta && (
          <div className="w-[150px] max-md:w-full">
            <ComboNavy aria-label="Hasta el día" ancho="full" valor={hasta.dia} opciones={diasHasta} onChange={elegirDia}
              textoVacio="—" grande={movil} irAlElegido />
          </div>
        )}
      </div>
      <div className="rounded-lg bg-fondo-gestion px-3 py-2 text-[12.5px] text-azul-medio">
        {!hoySePuede && <p className="text-carga-media-texto">{MSG_HOY_NO}</p>}
        {(hoySePuede || hasta) && lineasResumen(plan, salida).map((l) => (
          <p key={l} className={l.startsWith('No se marca') ? 'text-carga-media-texto' : undefined}>{l}</p>
        ))}
      </div>
      {error && <p role="alert" className="rounded-lg bg-[#fdecea] px-3 py-2 text-[12.5px] text-texto-error">{error}</p>}
      <section aria-label="Días marcados" className="flex flex-col gap-1.5">
        <h4 className="text-[12.5px] font-bold text-azul-medio">Días marcados</h4>
        {vista.marcadas.length === 0 ? (
          <span className="text-[12px] text-texto-sub italic">No tiene días marcados.</span>
        ) : (
          <>
            <ul className="flex flex-col overflow-hidden rounded-lg border border-borde-input">
              {vista.marcadas.map((m) => (
                <li key={m.fecha} className="flex items-center gap-2.5 border-t border-borde-input py-1.5 pr-2 pl-3 text-[12.5px] first:border-t-0">
                  <b className="w-[78px] text-azul-medio">{m.fecha === vista.hoy ? 'hoy' : fechaLarga(m.fecha)}</b>
                  <span className="font-bold text-azul-medio">hasta {horaCorta(m.salida)}</span>
                  <span className="ml-auto text-[11.5px] text-azul-gris">{m.por ?? ''}</span>
                  <button type="button" aria-label={`Quitar el ${fechaCorta(m.fecha)}`} title={`Quitar el ${fechaCorta(m.fecha)}`}
                    disabled={cambiar.isPending}
                    onClick={() => enviar({ quitar: [m.fecha] }, `Quitado: ${fechaCorta(m.fecha)}`, false)}
                    className="size-7 rounded text-azul-gris hover:bg-[#fdecea] hover:text-texto-error disabled:opacity-45 max-md:size-11">✕</button>
                </li>
              ))}
            </ul>
            <button type="button" disabled={cambiar.isPending} onClick={() => setConfirmar(true)}
              className="self-start text-[12px] text-texto-error underline disabled:opacity-45 max-md:min-h-11">
              Quitar todos
            </button>
          </>
        )}
      </section>
      <DialogFooter className="gap-2.5">
        <Button variant="outline" disabled={cambiar.isPending} onClick={onCerrar}>Cancelar</Button>
        <Button onClick={guardar} disabled={sinCambios || cambiar.isPending}>{sinCambios ? 'Sin cambios' : 'Guardar'}</Button>
      </DialogFooter>
      <ConfirmDialog
        abierto={confirmar}
        titulo="¿Quitar todos los días marcados?"
        descripcion={`${vista.marcadas.length} día${vista.marcadas.length > 1 ? 's' : ''}: ${vista.marcadas.map((m) => fechaCorta(m.fecha)).join(', ')}. Su panel vuelve a su horario esos días.`}
        textoAccion="Quitar todos"
        onConfirmar={() => {
          setConfirmar(false)
          enviar({ quitar: vista.marcadas.map((m) => m.fecha) }, 'Quitados todos los días marcados', false)
        }}
        onCancelar={() => setConfirmar(false)}
      />
    </>
  )
}
