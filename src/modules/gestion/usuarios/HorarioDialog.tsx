import { useEffect, useRef, useState } from 'react'
import type { PeriodoHorario, UsuarioVista } from '@/shared/api/client'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { useAusencias, useBorrarPeriodo, useGuardarPeriodo, usePeriodosHorario } from './api'
import { mesDe } from './ausencias'
import { DiasNoViene } from './DiasNoViene'
import { mensajeInline } from './errores'
import {
  FRANJA_FIN_DE_SEMANA, HORARIO_TALLER, HORAS_SEMANA_TALLER, NOMBRES_DIA, diaAntes, diasDeApi, diasParaApi, errorHorario,
  fmtFecha, fmtHoras, horasDia, horasSemana, hoyIso, periodoEn, resumenDias, type DiasEditor,
} from './horario'

const MSG_ERROR_HORARIO = 'No se pudo guardar el horario.'
const NOTA_TALLER = 'Horario del taller: L–M 8:30–18:00 (9 h), X–J 8:30–17:00 (8 h), V 8:30–14:30 (6 h). 40 h a la semana. Si el taller cambia de horario, este técnico cambia con él.'
const NOTA_COMIDA = 'Las horas del día son salida − entrada; si pasan de 6 h se resta media hora de comida.'
const BOTON_SEC = 'h-auto rounded border-azul-gris bg-crema px-4 py-2 text-[12px] text-azul-gris shadow-none hover:bg-crema hover:text-azul-gris'
const BOTON_PRI = 'h-auto rounded bg-azul-noche px-5 py-2 text-[12px] font-bold text-crema hover:bg-azul-noche-hover disabled:opacity-50'

type Props = { usuario: UsuarioVista | null; onCerrar: () => void; hoy?: string }
type Editor = { desde: string; propio: boolean; dias: DiasEditor }
type Hoja = 'horario' | 'dias'

/** La ventana del reloj ⏱ de un técnico (1.11.0; carga por puntos, spec 2026-12-17 §12.3 y §17, prototipo del 18/12). Arriba,
 *  el interruptor «⏱ Horario» / «📅 Días que no viene» (con los días marcados de hoy en adelante). Las dos hojas están montadas
 *  y la que no se ve va con `hidden`: lo pendiente no se pierde al cambiar de hoja. Cerrar con días sin guardar pregunta. */
export function HorarioDialog({ usuario, onCerrar, hoy }: Props) {
  if (usuario === null) return null
  return <Ventana key={usuario.idUsu} usuario={usuario} onCerrar={onCerrar} hoy={hoy ?? hoyIso()} />
}

function Ventana({ usuario, onCerrar, hoy }: { usuario: UsuarioVista; onCerrar: () => void; hoy: string }) {
  const [hoja, setHoja] = useState<Hoja>('horario')
  const [pendiente, setPendiente] = useState(false)
  const [preguntar, setPreguntar] = useState(false)
  // La misma consulta que la hoja «Días que no viene» abre de primeras: una sola petición.
  const desdeHoy = useAusencias(usuario.idUsu, mesDe(hoy)).data?.desdeHoy ?? 0

  function pedirCerrar() {
    if (pendiente) setPreguntar(true)
    else onCerrar()
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o) pedirCerrar() }}>
      <DialogContent className="max-h-[calc(100vh-24px)] max-w-[min(560px,calc(100%-2rem))] gap-3.5 overflow-y-auto p-6 max-md:h-dvh max-md:max-h-none max-md:w-screen max-md:max-w-none max-md:rounded-none max-md:p-4">
        <DialogHeader>
          <DialogTitle className="text-[16px] font-bold text-azul-medio max-sm:px-12 sm:max-md:pr-12">{usuario.nombre}</DialogTitle>
          <DialogDescription className="text-[12px] text-azul-gris">
            {`${usuario.nombreUsuario} · se usa para su carga de trabajo, el reparto automático de glass y las estadísticas`}
          </DialogDescription>
        </DialogHeader>

        {/* En el móvil la ventana es una rejilla de alto fijo y, con overflow-hidden, su fila se queda corta: alto mínimo de 44 px. */}
        <div role="group" aria-label="Qué ver" className="flex min-h-fit overflow-hidden max-md:min-h-11 rounded-lg border border-[#b8c2d3]">
          {([['horario', '⏱', 'Horario'], ['dias', '📅', 'Días que no viene']] as const).map(([clave, icono, texto]) => {
            const activa = hoja === clave
            return (
              <button key={clave} type="button" aria-pressed={activa} onClick={() => setHoja(clave)}
                className={cn('flex-1 px-3.5 py-2 text-[13px] font-semibold', activa ? 'bg-azul-noche text-white' : 'bg-white text-azul-medio')}>
                <span aria-hidden>{icono}</span>{` ${texto}`}
                {clave === 'dias' && desdeHoy > 0 && (
                  <span className={cn('ml-1.5 inline-block rounded-full px-[7px] text-[11px] text-[#9a3412]', activa ? 'bg-white' : 'bg-[#fde4d3]')}>{desdeHoy}</span>
                )}
              </button>
            )
          })}
        </div>

        <div hidden={hoja !== 'horario'} className="flex flex-col gap-3.5">
          <HojaHorario usuario={usuario} hoy={hoy} />
        </div>
        <div hidden={hoja !== 'dias'}>
          <DiasNoViene usuario={usuario} hoy={hoy} onPendiente={setPendiente} />
        </div>

        <DialogFooter className="gap-2.5">
          <Button variant="outline" className={BOTON_SEC} onClick={pedirCerrar}>Cerrar</Button>
        </DialogFooter>
      </DialogContent>
      <ConfirmDialog
        abierto={preguntar}
        titulo="Días sin guardar"
        descripcion="Hay días sin guardar. ¿Cerrar y descartarlos?"
        textoAccion="Cerrar sin guardar"
        textoCancelar="Seguir aquí"
        onConfirmar={() => { setPreguntar(false); onCerrar() }}
        onCancelar={() => setPreguntar(false)}
      />
    </Dialog>
  )
}

