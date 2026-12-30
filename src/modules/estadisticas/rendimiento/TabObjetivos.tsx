import { useEffect, useState } from 'react'
import { ReglaNegocioError } from '@/shared/api/errors'
import type { ObjetivosRendimiento } from '@/shared/api/client'
import { Button } from '@/shared/ui/button'
import { useGuardarObjetivos, useObjetivos, usePreviaObjetivos } from './api'
import { DialogoConfirmarCambios } from './DialogoConfirmarCambios'
import { ETIQUETA_GRUPO, fmt } from './formato'

type Campo = keyof ObjetivosRendimiento
type Texto = Record<Campo, string>

const CAMPOS: { id: Campo; etiqueta: string; corto: string }[] = [
  { id: 'pesoMedia', etiqueta: 'Peso de la media de los mejores tramos (%)', corto: 'Peso de la media de los mejores tramos' },
  { id: 'pesoMejor', etiqueta: 'Peso de la referencia del mejor (%)', corto: 'Peso de la referencia del mejor' },
  { id: 'minObjetivo', etiqueta: 'Jornadas seguidas del mejor tramo', corto: 'Jornadas seguidas del mejor tramo' },
  { id: 'minEquipo', etiqueta: 'Jornadas mínimas para contar en el equipo', corto: 'Jornadas mínimas para contar en el equipo' },
]
const AVISO = 'Se aplica el día 1 del mes que viene.'
const TH = 'px-3 py-2 text-left text-[11px] font-semibold text-azul-gris'
const TD = 'px-3 py-2 text-left text-[13px] text-azul-medio'

const num = (n: number) => fmt(n, Number.isInteger(n) ? 0 : 1)
const aTexto = (o: ObjetivosRendimiento): Texto => ({
  pesoMedia: String(o.pesoMedia), pesoMejor: String(o.pesoMejor), minEquipo: String(o.minEquipo), minObjetivo: String(o.minObjetivo),
})
/** «1,5» o «1.5» → número; vacío o basura → NaN. */
const leerNumero = (t: string) => (t.trim() === '' ? NaN : Number(t.trim().replace(',', '.')))

/** Los mismos límites que el servidor (spec 2026-12-23-objetivo-por-racha §6). */
function validar(t: Texto): { valores: ObjetivosRendimiento | null; error: string | null } {
  const v = { pesoMedia: leerNumero(t.pesoMedia), pesoMejor: leerNumero(t.pesoMejor), minEquipo: leerNumero(t.minEquipo), minObjetivo: leerNumero(t.minObjetivo) }
  if (!(v.pesoMedia >= 0 && v.pesoMedia <= 100 && v.pesoMejor >= 0 && v.pesoMejor <= 100)) return { valores: null, error: 'Los pesos van de 0 a 100.' }
  if (Math.round(v.pesoMedia) + Math.round(v.pesoMejor) >= 100) return { valores: null, error: 'Los dos pesos juntos tienen que sumar menos de 100.' }
  if (!(v.minObjetivo >= 5 && v.minObjetivo <= 120)) return { valores: null, error: 'Las jornadas del mejor tramo van de 5 a 120.' }
  if (!(v.minEquipo >= 1 && v.minEquipo <= 250)) return { valores: null, error: 'Las jornadas mínimas para contar en el equipo van de 1 a 250.' }
  return { valores: v, error: null }
}

