import { useRef, useState } from 'react'
import type { CalendarioAusencias, UsuarioVista } from '@/shared/api/client'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import {
  ddmm, diaSemana, fechaLarga, mesDe, motivoHoy, nombreMes, puedeHoyNoViene, resumenPendiente, semanasDelMes, sumarMes, textoTramo,
} from './ausencias'
import { useAusencias, useCambiarAusencias } from './api'
import { mensajeInline } from './errores'
import { CORTO_DIA } from './horario'
import { MSG_ERROR_AUSENCIAS } from './textos'

const NOTA = 'Días enteros que no viene (vacaciones, baja, no se presenta). Ese día sale como «Ausente» en el panel, el reparto automático de glass no le da nada y no cuenta como jornada en su nivel.'
const MSG_GUARDADO = 'Guardado. El panel y el reparto de glass ya lo tienen en cuenta.'
const MSG_ERROR_CARGA = 'No se pudieron cargar los días.'

/** Colores del prototipo (2026-12-18-ausencias-prototipo.html): ausencia y rayado de los días que no se pueden marcar. */
const AUSENCIA = 'border-[#f4b48c] bg-[#fde4d3] text-[#9a3412]'
const RAYADO = 'bg-[repeating-linear-gradient(135deg,#f4f6fa_0_6px,#eceff4_6px_12px)]'
const BOTON_SEC = 'h-auto rounded-lg border-[#b8c2d3] bg-white px-3.5 py-2 text-[13px] font-semibold text-azul-medio shadow-none hover:bg-white disabled:opacity-45'
const BOTON_PRI = 'h-auto rounded-3xl bg-azul-noche px-5 py-2 text-[13px] font-bold text-crema hover:bg-azul-noche-hover disabled:opacity-45'

type Props = { usuario: UsuarioVista; hoy: string; onPendiente: (hay: boolean) => void }
type Pendiente = { marcar: ReadonlySet<string>; quitar: ReadonlySet<string> }
const SIN_PENDIENTE: Pendiente = { marcar: new Set(), quitar: new Set() }

const alternar = (s: ReadonlySet<string>, d: string) => {
  const n = new Set(s)
  if (!n.delete(d)) n.add(d)
  return n
}
const sin = (s: ReadonlySet<string>, quitar: readonly string[]) => new Set([...s].filter((d) => !quitar.includes(d)))

/**
 * «Días que no viene» de un técnico (carga por puntos, spec 2026-12-17 §17; prototipo aprobado el 18/12). Se marcan y quitan
 * día a día a mano, sin rango con Mayúsculas ni campos «desde/hasta», y se guardan con «Guardar». «Hoy no viene» guarda hoy
 * al momento. Festivos y días sin horario no se pueden pulsar; un día con reparaciones avisa y no se marca (el servidor lo
 * comprueba también). Lo pendiente son fechas, no meses: se queda al cambiar de mes.
 */
