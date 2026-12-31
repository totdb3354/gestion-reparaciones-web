import { useSearchParams } from 'react-router'
import { abrirPanelCarga } from '@/shared/lib/panelCarga'
import { useDias100, useVistaTecnicos } from './api'
import { dma, masDias } from './dias100/dias100'
import { TabDias100 } from './dias100/TabDias100'
import { TabObjetivos } from './TabObjetivos'
import { TabPuntos } from './TabPuntos'
import { TabTecnicos } from './TabTecnicos'

const PESTANAS = [
  { id: 'tecnicos', etiqueta: 'Técnicos' },
  { id: 'dias-100', etiqueta: 'Días al 100 %' },
  { id: 'puntos', etiqueta: 'Puntos' },
  { id: 'objetivos', etiqueta: 'Objetivos' },
] as const
type IdPestana = (typeof PESTANAS)[number]['id']

/** «2026-12-15» → «15/12». */
function diaMes(iso: string): string {
  const [, mes, dia] = iso.split('-')
  return `${dia}/${mes}`
}

/** Estadísticas › Rendimiento (spec 2026-12-17 §12.2): cuatro pestañas en `?pestana=`; en el móvil, un selector. */
export function RendimientoPage() {
  const [params, setParams] = useSearchParams()
  // «estimacion» era una pestaña propia hasta la 1.18.2: los enlaces viejos abren «Puntos».
  const pedida = params.get('pestana') === 'estimacion' ? 'puntos' : params.get('pestana')
  const actual: IdPestana = PESTANAS.find((p) => p.id === pedida)?.id ?? 'tecnicos'
  const vista = useVistaTecnicos()
  const dias = useDias100(null, { enabled: actual === 'dias-100' }).data
  const elegir = (id: string) => setParams({ pestana: id }, { replace: true })

  return (
    <div className="flex min-h-full flex-col bg-fondo-gestion">
      <header className="flex flex-col gap-3 px-4 pt-6 pb-3 md:px-12 md:pt-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h1 className="text-[18px] font-bold text-azul-medio">Carga por puntos</h1>
            {actual === 'tecnicos' && vista.data && <p className="text-[12px] text-azul-gris">Datos hasta ayer, {diaMes(vista.data.hasta)}</p>}
            {actual === 'dias-100' && dias && (
              <p className="text-[12px] text-azul-gris">
                {dias.desde === null ? `Hoy, ${dma(dias.hoy)}, es el primer día` : `Datos hasta ayer, ${diaMes(masDias(dias.hoy, -1))}`}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => abrirPanelCarga()}
            className="rounded-lg border border-borde-input bg-superficie px-3 py-1.5 text-[12px] font-semibold text-azul-medio hover:bg-fondo-gestion"
          >
            Carga técnicos
          </button>
        </div>
        <div role="tablist" aria-label="Pestañas de Rendimiento" className="flex gap-1 border-b border-borde-input max-md:hidden">
          {PESTANAS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={p.id === actual}
              onClick={() => elegir(p.id)}
              className={`-mb-px border-b-2 px-3.5 py-2 text-[13px] font-semibold ${p.id === actual ? 'border-azul-medio text-azul-medio' : 'border-transparent text-azul-gris hover:text-azul-medio'}`}
            >
              {p.etiqueta}
            </button>
          ))}
        </div>
        <select
          aria-label="Pestaña"
          value={actual}
          onChange={(e) => elegir(e.target.value)}
          className="rounded-lg border border-borde-input bg-superficie px-2.5 py-2 text-[13px] text-azul-medio md:hidden"
        >
          {PESTANAS.map((p) => (
            <option key={p.id} value={p.id}>{p.etiqueta}</option>
          ))}
        </select>
      </header>
      <section className="flex flex-1 flex-col gap-4 px-4 pb-8 md:px-12">
        {actual === 'tecnicos' && <TabTecnicos />}
        {actual === 'dias-100' && <TabDias100 />}
        {actual === 'puntos' && <TabPuntos />}
        {actual === 'objetivos' && <TabObjetivos />}
      </section>
    </div>
  )
}
