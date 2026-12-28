import { useState } from 'react'
import type { CambioSalidas } from '@/shared/api/client'
import { NoEncontradoError, ReglaNegocioError, SesionDeOtraPestanaError } from '@/shared/api/errors'
import { cn } from '@/shared/lib/utils'
import { avisar } from '@/shared/ui/avisos'
import { Button } from '@/shared/ui/button'
import { ComboNavy } from '@/shared/ui/ComboNavy'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { useCambiarSalidas, useSalidas } from '../api'
import { fechaCorta, fechaLarga, formatearHoras, hastaPorDefecto, horaCorta, horas, lineasResumen, opcionesHora, planear } from './salida'

const MSG_ERROR = 'No se pudo guardar la salida.'
const MSG_NO_ACTIVO = 'Ese técnico ya no está activo.'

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
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onCerrar() }}>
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
        {consulta.isError && <p className="text-[12.5px] text-texto-error">No se pudieron cargar sus horas de hoy.</p>}
        {consulta.data && consulta.data.entradaHoy && consulta.data.salidaNormalHoy && (
          <Cuerpo idTec={idTec} vista={consulta.data} entrada={consulta.data.entradaHoy} normal={consulta.data.salidaNormalHoy}
            onCerrar={onCerrar} onGuardado={onGuardado} />
        )}
      </DialogContent>
    </Dialog>
  )
}

function Cuerpo({ idTec, vista, entrada, normal, onCerrar, onGuardado }: {
  idTec: number; vista: NonNullable<ReturnType<typeof useSalidas>['data']>; entrada: string; normal: string
  onCerrar: () => void; onGuardado: () => void
}) {
  const marcadaHoy = vista.marcadas.find((m) => m.fecha === vista.hoy)?.salida
  // La de al abrir sigue en el combo aunque otra persona la quite: si no cae en punto ni y media, se quedaría vacío.
  const [marcadaAlAbrir] = useState(marcadaHoy)
  const [salida, setSalida] = useState(marcadaHoy ?? normal)
  const [modo, setModo] = useState<'hoy' | 'hasta'>('hoy')
  const porDefecto = hastaPorDefecto(vista)
  const [hasta, setHasta] = useState<string | null>(porDefecto)
  const [error, setError] = useState<string | null>(null)
  const [confirmar, setConfirmar] = useState(false)
  const cambiar = useCambiarSalidas()

  const plan = planear(vista, salida, modo === 'hoy' ? null : hasta)
  const sinCambios = plan.poner.length === 0 && plan.quitar.length === 0
  const diasHasta = vista.dias.filter((d) => d.fecha > vista.hoy).map((d) => ({ valor: d.fecha, etiqueta: fechaLarga(d.fecha) }))

  function enviar(cambio: Partial<CambioSalidas>, aviso: string, cerrar: boolean) {
    setError(null)
    cambiar.mutate({ idTec, cuerpo: { salida: null, hasta: null, quitar: null, ...cambio } }, {
      onSuccess: () => {
        // Quitada la de hoy, la hora vuelve a la normal: si no, «Guardar» ofrecería marcarla otra vez.
        if (cambio.quitar?.includes(vista.hoy)) setSalida(normal)
        avisar({ texto: aviso, tipo: 'ok' })
        onGuardado()
        if (cerrar) onCerrar()
      },
      onError: (e) => setError(mensajeError(e)),
    })
  }

  function guardar() {
    const cuerpo = modo === 'hasta' && hasta ? { salida, hasta } : { salida }
    const aviso = plan.poner.length
      ? `Guardado: hasta las ${horaCorta(salida)} el ${plan.poner.map(fechaCorta).join(', ')}`
      : 'Guardado: vuelve a su salida normal'
    enviar(cuerpo, aviso, true)
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="w-[92px] font-bold text-azul-medio max-md:w-full">Sale a las</span>
        <div className="w-[150px] max-md:w-full">
          <ComboNavy aria-label="Sale a las" ancho="full" valor={salida} opciones={opcionesHora(entrada, normal, marcadaAlAbrir)}
            onChange={setSalida} textoVacio="—" />
        </div>
        <span className="text-[12px] text-azul-gris">
          = {formatearHoras(horas(entrada, salida))} h hoy (normal: {formatearHoras(horas(entrada, normal))} h)
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="w-[92px] font-bold text-azul-medio max-md:w-full">Para</span>
        <div role="group" aria-label="Para" className="inline-flex overflow-hidden rounded border border-azul-gris max-md:flex max-md:w-full">
          {([['Solo hoy', 'hoy'], ['Hasta el…', 'hasta']] as const).map(([texto, m]) => (
            <button key={m} type="button" aria-pressed={modo === m} disabled={m === 'hasta' && !porDefecto} onClick={() => setModo(m)}
              className={cn('px-3.5 py-1.5 text-[13px] font-semibold max-md:flex-1 disabled:opacity-45',
                modo === m ? 'bg-azul-noche text-white' : 'bg-white text-azul-medio')}>
              {texto}
            </button>
          ))}
        </div>
        {modo === 'hasta' && (
          <div className="w-[150px] max-md:w-full">
            <ComboNavy aria-label="Hasta el día" ancho="full" valor={hasta} opciones={diasHasta} onChange={setHasta} textoVacio="—" />
          </div>
        )}
      </div>
      <div className="rounded-lg bg-fondo-gestion px-3 py-2 text-[12.5px] text-azul-medio">
        {lineasResumen(plan, salida).map((l) => (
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
                    onClick={() => enviar({ quitar: [m.fecha] }, `Quitado: ${fechaCorta(m.fecha)}`, false)}
                    className="size-7 rounded text-azul-gris hover:bg-[#fdecea] hover:text-texto-error max-md:size-11">✕</button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => setConfirmar(true)} className="self-start text-[12px] text-texto-error underline">
              Quitar todos
            </button>
          </>
        )}
      </section>
      <DialogFooter className="gap-2.5">
        <Button variant="outline" onClick={onCerrar}>Cancelar</Button>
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