export function DiasNoViene({ usuario, hoy, onPendiente }: Props) {
  const [mes, setMes] = useState(() => mesDe(hoy))
  const [pend, setPend] = useState<Pendiente>(SIN_PENDIENTE)
  // Lo pendiente de ahora para cuando vuelve un guardado: mientras tanto se pueden seguir pulsando días.
  const pendRef = useRef<Pendiente>(SIN_PENDIENTE)
  const [aviso, setAviso] = useState<string | null>(null)
  const [hecho, setHecho] = useState<string | null>(null)
  const consultaHoy = useAusencias(usuario.idUsu, mesDe(hoy))
  const consulta = useAusencias(usuario.idUsu, mes)
  const cambiar = useCambiarAusencias()
  const calHoy = consultaHoy.data
  const cal = consulta.data
  const hay = pend.marcar.size + pend.quitar.size > 0

  function poner(p: Pendiente) {
    pendRef.current = p
    setPend(p)
    onPendiente(p.marcar.size + p.quitar.size > 0)
  }

  function pulsar(d: string, c: CalendarioAusencias) {
    setHecho(null)
    const marcado = c.ausencias.includes(d)
    const trabajo = c.trabajados.find((t) => t.fecha === d)
    if (trabajo && !marcado) {
      setAviso(`Ya ha registrado una reparación el ${ddmm(d)} a las ${trabajo.primera}: ese día sí vino.`)
      return
    }
    setAviso(null)
    poner(marcado ? { ...pend, quitar: alternar(pend.quitar, d) } : { ...pend, marcar: alternar(pend.marcar, d) })
  }

  function descartar() {
    setAviso(null)
    poner(SIN_PENDIENTE)
  }

  /** Guardado: sale de lo pendiente lo que se ha guardado (lo pulsado mientras tanto se queda). */
  function guardado(marcar: string[], quitar: string[]) {
    const actual = pendRef.current
    poner({ marcar: sin(actual.marcar, marcar), quitar: sin(actual.quitar, quitar) })
  }

  function guardar() {
    setAviso(null)
    setHecho(null)
    const marcar = [...pend.marcar].sort()
    const quitar = [...pend.quitar].sort()
    cambiar.mutate({ idUsu: usuario.idUsu, marcar, quitar }, {
      onSuccess: () => { guardado(marcar, quitar); setHecho(MSG_GUARDADO) },
      onError: (e) => setAviso(mensajeInline(e, MSG_ERROR_AUSENCIAS, [404, 409, 422])),
    })
  }

  function hoyNoViene() {
    setAviso(null)
    setHecho(null)
    cambiar.mutate({ idUsu: usuario.idUsu, marcar: [hoy], quitar: [] }, {
      onSuccess: () => {
        guardado([hoy], [])
        setHecho(`${usuario.nombre} no viene hoy: sale del reparto de glass y en el panel como «Ausente».`)
      },
      onError: (e) => setAviso(mensajeInline(e, MSG_ERROR_AUSENCIAS, [404, 409, 422])),
    })
  }

  const tramos = cal?.tramos ?? calHoy?.tramos ?? []

  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-lg bg-fondo-gestion p-2.5 text-[12px] text-azul-gris">{NOTA}</p>

      <div className="flex flex-wrap items-center gap-2.5 rounded-lg bg-fondo-gestion px-2.5 py-2">
        {calHoy ? (
          <>
            <Button variant="outline" className={BOTON_SEC} disabled={!puedeHoyNoViene(calHoy, hoy) || cambiar.isPending} onClick={hoyNoViene}>
              Hoy no viene
            </Button>
            <span className="min-w-0 flex-1 text-[12px] text-azul-gris">{motivoHoy(calHoy, hoy)}</span>
          </>
        ) : (
          <span className="py-2 text-[12px] text-azul-gris">{consultaHoy.isError ? MSG_ERROR_CARGA : 'Cargando…'}</span>
        )}
      </div>

      <div className="flex items-center justify-between">
        <Button variant="outline" aria-label="Mes anterior" className={cn(BOTON_SEC, 'px-3 py-1.5')} onClick={() => setMes((m) => sumarMes(m, -1))}>‹</Button>
        <b className="text-[14px] text-azul-medio">{nombreMes(mes)}</b>
        <Button variant="outline" aria-label="Mes siguiente" className={cn(BOTON_SEC, 'px-3 py-1.5')} onClick={() => setMes((m) => sumarMes(m, 1))}>›</Button>
      </div>

      {cal ? (
        <div aria-label="Calendario" className="grid grid-cols-7 gap-1 select-none">
          {CORTO_DIA.map((d) => (
            <span key={d} aria-hidden className="py-0.5 text-center text-[11px] font-bold text-azul-gris">{d}</span>
          ))}
          {semanasDelMes(mes).flat().map((d, i) => (d === null
            ? <span key={`hueco-${i}`} aria-hidden />
            : <Dia key={d} fecha={d} cal={cal} pend={pend} hoy={hoy} onPulsar={() => pulsar(d, cal)} />))}
        </div>
      ) : (
        <p className="flex min-h-[280px] items-center justify-center text-[12px] text-azul-gris">{consulta.isError ? MSG_ERROR_CARGA : 'Cargando…'}</p>
      )}

      <div className="flex flex-wrap gap-x-3.5 gap-y-1.5 text-[11px] text-azul-gris">
        <span><i className={cn('mr-1 inline-block size-3 rounded-[3px] border align-[-2px]', AUSENCIA)} />No viene</span>
        <span><i className="mr-1 inline-block size-3 rounded-[3px] border-2 border-dashed border-[#9a3412] align-[-2px]" />Sin guardar</span>
        <span><i className={cn('mr-1 inline-block size-3 rounded-[3px] border border-borde-input align-[-2px]', RAYADO)} />Festivo o sin horario</span>
        <span className="text-[#2E7D32]">● trabajó (registró reparaciones)</span>
      </div>

      {/* Las dos líneas en un solo hueco: vacías no ocupan nada (y siguen montadas para que el lector de pantalla las lea). */}
      <div className="flex flex-col">
        <p role="alert" className={cn('rounded-lg text-[12px] font-semibold text-texto-error', aviso && 'bg-red-50 px-2.5 py-2')}>{aviso ?? ''}</p>
        <p role="status" className={cn('rounded-lg text-[12px] font-semibold text-[#2E7D32]', hecho && 'bg-[#e7f6ea] px-2.5 py-2')}>{hecho ?? ''}</p>
      </div>

      <h4 className="text-[12px] font-bold uppercase tracking-wide text-azul-gris">Días marcados</h4>
      {tramos.length === 0 ? (
        <p className="text-[12px] text-azul-gris">Ninguno</p>
      ) : (
        <ul aria-label="Días marcados" className="flex flex-col overflow-hidden rounded-lg border border-borde-input">
          {[...tramos].reverse().map((t) => {
            const [rango, ...resto] = textoTramo(t, hoy).split(' · ')
            const pasado = t.hasta < hoy
            return (
              <li key={t.desde} className={cn('flex justify-between gap-2.5 border-t border-borde-input px-3 py-[7px] text-[12.5px] first:border-t-0', pasado && 'bg-fondo-gestion')}>
                <b className={pasado ? 'font-semibold text-azul-gris' : 'text-azul-medio'}>{rango}</b>
                <span className="sr-only"> · </span>
                <span className="text-azul-gris">{resto.join(' · ')}</span>
              </li>
            )
          })}
        </ul>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2.5">
        <span className="mr-auto text-[12px] text-azul-gris">{resumenPendiente(pend.marcar, pend.quitar)}</span>
        <Button variant="outline" className={BOTON_SEC} disabled={!hay} onClick={descartar}>Descartar</Button>
        <Button className={BOTON_PRI} disabled={!hay || cambiar.isPending} onClick={guardar}>Guardar</Button>
      </div>
    </div>
  )
}

type PropsDia = { fecha: string; cal: CalendarioAusencias; pend: Pendiente; hoy: string; onPulsar: () => void }

/** Un día de la rejilla. Rayado y sin pulsar si es festivo o no trabaja; si no, marcado, pendiente o con la hora de su
 *  primera reparación. Hoy, con contorno. */
function Dia({ fecha, cal, pend, hoy, onPulsar }: PropsDia) {
  const festivo = cal.festivos.includes(fecha)
  const sinHorario = cal.sinHorario.includes(fecha)
  const bloqueado = festivo || sinHorario
  const trabajo = cal.trabajados.find((t) => t.fecha === fecha)
  const marcado = cal.ausencias.includes(fecha)
  let estado = ''
  let texto = ''
  let clase = ''
  if (bloqueado) {
    estado = festivo ? 'festivo' : 'sin horario'
    texto = festivo ? 'festivo' : diaSemana(fecha) >= 5 ? '' : 'sin horario'
    clase = cn(RAYADO, 'cursor-default text-[#a0aab9] hover:bg-transparent')
  } else if (pend.marcar.has(fecha)) {
    estado = 'no viene (sin guardar)'
    texto = 'no viene'
    clase = 'border-2 border-dashed border-[#9a3412] bg-[#fde4d3] text-[#9a3412] hover:bg-[#fde4d3]'
  } else if (pend.quitar.has(fecha)) {
    estado = 'quitar (sin guardar)'
    texto = 'quitar'
    clase = 'border-2 border-dashed border-azul-gris bg-white text-azul-gris line-through hover:bg-white'
  } else if (marcado) {
    estado = 'no viene'
    texto = 'no viene'
    clase = cn(AUSENCIA, 'hover:bg-[#fde4d3]')
  } else if (trabajo) {
    estado = `trabajó a las ${trabajo.primera}`
    texto = `● ${trabajo.primera}`
  }
  const esHoy = fecha === hoy
  const etiqueta = [fechaLarga(fecha), esHoy && 'hoy', estado].filter(Boolean).join(', ')
  return (
    <button
      type="button"
      aria-label={etiqueta}
      disabled={bloqueado}
      onClick={onPulsar}
      className={cn(
        'flex h-11 min-w-0 flex-col items-center justify-center gap-px rounded-lg border border-borde-input bg-white p-0 text-[13px] font-semibold text-azul-medio hover:bg-[#EAF1FF]',
        clase,
        esHoy && 'outline-2 outline-offset-1 outline-azul-noche',
      )}
    >
      {Number(fecha.slice(8, 10))}
      {texto && (
        <small className={cn('text-[9.5px] leading-none font-semibold', trabajo && !clase ? 'text-[#2E7D32]' : clase ? 'text-current' : 'text-texto-sub')}>
          {texto}
        </small>
      )}
    </button>
  )
}
