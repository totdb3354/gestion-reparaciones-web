import { NavLink, useNavigate, useParams, useSearchParams } from 'react-router'
import { cn } from '@/shared/lib/utils'
import { usePeriodos, type Agrupacion } from './api'
import { BotonSecundario } from '@/shared/ui/Botones'
import { RedirigirADia } from './rutas'
import { PestanaDia } from './PestanaDia'
import { PestanaEquipo } from './PestanaEquipo'
import { PestanaMetodo } from './PestanaMetodo'
import { PestanaProductividad } from './PestanaProductividad'

const PESTANAS = [
  { id: 'dia', nombre: 'Hoy / Ayer' }, { id: 'equipo', nombre: 'Equipo' },
  { id: 'productividad', nombre: 'Productividad' }, { id: 'metodo', nombre: 'Datos y método' },
] as const
type IdPestana = (typeof PESTANAS)[number]['id']
const GRUPOS_PERIODO: [string, string][] = [['ult7', 'Últimos 7 días'], ['semana', 'Semanas'], ['bloque', 'Bloques de 2 semanas'], ['mes', 'Meses'], ['ult6m', '6 meses']]

/** Estadísticas › Rendimiento (1.12.0, spec §4 y §9). El periodo y el día van en la dirección y se conservan al
 *  cambiar de pestaña. Solo ADMIN (RequiereAdminEstadisticas en el router). */
export function EstadisticasPage() {
  const { pestana } = useParams()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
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
    <section className="min-h-full bg-fondo-gestion">
      <div className="flex flex-col gap-3.5 px-10 pt-6 pb-1.5 max-md:px-3.5 max-md:pt-3.5">
        <div className="flex items-center gap-3.5">
          <div>
            <h1 className="text-lg font-bold text-azul-medio">Rendimiento del taller</h1>
            <p className="text-xs text-azul-gris">Solo administradores · se calcula con los datos del ERP desde el 11/06/2026</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 max-md:flex-col max-md:items-stretch">
          <nav aria-label="Pestañas de Estadísticas" className="inline-flex flex-none gap-0.5 rounded-lg border border-borde-input bg-white p-[3px] max-md:hidden">
            {PESTANAS.map((p) => (
              <NavLink key={p.id} to={{ pathname: `/estadisticas/${p.id}`, search: params.toString() }}
                className={({ isActive }) => cn('rounded-md px-3.5 py-1.5 font-semibold whitespace-nowrap', isActive ? 'bg-azul-noche text-white' : 'text-azul-medio')}>
                {p.nombre}
              </NavLink>
            ))}
          </nav>
          <select aria-label="Pestaña" className="hidden h-8 rounded-lg border border-borde-input bg-white px-2 max-md:block"
            value={id} onChange={(e) => navigate({ pathname: `/estadisticas/${e.target.value}`, search: params.toString() })}>
            {PESTANAS.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
          {id !== 'metodo' && datos && (
            <label className="ml-auto inline-flex items-center gap-2 font-semibold text-azul-gris max-md:ml-0 max-md:flex-col max-md:items-stretch max-md:gap-1">
              <span>{id === 'dia' ? 'Día' : 'Periodo'}</span>
              {id === 'dia' ? (
                <select className="h-8 max-w-full rounded-lg border border-borde-input bg-white px-2" value={fecha ?? ''}
                  onChange={(e) => poner('fecha', e.target.value)}>
                  {datos.dias.map((d) => <option key={d.id} value={d.desde}>{d.etiqueta}{d.enCurso ? ' (en vivo)' : ''}</option>)}
                </select>
              ) : (
                <select className="h-8 max-w-full rounded-lg border border-borde-input bg-white px-2" value={periodo}
                  onChange={(e) => poner('periodo', e.target.value)}>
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
        </div>
        {datos && <p className="text-[11.5px] text-azul-gris">Calculado a las {datos.calculadoA} · se actualiza cada 5 minutos o al cambiar valores, papeles u horarios</p>}
        {periodos.isPending && <p role="status" className="text-sm text-azul-gris">Cargando estadísticas…</p>}
        {periodos.isError && (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-texto-error">
            <span>No se pudieron cargar las estadísticas. Vuelve a intentarlo en un momento.</span>
            <BotonSecundario onClick={() => void periodos.refetch()}>Reintentar</BotonSecundario>
          </div>
        )}
      </div>
      <div className="flex max-w-[1180px] flex-col gap-3 px-10 pt-1.5 pb-12 max-md:px-3.5">
        {id === 'dia' && datos && <PestanaDia fecha={fecha} hoyIso={datos.dias[0]?.desde} />}
        {id === 'equipo' && datos && <PestanaEquipo periodo={periodo} agrupacion={agrupacion} onAgrupacion={(a) => poner('agrupacion', a)} />}
        {id === 'productividad' && datos && <PestanaProductividad periodo={periodo} agrupacion={agrupacion} onAgrupacion={(a) => poner('agrupacion', a)} />}
        {id === 'metodo' && <PestanaMetodo />}
      </div>
    </section>
  )
}
