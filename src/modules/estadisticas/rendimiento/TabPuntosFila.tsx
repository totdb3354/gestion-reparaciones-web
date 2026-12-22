import { useState } from 'react'
import { ReglaNegocioError } from '@/shared/api/errors'
import { formatear } from '@/shared/lib/fechas'
import { Button } from '@/shared/ui/button'
import { useGuardarPuntos, useTablaPuntos } from './api'
import { Calculadora } from './Calculadora'
import { textoCambio, type Pendientes } from './cambios'
import { CeldaValor } from './CeldaValor'
import { DialogoConfirmarCambios } from './DialogoConfirmarCambios'

const AVISO = 'Se recalculan el nivel y el objetivo de este mes de todos los técnicos.'
const TH = 'px-3 py-2 text-left text-[11px] font-semibold text-azul-gris'
const TD = 'px-3 py-2 text-left text-[13px] text-azul-medio'

/** Pestaña «Puntos por fila» (spec 2026-12-17 §10 y 2026-12-22 §8): la tabla de puntos de cada tarea (las calibrables las
 *  mide el ERP cada mes; glass, marco y láser los iguala; batería es la referencia; abrir, cerrar y revisión, a mano), las
 *  reglas de combinación, la calculadora y el registro de cambios. Los cambios quedan pendientes hasta «Guardar cambios» y
 *  su confirmación. */
export function TabPuntosFila() {
  const { data } = useTablaPuntos()
  const guardar = useGuardarPuntos()
  const [pendientes, setPendientes] = useState<Pendientes>({})
  const [confirmando, setConfirmando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!data) return <p className="text-[13px] text-azul-gris">Cargando…</p>

  const cambiar = (clave: string, original: number, v: number | null) =>
    setPendientes((p) => {
      const resto = { ...p }
      delete resto[clave]
      return v !== null && v === original ? resto : { ...resto, [clave]: v }
    })

  const lineas = Object.entries(pendientes).map(([clave, nuevo]) => {
    const fila = data.filas.find((f) => f.clave === clave)
    if (fila) return textoCambio(fila.nombre, fila.puntos, fila.aMano, nuevo, fila.puntosErp, fila.medible)
    const regla = data.reglas.find((r) => r.clave === clave)
    return textoCambio(regla?.nombre ?? clave, regla?.valor ?? 0, false, nuevo, null, false)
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
          <h2 className="text-[14px] font-bold text-azul-medio">Puntos por fila</h2>
          <div className="flex gap-2">
            <Button variant="outline" disabled={!hayCambios} onClick={() => setPendientes({})} className="h-auto rounded px-3 py-1.5 text-[12px]">Descartar</Button>
            <Button disabled={!hayCambios} onClick={() => setConfirmando(true)} className="h-auto rounded bg-azul-noche px-4 py-1.5 text-[12px] font-bold text-crema hover:bg-azul-noche-hover disabled:opacity-50">
              Guardar cambios
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table aria-label="Puntos por fila" className="w-full border-collapse">
            <thead>
              <tr>
                <th className={`${TH} sticky left-0 bg-superficie`}>Tarea</th>
                <th className={TH}>Puntos</th>
                <th className={TH}>Medido</th>
                <th className={TH}>Principal</th>
                <th className={TH}>Cómo la reconoce el ERP</th>
              </tr>
            </thead>
            <tbody>
              {data.filas.map((f) => (
                <tr key={f.clave} className="border-t border-borde-input">
                  <td className={`${TD} sticky left-0 bg-superficie font-semibold`}>{f.nombre}</td>
                  <td className={TD}>
                    <CeldaValor nombre={f.nombre} valor={f.puntos} erp={f.puntosErp} aMano={f.aMano} medible={f.medible} pendiente={pendientes[f.clave]} onCambio={(v) => cambiar(f.clave, f.puntos, v)} />
                  </td>
                  {/* «Medido» lo escribe el servidor (spec 2026-12-22 §8): en el móvil se parte en líneas con su ancho mínimo */}
                  <td className={`${TD} whitespace-normal text-azul-gris max-md:min-w-56`}>{f.medido}</td>
                  <td className={TD}>{f.principal ? '✓' : ''}</td>
                  <td className={`${TD} text-azul-gris max-md:min-w-64`}>{f.reconoce}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl bg-superficie p-3 shadow-sm md:p-4">
        <h2 className="mb-2 text-[14px] font-bold text-azul-medio">Reglas de combinación</h2>
        <div className="overflow-x-auto">
          <table aria-label="Reglas" className="w-full border-collapse">
            <thead>
              <tr>
                <th className={`${TH} sticky left-0 bg-superficie`}>Regla</th>
                <th className={TH}>Valor</th>
                <th className={TH}>Explicación</th>
              </tr>
            </thead>
            <tbody>
              {data.reglas.map((r) => (
                <tr key={r.clave} className="border-t border-borde-input">
                  <td className={`${TD} sticky left-0 bg-superficie font-semibold`}>{r.nombre}</td>
                  <td className={TD}>
                    <CeldaValor nombre={r.nombre} valor={r.valor} erp={null} aMano={false} medible={false} pendiente={pendientes[r.clave]} onCambio={(v) => cambiar(r.clave, r.valor, v)} />
                  </td>
                  <td className={`${TD} text-azul-gris`}>{r.explicacion}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Calculadora tareas={data.filas} />
        <div className="rounded-xl bg-superficie p-3 shadow-sm md:p-4">
          <h2 className="mb-2 text-[14px] font-bold text-azul-medio">Últimos cambios</h2>
          {data.registro.length === 0 ? (
            <p className="text-[12px] text-azul-gris">Sin cambios todavía.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {data.registro.map((c, i) => (
                <li key={`${c.fecha}-${i}`} className="flex flex-wrap gap-x-2 text-[12px] text-azul-medio">
                  <span className="text-azul-gris">{formatear(c.fecha, 'dd/MM HH:mm')}</span>
                  <span className="font-semibold">{c.usuario ?? 'ERP'}</span>
                  <span>{c.detalle}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <DialogoConfirmarCambios abierto={confirmando} lineas={lineas} aviso={AVISO} guardando={guardar.isPending} error={error} onConfirmar={confirmar} onCancelar={cerrar} />
    </>
  )
}