/** Pestaña «Objetivos»: pesos y mínimos del objetivo mensual, con vista previa de lo que cambiaría. */
export function TabObjetivos() {
  const { data, isError } = useObjetivos()
  const guardar = useGuardarObjetivos()
  const previa = usePreviaObjetivos()
  const [texto, setTexto] = useState<Texto | null>(null)
  const [confirmando, setConfirmando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const actual = texto ?? (data ? aTexto(data) : null)
  const { valores, error: errorCampo } = actual ? validar(actual) : { valores: null, error: null }
  const distinto = !!(valores && data && CAMPOS.some((c) => valores[c.id] !== data[c.id]))
  const clave = distinto && valores ? JSON.stringify(valores) : null

  const { mutate: pedirPrevia, reset: olvidarPrevia } = previa
  useEffect(() => {
    if (!clave) { olvidarPrevia(); return }
    const t = setTimeout(() => pedirPrevia(JSON.parse(clave) as ObjetivosRendimiento), 300)
    return () => clearTimeout(t)
  }, [clave, pedirPrevia, olvidarPrevia])

  // Como en Técnicos: si la lectura falla y no hay nada que enseñar, el aviso en vez de «Cargando…» para siempre.
  if (!data || !actual) {
    return isError
      ? <p role="alert" className="text-[13px] text-texto-error">No se pudieron cargar los objetivos.</p>
      : <p className="text-[13px] text-azul-gris">Cargando…</p>
  }

  const cambiar = (id: Campo, v: string) => setTexto({ ...actual, [id]: v })
  const lineas = valores ? CAMPOS.filter((c) => valores[c.id] !== data[c.id]).map((c) => `${c.corto}: ${num(data[c.id])} → ${num(valores[c.id])}`) : []

  function cerrar() { setConfirmando(false); setError(null) }
  function confirmar() {
    if (!valores) return
    setError(null)
    guardar.mutate(valores, {
      onSuccess: () => { setTexto(null); cerrar() },
      onError: (e) => setError(e instanceof ReglaNegocioError ? e.message : 'No se han podido guardar los cambios.'),
    })
  }

  const filas = previa.data ?? []
  const errorPrevia = previa.error ? (previa.error instanceof ReglaNegocioError ? previa.error.message : 'No se ha podido calcular la vista previa.') : null

  return (
    <>
      <div className="flex flex-col gap-3 rounded-xl bg-superficie p-3 text-[13px] text-azul-medio shadow-sm md:p-4">
        <p>Cada día 1 se calcula el objetivo del mes de cada técnico con lo que ha hecho en el último año (desde el 06/07/2026 mientras no haya un año de datos), solo en su horario:</p>
        <ul className="list-disc pl-5">
          <li><b>Nivel</b>: puntos ÷ jornadas de 8 h del año. Es la base del objetivo y el rojo de los colores; el 100 % del panel de carga es su objetivo (quien no lo tiene, su nivel).</li>
          <li><b>Mejor tramo</b>: {`su mejor media de ${num(data.minObjetivo)} jornadas seguidas del año (los días que no trabaja no la cortan). Con menos de ${num(data.minObjetivo)} jornadas no tiene mejor tramo ni objetivo.`}</li>
          <li><b>Mejor semana</b>: su semana de lunes a domingo con más puntos por jornada del año, con 4 días trabajados o más.</li>
          <li><b>Referencia</b> = (mejor semana del mejor + mejor tramo del mejor) ÷ 2, o su mejor tramo si no tiene semana válida o su semana queda por debajo. El mejor es el que tiene el mejor tramo más alto entre los que cuentan en el equipo.</li>
        </ul>
        <p className="font-semibold">
          {`objetivo = mejor tramo + ${num(data.pesoMedia)} % × (media de los mejores tramos − mejor tramo) + ${num(data.pesoMejor)} % × (referencia − mejor tramo), cada parte solo si es positiva`}
        </p>
        <p className="text-azul-gris">
          {`Con ${num(data.minEquipo)} jornadas en el año cuenta en la media, el mejor y la mediana del equipo, así un nuevo no rebaja la media. Los dos pesos juntos, menos de 100: así a quien hace más siempre se le pide más.`}
        </p>
        <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
          {CAMPOS.map((c) => (
            <label key={c.id} className="flex flex-col gap-1 text-[12px] font-semibold text-azul-gris">
              {c.etiqueta}
              <input
                inputMode="numeric"
                value={actual[c.id]}
                onChange={(e) => cambiar(c.id, e.target.value)}
                className="w-full rounded-lg border border-borde-input bg-superficie px-2.5 py-1.5 text-[13px] font-normal text-azul-medio md:w-56"
              />
            </label>
          ))}
          <div className="flex gap-2">
            <Button variant="outline" disabled={texto === null} onClick={() => setTexto(null)} className="h-auto rounded px-3 py-1.5 text-[12px]">Descartar</Button>
            <Button disabled={!valores || !distinto} onClick={() => setConfirmando(true)} className="h-auto rounded bg-azul-noche px-4 py-1.5 text-[12px] font-bold text-crema hover:bg-azul-noche-hover disabled:opacity-50">
              Guardar
            </Button>
          </div>
        </div>
        <p role="alert" className="min-h-4 text-[12px] font-semibold text-texto-error">{errorCampo ?? errorPrevia ?? ''}</p>
        {filas.length > 0 && (
          <div className="overflow-x-auto">
            <table aria-label="Vista previa de objetivos" className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={TH}>Técnico</th>
                  <th className={TH}>Grupo</th>
                  <th className={TH}>Nivel</th>
                  <th className={TH}>Mejor tramo</th>
                  <th className={TH}>Mejor semana</th>
                  <th className={TH}>Objetivo de este mes</th>
                  <th className={TH}>Objetivo con estos valores</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.idTec} className="border-t border-borde-input">
                    <td className={`${TD} font-semibold`}>
                      {f.nombre}
                      {f.usaMediana && <span className="ml-1.5 text-[11px] font-normal text-azul-gris">usa la mediana</span>}
                    </td>
                    <td className={TD}>{ETIQUETA_GRUPO[f.papel] ?? f.papel}</td>
                    <td className={TD}>{fmt(f.nivel)}</td>
                    <td className={TD}>{fmt(f.racha)}</td>
                    <td className={TD}>{fmt(f.semana)}</td>
                    <td className={TD}>{fmt(f.objetivoActual)}</td>
                    <td className={`${TD} whitespace-nowrap font-semibold`}>
                      {f.objetivoActual != null && f.objetivoNuevo != null ? `${fmt(f.objetivoActual)} → ${fmt(f.objetivoNuevo)}` : fmt(f.objetivoNuevo)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <DialogoConfirmarCambios abierto={confirmando} lineas={lineas} aviso={AVISO} guardando={guardar.isPending} error={error} onConfirmar={confirmar} onCancelar={cerrar} />
    </>
  )
}
