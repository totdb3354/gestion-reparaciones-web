import { useState } from 'react'
import { ReglaNegocioError } from '@/shared/api/errors'
import { Button } from '@/shared/ui/button'
import { useEstimacion, useGuardarEstimacion } from './api'
import { textoCambio, type Pendientes } from './cambios'
import { CeldaValor } from './CeldaValor'
import { DialogoConfirmarCambios } from './DialogoConfirmarCambios'

const AVISO = 'Cambia la barra de arriba del panel desde ya.'
const TH = 'px-3 py-2 text-left text-[11px] font-semibold text-azul-gris'
const TD = 'px-3 py-2 text-left text-[13px] text-azul-medio'

/** Tarjeta «Estimación por asignación» de la pestaña «Puntos»: lo que se espera de cada asignación abierta mientras no tiene filas. */
export function TabEstimacion() {
  const { data } = useEstimacion()
  const guardar = useGuardarEstimacion()
  const [pendientes, setPendientes] = useState<Pendientes>({})
  const [confirmando, setConfirmando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!data) return <p className="text-[13px] text-azul-gris">Cargando…</p>

  const cambiar = (tipo: string, original: number, v: number | null) =>
    setPendientes((p) => {
      const resto = { ...p }
      delete resto[tipo]
      return v !== null && v === original ? resto : { ...resto, [tipo]: v }
    })

  const lineas = Object.entries(pendientes).map(([tipo, nuevo]) => {
    const f = data.find((x) => x.tipo === tipo)
    return textoCambio(f?.nombre ?? tipo, f?.puntos ?? 0, f?.aMano ?? false, nuevo, f?.puntosErp ?? null)
  })
  const hayCambios = lineas.length > 0

  function cerrar() {
    setConfirmando(false)
    setError(null)
  }
  function confirmar() {
    setError(null)
    guardar.mutate(
      Object.entries(pendientes).map(([clave, puntos]) => ({ clave, puntos })),
      {
        onSuccess: () => { setPendientes({}); cerrar() },
        onError: (e) => setError(e instanceof ReglaNegocioError ? e.message : 'No se han podido guardar los cambios.'),
      },
    )
  }

  return (
    <>
      <div className="rounded-xl bg-superficie p-3 shadow-sm md:p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[14px] font-bold text-azul-medio">Estimación por asignación</h2>
          <div className="flex gap-2">
            <Button variant="outline" disabled={!hayCambios} onClick={() => setPendientes({})} className="h-auto rounded px-3 py-1.5 text-[12px]">Descartar</Button>
            <Button disabled={!hayCambios} onClick={() => setConfirmando(true)} className="h-auto rounded bg-azul-noche px-4 py-1.5 text-[12px] font-bold text-crema hover:bg-azul-noche-hover disabled:opacity-50">
              Guardar cambios
            </Button>
          </div>
        </div>
        <p className="mb-2 text-[12px] text-azul-gris">
          Lo que se espera de cada asignación abierta mientras no tiene filas: la media real de los últimos 6 meses, recalculada cada noche.
        </p>
        <div className="overflow-x-auto">
          <table aria-label="Estimación por asignación" className="w-full border-collapse">
            <thead>
              <tr>
                <th className={`${TH} sticky left-0 bg-superficie`}>Tipo</th>
                <th className={TH}>Puntos por asignación</th>
                <th className={TH}>Asignaciones medidas</th>
              </tr>
            </thead>
            <tbody>
              {data.map((f) => (
                <tr key={f.tipo} className="border-t border-borde-input">
                  <td className={`${TD} sticky left-0 bg-superficie font-semibold`}>{f.nombre}</td>
                  <td className={TD}>
                    <CeldaValor nombre={f.nombre} valor={f.puntos} erp={f.puntosErp} aMano={f.aMano} medible pendiente={pendientes[f.tipo]} onCambio={(v) => cambiar(f.tipo, f.puntos, v)} />
                  </td>
                  <td className={`${TD} whitespace-nowrap text-azul-gris`}>
                    {f.casos == null || f.casos < 30 ? 'pocas para calcular' : `${f.casos} asignaciones`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <DialogoConfirmarCambios abierto={confirmando} lineas={lineas} aviso={AVISO} guardando={guardar.isPending} error={error} onConfirmar={confirmar} onCancelar={cerrar} />
    </>
  )
}
