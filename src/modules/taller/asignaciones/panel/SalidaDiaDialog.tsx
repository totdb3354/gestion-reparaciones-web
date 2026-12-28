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
import { aMin, fechaCorta, fechaLarga, fechas, formatearHoras, hastaPorDefecto, horaCorta, horas, lineasResumen, opcionesHora, planear, textoDias, textoGuardado, type Plan } from './salida'

const MSG_ERROR = 'No se pudo guardar la salida.'
const MSG_ERROR_CARGA = 'No se pudieron cargar sus horas de hoy.'
const MSG_NO_ACTIVO = 'Ese técnico ya no está activo.'
const MSG_OTRO_DIA = 'Ya es otro día: vuelve a elegir la hora.'
/** Tiene horario pero hoy no está en `dias`: las tres razones del servidor (Salidas.laborables); no dice cuál es. */
const MSG_HOY_NO = 'Hoy no se puede marcar: es festivo, fin de semana o un día que no viene.'

/** Texto de la línea de error al guardar o quitar. null = ninguna: la sesión ya es de otra pestaña y esta se recarga o va al login. */
function mensajeError(e: unknown): string | null {
  if (e instanceof SesionDeOtraPestanaError) return null
  if (e instanceof NoEncontradoError) return MSG_NO_ACTIVO
  if (e instanceof ReglaNegocioError && e.status === 422) return e.message
  return MSG_ERROR
}

/** `soloHoy`: el día para el que se guardaba, si fue un 422 en «Solo hoy». Si al recargar ya es otro, el motivo es ese, y el texto
 *  del servidor habla de un «Hasta» que la persona no tocó. */
