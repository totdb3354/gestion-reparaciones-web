import { useState } from 'react'
import type { FilaPuntosVista } from '@/shared/api/client'
import { useCalcular } from './api'
import { fmt } from './formato'

/** Calculadora de piezas de un mismo teléfono: se pulsan las piezas y sale cada línea con el total, con la tabla guardada
 *  (no con los cambios sin guardar). */
export function Calculadora({ tareas }: { tareas: FilaPuntosVista[] }) {
  const [claves, setClaves] = useState<string[]>([])
  const calcular = useCalcular()
  const nombre = (c: string) => tareas.find((t) => t.clave === c)?.nombre ?? c

  function cambiar(nuevas: string[]) {
    setClaves(nuevas)
    if (nuevas.length > 0) calcular.mutate(nuevas)
  }

  const resultado = claves.length > 0 ? calcular.data : undefined
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-superficie p-3 shadow-sm md:p-4">
      <h2 className="text-[14px] font-bold text-azul-medio">Calculadora</h2>
      <div className="flex flex-wrap gap-1.5">
        {tareas.map((t) => (
          <button
            key={t.clave}
            type="button"
            onClick={() => cambiar([...claves, t.clave])}
            className="rounded-full border border-borde-input px-2.5 py-1 text-[12px] text-azul-medio hover:bg-fondo-gestion"
          >
            {t.nombre}
          </button>
        ))}
      </div>
      {claves.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {claves.map((c, i) => (
            <span key={`${c}-${i}`} className="inline-flex items-center gap-1 rounded bg-fondo-gestion px-2 py-0.5 text-[12px] text-azul-medio">
              {nombre(c)}
              <button type="button" aria-label={`Quitar ${nombre(c)} de la lista`} onClick={() => cambiar(claves.filter((_, j) => j !== i))} className="font-bold text-azul-gris">×</button>
            </span>
          ))}
          <button type="button" onClick={() => cambiar([])} className="text-[12px] font-semibold text-azul-gris underline">Vaciar</button>
        </div>
      )}
      {resultado && (
        <div className="flex flex-col gap-0.5">
          {resultado.lineas.map((l, i) => (
            <p key={`${l.clave}-${i}`} className="text-[12px] text-azul-medio">{`${l.nombre} ${fmt(l.base)} → ${fmt(l.puntos)}`}</p>
          ))}
          <p className="text-[13px] font-bold text-azul-medio">{`Total ${fmt(resultado.total)}`}</p>
        </div>
      )}
      {calcular.isError && claves.length > 0 && <p role="alert" className="text-[12px] text-texto-error">No se ha podido calcular.</p>}
      <p className="text-[11px] text-azul-gris">Las piezas de un mismo teléfono, con la tabla guardada (no con los cambios sin guardar).</p>
    </div>
  )
}
