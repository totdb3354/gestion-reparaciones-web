import type { EstadoEspejo } from '@/shared/api/client'
import { formatear } from '@/shared/lib/fechas'
import { cn } from '@/shared/lib/utils'

const SIGUE = 'Las incidencias se siguen trabajando en la app externa.'

const dia = (iso: string | null) => formatear(iso, 'dd/MM')
const hora = (iso: string | null) => formatear(iso, 'HH:mm')

/** El día de la copia rechazada: sale del nombre del fichero (…AAAA-MM-DD…) y, si no, de cuándo se intentó. */
function diaDeLaCopia(e: EstadoEspejo): string {
  const m = /(\d{4})-(\d{2})-(\d{2})/.exec(e.ultimoFichero ?? '')
  return m ? `${m[3]}/${m[2]}` : dia(e.ultimoFin)
}

const OJO_PRUEBA = 'Ojo: la app externa está en modo prueba (números PR…)'

function texto(e: EstadoEspejo): { tono: 'ok' | 'ambar' | 'rojo'; texto: string } {
  const datos = e.fechaDatos ? `${dia(e.fechaDatos)} a las ${hora(e.fechaDatos)}` : ''
  if (!e.activo && !e.fechaDatos) return { tono: 'ambar', texto: 'El espejo de incidencias no está activo en este entorno.' }
  // El aviso de modo prueba se suma a cualquiera de las frases: no es una variante aparte.
  const prueba = e.modoPrueba ? ` ${OJO_PRUEBA}` : ''
  // Si ya hay algún dato se dice de cuándo es; si no, que todavía no hay (nunca «del  ·»).
  const deCuando = e.fechaDatos ? `Lo que ves es del ${datos}.` : 'Aún no hay datos del espejo.'
  if (e.ultimoResultado === 'RECHAZADO' || e.ultimoResultado === 'ERROR') {
    const motivo = e.ultimoMotivo ? ` (${e.ultimoMotivo})` : ''
    const frase = e.ultimoResultado === 'ERROR' ? 'no se pudo aplicar' : 'no se aplicó'
    return { tono: 'rojo', texto: `La copia del ${diaDeLaCopia(e)} ${frase}${motivo}. ${deCuando}${prueba}` }
  }
  if (!e.fechaDatos) return { tono: 'ambar', texto: `Aún no hay datos del espejo: la primera copia llegará esta noche.${prueba}` }
  if (e.faltaCopiaDeHoy) return { tono: 'ambar', texto: `La copia de hoy no ha llegado: lo que ves es del ${datos} · ${SIGUE}${prueba}` }
  if (e.modoPrueba) return { tono: 'ambar', texto: `Copia de solo lectura de la app externa · datos del ${datos} · ${SIGUE}${prueba}` }
  return { tono: 'ok', texto: `Copia de solo lectura de la app externa · datos del ${datos} · ${SIGUE}` }
}

const TONOS = {
  ok: 'bg-seleccion-suave text-azul-medio',
  ambar: 'bg-badge-pendiente-bg text-badge-pendiente-text',
  rojo: 'bg-badge-sin-stock-bg text-texto-error',
}

/** La franja del espejo: de cuándo son los datos y, si algo falla, qué pasa. El botón abre la «Comprobación». */
export function FranjaEspejo({ espejo, onComprobacion }: { espejo: EstadoEspejo; onComprobacion: () => void }) {
  const { tono, texto: t } = texto(espejo)
  return (
    <div role="status" aria-label="Estado del espejo" className={cn('flex items-center gap-2.5 border-b border-form-fila-brd px-6 py-2 text-[12px] font-semibold', TONOS[tono])}>
      <span>{t}</span>
      <button type="button" onClick={onComprobacion} className="ml-auto cursor-pointer rounded-lg border border-current bg-transparent px-2.5 py-[3px] text-[12px] font-semibold">
        Comprobación
      </button>
    </div>
  )
}