type ErrorSalida = { texto: string; soloHoy: string | null }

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
  // También aquí: si al fallar llega otro día, el cuerpo empieza de cero y el error tiene que seguir a la vista.
  const [error, setError] = useState<ErrorSalida | null>(null)
  const vista = consulta.data
  const conHorario = Boolean(vista?.entradaHoy && vista.salidaNormalHoy)
  // Sin horario hoy no hay hora que volver a elegir: solo se dice que no se guardó.
  const otroDia = error?.soloHoy && vista && vista.hoy !== error.soloHoy ? (conHorario ? MSG_OTRO_DIA : MSG_ERROR) : null
  const textoError = otroDia ?? error?.texto ?? null
  return (
    <Dialog open onOpenChange={(o) => { if (!o && !cambiar.isPending) onCerrar() }}>
      {/* El foco, en la ventana: al cargar no hay más botón que cerrar, y un Intro despistado la cerraría. Tab va a lo primero de dentro. */}
      <DialogContent onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus() }}
        className="max-h-[calc(100vh-24px)] max-w-[min(520px,calc(100%-2rem))] grid-cols-1 gap-3.5 overflow-y-auto p-6 max-md:h-dvh max-md:max-h-none max-md:w-screen max-md:max-w-none max-md:rounded-none max-md:p-4">
        <DialogHeader>
          <DialogTitle className="text-[16px] font-bold text-azul-medio max-sm:px-12 sm:max-md:pr-12">Salida de {nombre}</DialogTitle>
          <DialogDescription className="text-[12px] text-azul-gris">
            {vista?.entradaHoy && vista.salidaNormalHoy
              ? `Hoy entra a las ${horaCorta(vista.entradaHoy)} y sale a las ${horaCorta(vista.salidaNormalHoy)}. Solo cambia su carga del panel; no toca su rendimiento ni las estadísticas.`
              : 'Solo cambia su carga del panel; no toca su rendimiento ni las estadísticas.'}
          </DialogDescription>
        </DialogHeader>
        {vista?.entradaHoy && vista.salidaNormalHoy ? (
          // Otro técnico u otro día (pasada la medianoche): se empieza de cero, lo elegido no era para ellos.
          <Cuerpo key={`${idTec} ${vista.hoy}`} idTec={idTec} vista={vista} entrada={vista.entradaHoy} normal={vista.salidaNormalHoy}
            cambiar={cambiar} error={textoError} setError={setError} onCerrar={onCerrar} onGuardado={onGuardado} />
        ) : (
          <>
            {vista ? (
              <>
                <p className="text-[12.5px] text-azul-medio">Hoy no tiene horario.</p>
                {textoError && <LineaError>{textoError}</LineaError>}
              </>
            ) : consulta.isError ? (
              <p role="alert" className="text-[12.5px] text-texto-error">{consulta.error instanceof NoEncontradoError ? MSG_NO_ACTIVO : MSG_ERROR_CARGA}</p>
            ) : (
              <p className="text-[12.5px] text-azul-gris">Cargando…</p>
            )}
            <DialogFooter><Button variant="outline" disabled={cambiar.isPending} onClick={onCerrar}>Cerrar</Button></DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

const LineaError = ({ children }: { children: string }) => (
  <p role="alert" className="rounded-lg bg-[#fdecea] px-3 py-2 text-[12.5px] text-texto-error">{children}</p>
)

/**
 * Regla: «Guardar» no manda nada que la persona no haya elegido o visto al elegir. La vista puede cambiar con la ventana abierta
 * (se abre con lo que hubiera en la caché, y otra persona puede marcar o quitar), así que en el estado solo va lo elegido:
 * - `horaElegida`: null = ninguna; se enseña la marcada hoy o su salida normal, y en «Solo hoy» no hay nada que guardar.
 * - `hasta`: null = «Solo hoy». Si no, la hora y el día que se veían al pulsar «Hasta el…» (o los elegidos después). Si la hora
 *   que saldría ya no es esa, o no queda ningún día hasta ese, se vuelve a «Solo hoy» hasta que se pulse otra vez.
 */
function Cuerpo({ idTec, vista, entrada, normal, cambiar, error, setError, onCerrar, onGuardado }: {
  idTec: number; vista: NonNullable<ReturnType<typeof useSalidas>['data']>; entrada: string; normal: string
  cambiar: ReturnType<typeof useCambiarSalidas>; error: string | null; setError: (e: ErrorSalida | null) => void
  onCerrar: () => void; onGuardado: () => void
}) {
  const movil = useEsMovil()
  const [horaElegida, setHoraElegida] = useState<string | null>(null)
  const [hasta, setHasta] = useState<{ hora: string; dia: string } | null>(null)
  /** Último día elegido en el combo, para volver a él al pasar por «Solo hoy». */
  const [diaElegido, setDiaElegido] = useState<string | null>(null)
  /** Lo último quitado, dicho aquí dentro: con la ventana abierta, el aviso de fuera no se puede pulsar ni lo lee un lector de pantalla. */
  const [hecho, setHecho] = useState<{ texto: string; conHoy: boolean } | null>(null)
  const [confirmar, setConfirmar] = useState(false)
  /** Los días que enseña la confirmación: se quitan esos, aunque mientras cambie la lista. */
  const [aQuitar, setAQuitar] = useState<string[]>([])

  // Una hora que no es posterior a la entrada de hoy no vale (le cambiaron el horario después de marcarla): se ignora.
  const siVale = (h: string | null | undefined) => (h && aMin(h) > aMin(entrada) ? h : null)
  const elegida = siVale(horaElegida)
  const marcadaHoy = siVale(vista.marcadas.find((m) => m.fecha === vista.hoy)?.salida)
  const dePartida = marcadaHoy ?? normal
  const salida = elegida ?? dePartida

  const hoySePuede = vista.dias.some((d) => d.fecha === vista.hoy)
  /** Se puede marcar y no lo está (otra persona puede marcarlo mientras se lee lo quitado). */
  const hoyNormal = hoySePuede && !vista.marcadas.some((m) => m.fecha === vista.hoy)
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

  /** Lo dicho antes (error o quitado) ya no habla de lo que se ve. */
  function limpiar() {
    setError(null)
    setHecho(null)
  }
  const mandar = (cambio: Partial<CambioSalidas>, soloHoy: string | null, al: { onSuccess: () => void; onSettled?: () => void }) => {
    limpiar()
    cambiar.mutate({ idTec, cuerpo: { salida: null, hasta: null, quitar: null, ...cambio } }, {
      ...al,
      onError: (e) => {
        const texto = mensajeError(e)
        setError(texto ? { texto, soloHoy: e instanceof ReglaNegocioError && e.status === 422 ? soloHoy : null } : null)
      },
    })
  }

  function guardar() {
    const aviso = textoGuardado(plan, salida)
    // Siempre con fecha, también «Solo hoy»: si ya es otro día en el servidor, da 422 en vez de marcar uno que no se ha visto.
    mandar({ salida, hasta: hasta?.dia ?? vista.hoy }, hasta ? null : vista.hoy, {
      onSuccess: () => {
        avisar({ texto: aviso, tipo: 'ok' })
        onGuardado()
        onCerrar()
      },
    })
  }

  function quitar(dias: string[]) {
    if (dias.length === 0) return
    const conHoy = dias.includes(vista.hoy)
    // Al quitar, «Solo hoy»: con «Hasta el…», «Guardar» ofrecería marcar otra vez lo quitado o quitar los demás días. Y si está
    // la de hoy, la hora vuelve a la normal por lo mismo. Antes de mandarlo, porque puede quitarse y perderse la respuesta; y al
    // acabar, por si se ha pulsado algo mientras.
    const olvidar = () => {
      setHasta(null)
      if (conHoy) setHoraElegida(null)
    }
    olvidar()
    mandar({ quitar: dias }, null, {
      onSuccess: () => {
        setHecho({ texto: `Quitado${dias.length > 1 ? 's' : ''}: ${fechas(dias)}`, conHoy })
        onGuardado()
      },
      onSettled: olvidar,
    })
  }

  function elegirHora(h: string) {
    limpiar()
    // Volver a la de partida es no elegir nada: guardada como elegida, desharía lo que otra persona marcara después.
    setHoraElegida(h === dePartida ? null : h)
    if (hasta) setHasta({ ...hasta, hora: h })
  }
  function elegirDia(dia: string) {
    limpiar()
    setDiaElegido(dia)
    setHasta({ hora: salida, dia })
  }
  function pulsarHasta() {
    limpiar()
    const dia = (diaElegido && ultimoHasta(diaElegido)) ?? porDefecto
    if (!hasta && dia) setHasta({ hora: salida, dia })
  }
  function pulsarSoloHoy() {
    limpiar()
    setHasta(null)
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="w-[92px] text-[13px] font-bold text-azul-medio max-md:w-full">Sale a las</span>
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
        <span className="w-[92px] text-[13px] font-bold text-azul-medio max-md:w-full">Para</span>
        <div role="group" aria-label="Para" className="inline-flex overflow-hidden rounded border border-azul-gris max-md:flex max-md:w-full">
          {([['Solo hoy', hasta === null, false, pulsarSoloHoy], ['Hasta el…', hasta !== null, !porDefecto, pulsarHasta]] as const).map(([texto, puesto, apagado, pulsar]) => (
            <button key={texto} type="button" aria-pressed={puesto} disabled={apagado} onClick={pulsar}
              className={cn('px-3.5 py-1.5 text-[13px] font-semibold max-md:min-h-11 max-md:flex-1 disabled:opacity-45',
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
      {error && <LineaError>{error}</LineaError>}
      <section aria-label="Días marcados" className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline gap-x-2.5">
          <h4 className="text-[12.5px] font-bold text-azul-medio">Días marcados</h4>
          {/* Siempre montado: los lectores de pantalla solo dicen lo que cambia dentro de un «status» que ya estaba. Y con
              `aria-live` puesto, porque Radix solo deja sin ocultar esos mientras se cierra la confirmación. */}
          <span role="status" aria-live="polite" className="text-[12px] text-azul-gris">
            {hecho && `${hecho.texto}${hecho.conHoy && hoyNormal ? '. Hoy vuelve a su salida normal.' : ''}`}
          </span>
        </div>
        {vista.marcadas.length === 0 ? (
          <span className="text-[12px] text-texto-sub italic">No tiene días marcados.</span>
        ) : (
          <>
            <ul className="flex flex-col overflow-hidden rounded-lg border border-borde-input">
              {vista.marcadas.map((m) => (
                <li key={m.fecha} className="flex items-center gap-2.5 border-t border-borde-input py-1.5 pr-2 pl-3 text-[12.5px] first:border-t-0">
                  <b className="w-[78px] shrink-0 text-azul-medio max-md:w-1/4">{m.fecha === vista.hoy ? 'hoy' : fechaLarga(m.fecha)}</b>
                  <span className="shrink-0 font-bold text-azul-medio">hasta {horaCorta(m.salida)}</span>
                  <span title={m.por ?? undefined} className="ml-auto min-w-0 truncate text-[11.5px] text-azul-gris">{m.por ?? ''}</span>
                  <button type="button" aria-label={`Quitar el ${fechaCorta(m.fecha)}`} title={`Quitar el ${fechaCorta(m.fecha)}`}
                    disabled={cambiar.isPending}
                    onClick={() => quitar([m.fecha])}
                    className="size-7 shrink-0 rounded text-azul-gris hover:bg-[#fdecea] hover:text-texto-error disabled:opacity-45 max-md:size-11">✕</button>
                </li>
              ))}
            </ul>
            <button type="button" disabled={cambiar.isPending}
              onClick={() => { setAQuitar(vista.marcadas.map((m) => m.fecha)); setConfirmar(true) }}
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
        descripcion={`${textoDias(aQuitar)}. Su panel vuelve a su horario esos días.`}
        textoAccion="Quitar todos"
        onConfirmar={() => {
          setConfirmar(false)
          quitar(aQuitar)
        }}
        onCancelar={() => setConfirmar(false)}
      />
    </>
  )
}
