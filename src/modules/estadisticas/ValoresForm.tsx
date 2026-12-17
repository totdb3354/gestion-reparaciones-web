import { useMemo, useState } from 'react'
import { esErrorGestionadoGlobalmente, mensajeDeError } from '@/shared/api/errors'
import { BotonPrimario, BotonSecundario } from '@/shared/ui/Botones'
import { avisar } from '@/shared/ui/avisos'
import { useGuardarValores, useValores } from './api'
import { ErrorCarga, Vacio } from './piezas'
import { CLAVES_VALORES, ejemplos, fmtValor, leerNumero, mismoValor, NOMBRES_COMBINACION, NOMBRES_TAREAS } from './valores'

const textosDe = (v: Record<string, number>) => Object.fromEntries(Object.entries(v).map(([k, n]) => [k, fmtValor(n)]))
const nombre = (k: string) => NOMBRES_TAREAS.find(([c]) => c === k)?.[1] ?? NOMBRES_COMBINACION.find(([c]) => c === k)?.[1] ?? k

/** «Cuánto vale cada trabajo» (spec §4.5 punto 4): sustituye al ⚙ Valores del cliente de escritorio. Al guardar, el
 *  servidor lo apunta en el Log y rehace la foto con todo el histórico. */
export function ValoresForm() {
  const { data, isError, refetch } = useValores()
  const guardados = useMemo(() => Object.fromEntries((data ?? []).map((v) => [v.clave, v.puntos])), [data])
  if (!data) {
    return isError
      ? <ErrorCarga onReintentar={() => void refetch()}>No se pudieron cargar los valores. Vuelve a intentarlo en un momento.</ErrorCarga>
      : <Vacio>Cargando…</Vacio>
  }
  if (!CLAVES_VALORES.every((k) => k in guardados)) return <Vacio>El servidor no ha devuelto todos los valores de puntos.</Vacio>
  return <Formulario guardados={guardados} />
}

function Formulario({ guardados }: { guardados: Record<string, number> }) {
  const guardar = useGuardarValores()
  const [textos, setTextos] = useState(() => textosDe(guardados))
  // Si los valores guardados cambian (otra recarga), el formulario vuelve a enseñar lo que hay guardado.
  const [vistos, setVistos] = useState(guardados)
  if (vistos !== guardados) { setVistos(guardados); setTextos(textosDe(guardados)) }

  const leidos = Object.fromEntries(CLAVES_VALORES.map((k) => [k, leerNumero(textos[k] ?? '')]))
  const malos = CLAVES_VALORES.filter((k) => leidos[k] == null)
  const cambios = CLAVES_VALORES.filter((k) => { const v = leidos[k]; return v != null && !mismoValor(v, guardados[k]) })
  const ej = malos.length ? null : ejemplos(leidos as Record<string, number>)
  const que = malos.length ? 'Hay un valor no válido (de 0 a 99,99).' : cambios.length
    ? `${cambios.length} cambio${cambios.length === 1 ? '' : 's'} sin guardar: ${cambios.map((k) => `${nombre(k)} ${fmtValor(guardados[k])} → ${fmtValor(leidos[k] ?? 0)}`).join('; ')}.`
    : 'Sin cambios.'
  // Un corte de conexión ya lo cuenta el aviso general (sin repetirlo aquí); el resto, el 422 del servidor incluido, va debajo.
  const errorGuardar = guardar.isError && !esErrorGestionadoGlobalmente(guardar.error) ? mensajeDeError(guardar.error) : null
  const enCurso = guardar.isPending

  const editar = (k: string, texto: string) => { guardar.reset(); setTextos((t) => ({ ...t, [k]: texto })) }
  const deshacer = () => { guardar.reset(); setTextos(textosDe(guardados)) }

  function enviar() {
    if (enCurso || malos.length || !cambios.length) return
    const cuerpo = cambios.map((k) => ({ clave: k, puntos: leidos[k] ?? 0 }))
    guardar.mutate(cuerpo, {
      // Lo que enseña el formulario es lo que ha guardado el servidor (a 3 decimales), no lo que se escribió.
      onSuccess: () => {
        setTextos((t) => ({ ...t, ...Object.fromEntries(cuerpo.map(({ clave, puntos }) => [clave, fmtValor(puntos)])) }))
        avisar({ texto: 'Guardado y en el Log. Estadísticas recalculadas.', tipo: 'ok' })
      },
    })
  }

  const campo = ([k, n, nota]: [string, string, string?]) => (
    <div key={k} className="grid grid-cols-[1fr_76px] items-center gap-2.5">
      <label htmlFor={`valor-${k}`} className="text-[12.5px]">{n}{nota && <small className="block text-[11px] text-azul-gris">{nota}</small>}</label>
      <input id={`valor-${k}`} inputMode="decimal" autoComplete="off" value={textos[k] ?? ''} onChange={(e) => editar(k, e.target.value)}
        aria-invalid={leidos[k] == null}
        className={`h-[30px] w-full rounded-md border px-2 text-right text-[13px] ${leidos[k] == null ? 'border-[#b42318] bg-[#fde3e1]' : cambios.includes(k) ? 'border-[#1d4ed8] bg-[#eef4ff]' : 'border-borde-input'}`} />
    </div>
  )

  return (
    <form className="flex flex-col gap-2.5" onSubmit={(e) => { e.preventDefault(); enviar() }}>
      <fieldset disabled={enCurso} className="m-0 grid min-w-0 grid-cols-2 gap-3.5 border-0 p-0 max-md:grid-cols-1">
        <div role="group" aria-label="Puntos por tarea" className="flex flex-col gap-1.5 rounded-xl border border-borde-input bg-white px-3.5 py-3">
          <h3 className="mb-1 text-[13px] font-bold text-azul-medio">Puntos por tarea</h3>
          {NOMBRES_TAREAS.map(campo)}
        </div>
        <div role="group" aria-label="Varias tareas en el mismo teléfono" className="flex flex-col gap-1.5 rounded-xl border border-borde-input bg-white px-3.5 py-3">
          <h3 className="mb-1 text-[13px] font-bold text-azul-medio">Cuando hay varias tareas en el mismo teléfono</h3>
          {NOMBRES_COMBINACION.map(campo)}
          {ej && (
            <p className="mt-1.5 text-xs leading-relaxed text-azul-gris">
              Ejemplos con los valores de ahora: batería + pantalla = <b>{fmtValor(ej.bateriaPantalla)}</b> · chasis + batería ={' '}
              <b data-testid="ejemplo-chasis-bateria">{fmtValor(ej.chasisBateria)}</b> · chasis + pantalla + lavado + altavoz + botonera = <b>{fmtValor(ej.chasisPantallaTresOtros)}</b>.
            </p>
          )}
        </div>
      </fieldset>
      {errorGuardar && <div role="alert" className="rounded-lg bg-[#fde3e1] px-3 py-2 text-[12.5px] text-[#b42318]">No se han guardado los valores: {errorGuardar}</div>}
      <div className="flex flex-wrap items-center justify-end gap-2.5">
        <span className="mr-auto text-xs text-azul-gris max-md:w-full" aria-live="polite">{que}</span>
        <BotonSecundario type="button" disabled={enCurso || (!cambios.length && !malos.length)} onClick={deshacer}>Deshacer</BotonSecundario>
        <BotonPrimario type="submit" disabled={enCurso || !cambios.length || malos.length > 0}>Guardar y recalcular</BotonPrimario>
      </div>
    </form>
  )
}
