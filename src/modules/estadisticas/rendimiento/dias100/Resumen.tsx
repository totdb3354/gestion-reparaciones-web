import { Fragment, useState } from 'react'
import type { Dias100, FilaDias100 } from '@/shared/api/client'
import { useEsMovil } from '@/shared/lib/movil'
import { ariaOrden, CabeceraOrden } from '@/shared/ui/CabeceraOrden'
import { ComboNavy } from '@/shared/ui/ComboNavy'
import { Desglose } from './Desglose'
import { columnas, conDatos, dias, dm, fechasTramo, ordenar, siguienteOrden, textoRacha, type Columna, type IdColumna, type Orden } from './dias100'

const CELDA = 'px-3 py-2 text-right align-top text-[13px] whitespace-nowrap tabular-nums text-azul-medio'

/** La llamita de la racha: encendida si está en curso; si no, solo el contorno. */
function Llamita({ viva }: { viva: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={viva ? 'd100-llama d100-llama-viva -my-0.5 self-center' : 'd100-llama -my-0.5 self-center'}>
      <path d="M12 1.5c.6 4 6.8 7 6.8 13.2A6.8 6.8 0 0 1 12 22a6.8 6.8 0 0 1-6.8-7.3c0-2.6 1.3-4.3 2.4-5.6.2 1.6.9 2.6 1.9 3C9.3 8.3 10 4.5 12 1.5Z" />
      {viva && <path d="M12.2 12c.4 2.2 3 3.2 3 6a3.2 3.2 0 0 1-6.4 0c0-2.4 2.6-3.2 3.4-6Z" />}
    </svg>
  )
}

/** Lo que enseña cada columna de un técnico: la cifra y, debajo, su detalle. Null: sin dato. */
type Cifra = { dato: string; debajo?: string; llama?: boolean } | null

const cuenta = (c: { al100: number; medidos: number }): Cifra =>
  c.medidos > 0 ? { dato: `${c.al100} de ${c.medidos}`, debajo: `${Math.round((100 * c.al100) / c.medidos)} %` } : null

function cifra(t: FilaDias100, id: IdColumna): Cifra {
  switch (id) {
    case 'nombre': return null
    case 'racha': return conDatos(t) ? { dato: dias(t.racha?.dias ?? 0), debajo: textoRacha(t), llama: t.racha !== null } : null
    case 'record': return t.mejorRacha && { dato: dias(t.mejorRacha.dias), debajo: t.mejorRacha.corte === null ? 'en curso' : fechasTramo(t.mejorRacha) }
    case 'mes': return cuenta(t.esteMes)
    case 'anterior': return cuenta(t.mesAnterior)
    case 'media': return t.mediaMes === null ? null : { dato: `${t.mediaMes} %` }
    case 'mejor': return t.mejorDia && { dato: `${t.mejorDia.pct} %`, debajo: dm(t.mejorDia.fecha) }
  }
}

function Dato({ c }: { c: NonNullable<Cifra> }) {
  if (c.llama === undefined) return <span className="font-semibold">{c.dato}</span>
  return <span className="inline-flex items-baseline gap-1 font-semibold"><Llamita viva={c.llama} />{c.dato}</span>
}

type PropsVista = { datos: Dias100; cols: Columna[]; filas: FilaDias100[]; orden: Orden; abiertos: ReadonlySet<number>; onAbrir: (idTec: number) => void; onOrden: (o: Orden) => void }

