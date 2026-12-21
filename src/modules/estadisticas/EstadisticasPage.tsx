import { Link, NavLink, useParams, useSearchParams } from 'react-router'
import { cn } from '@/shared/lib/utils'
import { usePeriodos, type Agrupacion } from './api'
import { BotonSecundario } from '@/shared/ui/Botones'
import { RedirigirADia } from './rutas'
import { PestanaDia } from './PestanaDia'
import { PestanaEquipo } from './PestanaEquipo'
import { PestanaMetodo } from './PestanaMetodo'
import { PestanaProductividad } from './PestanaProductividad'
import { CLASE_BOTON_LNK } from './piezas'
import '@fontsource-variable/archivo'
import './estadisticas.css'

const PESTANAS = [
  { id: 'dia', nombre: 'Hoy / Ayer' }, { id: 'equipo', nombre: 'Equipo' },
  { id: 'productividad', nombre: 'Productividad' }, { id: 'metodo', nombre: 'Datos y método' },
] as const
type IdPestana = (typeof PESTANAS)[number]['id']
const CLASE_SELECT = 'min-h-10 w-[390px] max-w-full truncate rounded-md border border-(--est-rule) bg-(--est-panel) px-3 py-2 max-md:w-full'
const GRUPOS_PERIODO: [string, string][] = [['ult7', 'Últimos 7 días'], ['semana', 'Semanas'], ['bloque', 'Bloques de 2 semanas'], ['mes', 'Meses'], ['ult6m', '6 meses']]

/** Estadísticas › Rendimiento (1.15.0, spec §4 y §9), con el aspecto de la herramienta «Calidad del taller» (prototipo del
 *  19/12/2026): el nombre, el periodo a la izquierda y las pestañas subrayadas, fijos arriba al bajar. El periodo y el día van en la dirección y se conservan al
 *  cambiar de pestaña. Solo ADMIN (RequiereAdminEstadisticas en el router). */
export function EstadisticasPage() {
  const { pestana } = useParams()
  const [params, setParams] = useSearchParams()
  const periodos = usePeriodos()
  if (!PESTANAS.some((p) => p.id === pestana)) return <RedirigirADia />
  const id = pestana as IdPestana
  const agrupacion = (['semana', 'bloque', 'mes'].includes(params.get('agrupacion') ?? '') ? params.get('agrupacion') : 'semana') as Agrupacion
  const poner = (clave: string, valor: string) => setParams((prev) => { const p = new URLSearchParams(prev); p.set(clave, valor); return p })
  const datos = periodos.data
  // Lo que viene en la dirección solo vale si está en las listas; si no, el de siempre (hoy / últimos 7 días).
  const fechaPedida = params.get('fecha')
  const fecha = datos?.dias.find((d) => d.desde === fechaPedida)?.desde ?? datos?.dias[0]?.desde
  const periodoPedido = params.get('periodo')
  const periodo = datos?.otros.find((p) => p.id === periodoPedido)?.id ?? 'ult7'

  return (
    <section className="est min-h-full">
      <div className="sticky top-0 z-[5] border-b-2 border-(--est-ink) bg-(--est-paper) max-md:static">
        <div className="mx-auto max-w-[1180px] px-5 pt-3.5 max-md:px-3.5 max-md:pt-3">
          <h1 className="text-lg font-extrabold tracking-[-.01em]">Rendimiento del taller</h1>
          <p className="text-[12.5px] font-medium text-(--est-slate)">
            Solo administradores · se calcula con los datos del ERP desde el 11/06/2026
            {datos && <> · calculado a las {datos.calculadoA}, se actualiza cada 5 minutos o al cambiar valores, papeles u horarios</>}
          </p>
        </div>
        <div className="mx-auto flex max-w-[1180px] flex-col gap-2 px-5 pt-3 pb-3.5 max-md:px-3.5">
          {id !== 'metodo' && datos && (
            <label className="block">
              <span className="sr-only">{id === 'dia' ? 'Día' : 'Periodo'}</span>
              {id === 'dia' ? (
                <select className={CLASE_SELECT} value={fecha ?? ''} onChange={(e) => poner('fecha', e.target.value)}>
                  {datos.dias.map((d) => <option key={d.id} value={d.desde}>{d.etiqueta}{d.enCurso ? ' (en vivo)' : ''}</option>)}
                </select>
              ) : (
                <select className={CLASE_SELECT} value={periodo} onChange={(e) => poner('periodo', e.target.value)}>
                  {GRUPOS_PERIODO.map(([tipo, nombre]) => (
                    <optgroup key={tipo} label={nombre}>
                      {datos.otros.filter((p) => p.tipo === tipo).map((p) => (
                        <option key={p.id} value={p.id}>{p.etiqueta}{p.festivos.length ? ' · con festivo' : ''}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              )}
            </label>
          )}
          {periodos.isPending && <p role="status" className="text-(--est-slate)">Cargando estadísticas…</p>}
          {periodos.isError && (
            <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-(--est-bad) px-3.5 py-3">
              <span>No se pudieron cargar las estadísticas. Vuelve a intentarlo en un momento.</span>
              <BotonSecundario onClick={() => void periodos.refetch()}>Reintentar</BotonSecundario>
            </div>
          )}
        </div>
        {/* Pestañas subrayadas, como en el HTML; en el móvil se deslizan de lado dentro de su franja. */}
        <nav aria-label="Pestañas de Estadísticas" className="border-t border-(--est-rule)">
          <div className="mx-auto flex max-w-[1180px] gap-0.5 overflow-x-auto px-3 max-md:px-1">
            {PESTANAS.map((p) => (
              <NavLink key={p.id} to={{ pathname: `/estadisticas/${p.id}`, search: params.toString() }}
                className={({ isActive }) => cn('inline-flex min-h-11 items-center border-b-[3px] px-3 py-2 font-semibold whitespace-nowrap',
                  isActive ? 'border-(--est-ink) text-(--est-ink)' : 'border-transparent text-(--est-slate) hover:text-(--est-ink)')}>
                {p.nombre}
              </NavLink>
            ))}
          </div>
        </nav>
      </div>
      <div className="mx-auto flex max-w-[1180px] flex-col gap-3 px-5 pt-[22px] pb-20 max-md:px-3.5 max-md:pt-4">
        {id === 'dia' && datos && <PestanaDia fecha={fecha} hoyIso={datos.dias[0]?.desde} />}
        {id === 'equipo' && datos && <PestanaEquipo periodo={periodo} agrupacion={agrupacion} onAgrupacion={(a) => poner('agrupacion', a)} />}
        {id === 'productividad' && datos && <PestanaProductividad periodo={periodo} agrupacion={agrupacion} onAgrupacion={(a) => poner('agrupacion', a)} />}
        {id === 'metodo' && <PestanaMetodo />}
        {id !== 'metodo' && datos && (
          <p className="mt-10 flex flex-wrap items-center gap-2 text-[13px] text-(--est-slate)">
            Cómo se calcula cada dato, de dónde sale y qué controles pasa:
            <Link to={{ pathname: '/estadisticas/metodo', search: params.toString() }} className={CLASE_BOTON_LNK}>Datos y método</Link>
          </p>
        )}
      </div>
    </section>
  )
}