const copia = (d: DiasEditor): DiasEditor => d.map((f) => (f ? { ...f } : null))
const diasDePeriodo = (p: PeriodoHorario | null): DiasEditor | null => (p && !p.taller ? diasDeApi(p.dias) : null)

/** Editor «desde hoy» con lo que vale hoy en esos periodos (taller si no hay ninguno propio). */
function editorDesde(periodos: PeriodoHorario[], hoy: string): Editor {
  const propios = diasDePeriodo(periodoEn(periodos, hoy))
  return { desde: hoy, propio: propios !== null, dias: copia(propios ?? HORARIO_TALLER) }
}

/** Hoja «Horario» (1.11.0, prototipo aprobado el 15/12, sin cambios): arriba el editor de un periodo («desde» + como el
 *  taller o horario propio), abajo los periodos con Editar y Borrar. Cada guardado o borrado se aplica al momento. */
function HojaHorario({ usuario, hoy }: { usuario: UsuarioVista; hoy: string }) {
  const [ed, setEd] = useState<Editor>(() => {
    const propios = usuario.horarioDias ? diasDeApi(usuario.horarioDias) : null
    return { desde: hoy, propio: propios !== null, dias: copia(propios ?? HORARIO_TALLER) }
  })
  const [aBorrar, setABorrar] = useState<string | null>(null)
  const [errorServidor, setErrorServidor] = useState<string | null>(null)
  const consulta = usePeriodosHorario(usuario.idUsu)
  const guardar = useGuardarPeriodo()
  const borrar = useBorrarPeriodo()
  const periodos = consulta.data ?? []
  const periodosRef = useRef(periodos)
  useEffect(() => { periodosRef.current = periodos })

  const existente = periodos.find((p) => p.desde === ed.desde) ?? null
  const error = errorHorario(ed)
  const comparar = existente ?? (ed.desde ? periodoEn(periodos, diaAntes(ed.desde)) : null)
  const igual = error === null && JSON.stringify(ed.propio ? diasParaApi(ed.dias) : null)
    === JSON.stringify(diasDePeriodo(comparar) ? diasParaApi(diasDePeriodo(comparar)!) : null)
  const aviso = igual ? (existente ? 'No has cambiado nada.' : 'Es el mismo horario que ya tiene ese día.') : null

  function cambiar(cambio: Partial<Editor>) {
    setErrorServidor(null)
    setEd((e) => ({ ...e, ...cambio }))
  }
  function cambiarDia(i: number, f: DiasEditor[number]) {
    setErrorServidor(null)
    setEd((e) => ({ ...e, dias: e.dias.map((d, k) => (k === i ? f : d)) }))
  }
  function editar(p: PeriodoHorario) {
    setABorrar(null)
    cambiar({ desde: p.desde, propio: !p.taller, dias: copia(diasDePeriodo(p) ?? HORARIO_TALLER) })
  }
  function onGuardar() {
    setErrorServidor(null)
    guardar.mutate(
      { idUsu: usuario.idUsu, desde: ed.desde, taller: !ed.propio, dias: ed.propio ? diasParaApi(ed.dias) : null },
      {
        onSuccess: (nuevos) => { setABorrar(null); setEd(editorDesde(nuevos, hoy)) },
        onError: (e) => setErrorServidor(mensajeInline(e, MSG_ERROR_HORARIO, [404, 409, 422])),
      },
    )
  }
  function onBorrar(p: PeriodoHorario) {
    if (aBorrar !== p.desde) { setABorrar(p.desde); return }
    setABorrar(null)
    borrar.mutate({ idUsu: usuario.idUsu, desde: p.desde }, {
      onSuccess: () => { setABorrar(null); setErrorServidor(null); setEd(editorDesde(periodosRef.current.filter((x) => x.desde !== p.desde), hoy)) },
      onError: (e) => setErrorServidor(mensajeInline(e, MSG_ERROR_HORARIO, [404])),
    })
  }

  const vigente = periodoEn(periodos, hoy)
  const ordenados = [...periodos].sort((a, b) => b.desde.localeCompare(a.desde))
  const lineaRoja = errorServidor ?? error

  return (
    <>
      <section aria-label="Editor del periodo" className="flex flex-col gap-2.5 rounded-lg border border-borde-input p-3">
        <h4 className="text-[12px] font-bold uppercase tracking-wide text-azul-gris">
          {existente ? `Editando el periodo desde el ${fmtFecha(existente.desde)}` : 'Nuevo periodo'}
        </h4>
        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="horario-desde" className="font-bold text-azul-medio">Desde</label>
          <input id="horario-desde" type="date" value={ed.desde} onChange={(e) => cambiar({ desde: e.target.value })}
            className="h-8 rounded border border-borde-input px-2 text-[13px]" />
          <span className="text-[12px] text-azul-gris">
            {!ed.desde ? '' : existente ? 'Guardar sustituye este periodo.' : `El horario de antes vale hasta el ${fmtFecha(diaAntes(ed.desde))}.`}
          </span>
        </div>
        <div role="group" aria-label="Tipo de horario" className="inline-flex self-start overflow-hidden rounded border border-azul-gris">
          {([['Como el taller', false], ['Horario propio', true]] as const).map(([texto, propio]) => (
            <button key={texto} type="button" aria-pressed={ed.propio === propio} onClick={() => cambiar({ propio })}
              className={cn('px-3.5 py-1.5 text-[13px] font-semibold', ed.propio === propio ? 'bg-azul-noche text-white' : 'bg-white text-azul-medio')}>
              {texto}
            </button>
          ))}
        </div>
        {!ed.propio && <p className="rounded-lg bg-fondo-gestion p-2.5 text-[12px] text-azul-gris">{NOTA_TALLER}</p>}
        {ed.propio && (
          <>
            <div role="group" aria-label="Días de la semana" className="flex flex-col overflow-hidden rounded-lg border border-borde-input">
              {ed.dias.map((f, i) => {
                const nombre = NOMBRES_DIA[i].toLowerCase()
                const malo = f !== null && horasDia(f) === 0
                return (
                  <div key={i} role="group" aria-label={NOMBRES_DIA[i]} className={cn('grid grid-cols-[110px_1fr_56px] items-center gap-2.5 border-t border-borde-input px-3 py-1.5 first:border-t-0 max-md:grid-cols-[1fr_auto]', !f && 'bg-fondo-gestion')}>
                    <label className="inline-flex items-center gap-2 font-semibold">
                      <input type="checkbox" checked={f !== null} aria-label={`Trabaja el ${nombre}`}
                        onChange={(e) => cambiarDia(i, e.target.checked ? { ...(HORARIO_TALLER[i] ?? FRANJA_FIN_DE_SEMANA) } : null)} />
                      {NOMBRES_DIA[i]}
                    </label>
                    {f ? (
                      <span className="flex flex-wrap items-center gap-1.5 max-md:col-span-2 max-md:row-start-2">
                        <input type="time" step={900} value={f.entrada} aria-label={`Entrada del ${nombre}`}
                          onChange={(e) => cambiarDia(i, { ...f, entrada: e.target.value || f.entrada })}
                          className="h-[30px] rounded border border-borde-input px-1.5 text-[13px]" />
                        a
                        <input type="time" step={900} value={f.salida} aria-label={`Salida del ${nombre}`}
                          onChange={(e) => cambiarDia(i, { ...f, salida: e.target.value || f.salida })}
                          className={cn('h-[30px] rounded border px-1.5 text-[13px]', malo ? 'border-texto-error bg-red-50' : 'border-borde-input')} />
                      </span>
                    ) : (
                      <span className="text-[12px] text-azul-gris max-md:col-span-2 max-md:row-start-2">No trabaja</span>
                    )}
                    <span className="text-right font-bold text-azul-medio max-md:col-start-2 max-md:row-start-1">
                      {f ? (malo ? '—' : fmtHoras(horasDia(f))) : '0 h'}
                    </span>
                  </div>
                )
              })}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <span className="text-[12px] text-azul-gris">
                Semana: <b className="text-[13px] text-azul-medio">{fmtHoras(horasSemana(ed.dias))}</b>{` · taller ${HORAS_SEMANA_TALLER} h`}
              </span>
            </div>
            <p className="rounded-lg bg-fondo-gestion p-2.5 text-[12px] text-azul-gris">{NOTA_COMIDA}</p>
          </>
        )}
        <p role="alert" className="min-h-4 text-[12px] font-semibold text-texto-error">{lineaRoja ?? ''}</p>
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <span className="mr-auto text-[12px] text-azul-gris">{lineaRoja ? '' : (aviso ?? '')}</span>
          {existente && <Button variant="outline" className={BOTON_SEC} onClick={() => { setABorrar(null); setEd(editorDesde(periodos, hoy)) }}>Nuevo periodo</Button>}
          <Button className={BOTON_PRI} disabled={error !== null || igual || guardar.isPending || consulta.isPending} onClick={onGuardar}>Guardar periodo</Button>
        </div>
      </section>

      <h4 className="text-[12px] font-bold uppercase tracking-wide text-azul-gris">Periodos</h4>
      {ordenados.length === 0 ? (
        <p className="text-[12px] text-azul-gris">{consulta.isPending ? 'Cargando…' : 'Ninguno: usa el horario del taller desde siempre.'}</p>
      ) : (
        <ul className="flex flex-col overflow-hidden rounded-lg border border-borde-input">
          {ordenados.map((p) => {
            const esHoy = vigente?.desde === p.desde
            const fecha = fmtFecha(p.desde)
            const dias = diasDePeriodo(p)
            return (
              <li key={p.desde} className={cn('grid grid-cols-[1fr_auto] items-center gap-x-2.5 gap-y-1 border-t border-borde-input px-3 py-2 first:border-t-0', esHoy && 'bg-emerald-50', p.desde === ed.desde && 'outline-2 -outline-offset-2 outline-teal-700')}>
                <span className="font-bold text-azul-medio">
                  {`Desde el ${fecha} ${p.hasta ? `hasta el ${fmtFecha(p.hasta)}` : 'en adelante'}`}
                  {esHoy && <span className="ml-1.5 rounded-full bg-teal-100 px-1.5 text-[10.5px] text-teal-700">hoy</span>}
                  {p.desde > hoy && <span className="ml-1.5 rounded-full bg-pill-aviso-bg px-1.5 text-[10.5px] text-pill-aviso-text">futuro</span>}
                </span>
                <span className="col-start-1 text-[12px] text-azul-gris">
                  {dias ? `${resumenDias(dias)} · ${fmtHoras(horasSemana(dias))}/semana` : `Como el taller · ${HORAS_SEMANA_TALLER} h/semana`}
                </span>
                <span className="col-start-2 row-span-2 row-start-1 flex gap-1.5 max-md:col-span-2 max-md:col-start-1 max-md:row-span-1 max-md:row-start-3">
                  <Button variant="outline" className={cn(BOTON_SEC, 'px-2.5 py-1')} aria-label={`Editar el periodo desde el ${fecha}`} onClick={() => editar(p)}>Editar</Button>
                  <Button variant="outline" aria-label={`Borrar el periodo desde el ${fecha}`} disabled={borrar.isPending} onClick={() => onBorrar(p)}
                    className={cn('h-auto rounded px-2.5 py-1 text-[12px] shadow-none', aBorrar === p.desde ? 'bg-texto-error text-white hover:bg-texto-error' : 'border-red-200 bg-white text-texto-error hover:bg-white')}>
                    {aBorrar === p.desde ? '¿Borrar?' : 'Borrar'}
                  </Button>
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