function Tabla({ datos, cols, filas, orden, abiertos, onAbrir, onOrden }: PropsVista) {
  const grupo = (titulo: string) => (
    <th scope="colgroup" colSpan={2} className="px-3 pb-1 text-center text-[11px] font-semibold text-azul-medio">
      <span className="block border-b border-borde-input pb-1">{titulo}</span>
    </th>
  )
  return (
    <div className="overflow-x-auto [container-type:inline-size]">
      <table aria-label="Resumen por técnico" className="w-full border-collapse">
        <thead>
          <tr>
            <td className="sticky left-0 bg-superficie" />
            {grupo('Racha')}
            {grupo('Días al 100 %')}
            {grupo('Porcentaje del día')}
          </tr>
          <tr>
            {cols.map((c) => {
              const dir = orden?.col === c.id ? orden.dir : null
              const siguiente = siguienteOrden(orden, c.id)
              return (
                <th key={c.id} scope="col" aria-sort={ariaOrden(dir)}
                  className={`px-3 py-1.5 align-bottom text-[11px] font-semibold whitespace-nowrap text-azul-gris ${c.id === 'nombre' ? 'sticky left-0 bg-superficie text-left' : 'text-right'}`}>
                  <CabeceraOrden direccion={dir} siguiente={siguiente?.dir ?? null} nombre={c.largo} onClick={() => onOrden(siguiente)}>{c.titulo}</CabeceraOrden>
                  {c.debajo && <span className="block font-normal">{c.debajo}</span>}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {filas.map((t) => {
            const abierto = abiertos.has(t.idTec)
            return (
              <Fragment key={t.idTec}>
                <tr className="border-t border-borde-input">
                  <td className="sticky left-0 bg-superficie px-3 py-2 text-left align-top">
                    <button type="button" aria-expanded={abierto} onClick={() => onAbrir(t.idTec)} className="text-left text-[13px] font-semibold whitespace-nowrap text-azul-medio">
                      <span aria-hidden="true" className="inline-block w-4 text-[11px]">{abierto ? '▼' : '▶'}</span>{t.nombre}
                    </button>
                    {!t.conObjetivo && <span className="block text-[11px] whitespace-nowrap text-azul-gris">sin objetivo todavía</span>}
                  </td>
                  {cols.slice(1).map((c) => {
                    const v = cifra(t, c.id)
                    return (
                      <td key={c.id} className={CELDA}>
                        {v ? <Dato c={v} /> : <span className="text-azul-gris">—</span>}
                        {v?.debajo && <span className="block text-[11px] text-azul-gris">{v.debajo}</span>}
                      </td>
                    )
                  })}
                </tr>
                {abierto && (
                  <tr className="border-t border-borde-input bg-fondo-gestion">
                    <td colSpan={cols.length} className="px-4 pt-3 pb-4">
                      {/* Del ancho de lo que se ve, no del de la tabla, y quieto al desplazarla. */}
                      <div className="sticky left-4 w-[calc(100cqw-32px)]"><Desglose t={t} datos={datos} /></div>
                    </td>
                  </tr>
                )}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Tarjetas({ datos, cols, filas, orden, abiertos, onAbrir, onOrden }: PropsVista) {
  return (
    <>
      <div className="mb-2 flex items-center gap-2 text-[13px] text-azul-medio">
        <span aria-hidden="true" className="shrink-0">Ordenar por</span>
        <div className="min-w-0 flex-1">
          <ComboNavy
            aria-label="Ordenar por"
            ancho="full"
            grande
            textoVacio="Elegir"
            // Desde el escritorio puede venir un orden que aquí no está (de menor a mayor o de la Z a la A).
            valor={orden === null ? 'nombre' : orden.dir === 'desc' && orden.col !== 'nombre' ? orden.col : null}
            opciones={cols.map((c) => ({ valor: c.id, etiqueta: c.id === 'nombre' ? 'Técnico, de la A a la Z' : `${c.largo}, de más a menos`, etiquetaBoton: c.largo }))}
            onChange={(v) => onOrden(v === 'nombre' ? null : { col: v as IdColumna, dir: 'desc' })}
          />
        </div>
      </div>
      {filas.map((t) => {
        const abierto = abiertos.has(t.idTec)
        return (
          <article key={t.idTec} aria-label={t.nombre} className="border-t border-borde-input py-2 text-azul-medio">
            <button type="button" aria-expanded={abierto} onClick={() => onAbrir(t.idTec)} className="flex min-h-11 w-full items-center text-left text-[14px] font-semibold">
              <span aria-hidden="true" className="w-5 shrink-0 text-[11px]">{abierto ? '▼' : '▶'}</span>{t.nombre}
            </button>
            {!t.conObjetivo && <p className="text-[11px] text-azul-gris">sin objetivo todavía</p>}
            {conDatos(t) && (
              <dl className="grid grid-cols-2 gap-x-3 gap-y-2 pb-1">
                {cols.slice(1).map((c) => {
                  const v = cifra(t, c.id)
                  return (
                    <div key={c.id} className="min-w-0">
                      <dt className="text-[11px] text-azul-gris">{c.largo}</dt>
                      <dd className="text-[13px] tabular-nums">
                        {v ? <Dato c={v} /> : '—'}
                        {v?.debajo && <span className="text-[11px] text-azul-gris">{' '}{v.debajo}</span>}
                      </dd>
                    </div>
                  )
                })}
              </dl>
            )}
            {abierto && <div className="mt-1 rounded-[10px] bg-fondo-gestion p-2"><Desglose t={t} datos={datos} /></div>}
          </article>
        )
      })}
    </>
  )
}

/** Resumen por técnico de «Días al 100 %» (spec 2026-12-29-progreso-tecnicos §7): tabla que se ordena por cada columna y se despliega; en
 *  el móvil, una tarjeta por técnico. */
export function Resumen({ datos }: { datos: Dias100 }) {
  const movil = useEsMovil()
  const [orden, setOrden] = useState<Orden>(null)
  const [abiertos, setAbiertos] = useState<ReadonlySet<number>>(new Set())
  const cols = columnas(datos)
  const alternar = (idTec: number) => setAbiertos((antes) => {
    const nuevo = new Set(antes)
    if (!nuevo.delete(idTec)) nuevo.add(idTec)
    return nuevo
  })
  const vista: PropsVista = { datos, cols, filas: ordenar(datos.tecnicos, cols, orden), orden, abiertos, onAbrir: alternar, onOrden: setOrden }
  return (
    <section className="rounded-xl bg-superficie p-3 shadow-sm md:p-4">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3">
        <h2 className="text-[14px] font-bold text-azul-medio">Resumen por técnico</h2>
        {datos.desde === null && <span className="text-[12px] text-azul-gris">Se llenará a partir de mañana</span>}
      </div>
      {movil ? <Tarjetas {...vista} /> : <Tabla {...vista} />}
    </section>
  )
}
