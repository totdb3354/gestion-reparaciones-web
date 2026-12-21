import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Agrupacion } from './api'
import { datosLineas } from './datosLineas'
import { fmt } from './formato'

const COLORES = ['#1d4ed8', '#0f766e', '#a15c07', '#7c3aed', '#be185d', '#475569', '#65a30d', '#0891b2']

/** Parte la serie en tramos seguidos: un null es un hueco (sin dato), nunca un 0, y la línea se corta ahí. */
function tramos(valores: (number | null)[]): { i: number; v: number }[][] {
  const res: { i: number; v: number }[][] = []
  let actual: { i: number; v: number }[] = []
  valores.forEach((v, i) => {
    if (v == null || Number.isNaN(v)) {
      if (actual.length) res.push(actual)
      actual = []
    } else actual.push({ i, v })
  })
  if (actual.length) res.push(actual)
  return res
}

/** Puntos por jornada de las 8 últimas semanas en pequeño (tendencia de Equipo). Los huecos cortan la línea. */
export function Chispa({ valores }: { valores: (number | null)[] }) {
  const con = valores.filter((x): x is number => x != null && !Number.isNaN(x))
  if (con.length < 2) return <span>–</span>
  const mn = Math.min(...con), mx = Math.max(...con), r = mx - mn || 1
  const x = (i: number) => (i / Math.max(valores.length - 1, 1)) * 76 + 2
  const y = (v: number) => 20 - ((v - mn) / r) * 16
  const etiqueta = valores.map((v) => (v == null ? 'sin dato' : fmt(v))).join(', ')
  return (
    <svg viewBox="0 0 80 22" className="inline-block h-[22px] w-20 align-middle max-md:w-16" role="img" aria-label={`Tendencia: ${etiqueta}`}>
      {tramos(valores).map((t, k) => t.length === 1
        ? <circle key={k} cx={x(t[0].i).toFixed(1)} cy={y(t[0].v).toFixed(1)} r={1.4} fill="var(--est-ink)" />
        : <polyline key={k} points={t.map((p) => `${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')} fill="none" stroke="var(--est-ink)" strokeWidth={1.2} />)}
    </svg>
  )
}

/** Líneas por técnico. Sin `connectNulls`: un hueco (null) deja la línea cortada, no se une ni vale 0. */
export function Lineas({ etiquetas, series, alto = 220, formatoEje }: { etiquetas: string[]; series: { nombre: string; valores: (number | null)[] }[]; alto?: number; formatoEje?: (etiqueta: string) => string }) {
  if (!etiquetas.length || !series.length) return <p className="rounded-lg bg-(--est-panel) p-[18px] text-(--est-slate)">Sin datos</p>
  const datos = datosLineas(etiquetas, series)
  return (
    <div className="max-w-[780px]" style={{ height: alto }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={datos} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
          <CartesianGrid stroke="var(--est-rule)" vertical={false} />
          <XAxis dataKey="etiqueta" tick={{ fontSize: 10, fill: 'var(--est-slate)' }} {...(formatoEje ? { tickFormatter: formatoEje, interval: 0 } : {})} />
          <YAxis tick={{ fontSize: 10, fill: 'var(--est-slate)' }} width={36} tickFormatter={(v: number) => fmt(v, 1)} />
          <Tooltip formatter={(v) => (typeof v === 'number' ? fmt(v, 2) : 'sin dato')} />
          <Legend wrapperStyle={{ fontSize: 13, color: 'var(--est-slate)' }} />
          {series.map((s, i) => (
            <Line key={i} type="monotone" dataKey={`s${i}`} name={s.nombre} stroke={COLORES[i % COLORES.length]} strokeWidth={2} dot={{ r: 2 }} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function SelectorAgrupacion({ valor, onCambio }: { valor: Agrupacion; onCambio: (a: Agrupacion) => void }) {
  return (
    <label className="inline-flex items-center gap-2 text-sm font-semibold text-(--est-slate)">
      Agrupar por
      <select className="min-h-9 rounded-md border border-(--est-rule) bg-(--est-panel) px-2 font-normal text-(--est-ink)" value={valor} onChange={(e) => onCambio(e.target.value as Agrupacion)}>
        <option value="semana">Semanas</option>
        <option value="bloque">Bloques de 2 semanas</option>
        <option value="mes">Meses</option>
      </select>
    </label>
  )
}
