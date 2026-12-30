import type { Dias100 } from '@/shared/api/client'

export function Calendario({ datos }: { datos: Dias100; onMes: (mes: string) => void; cargando: boolean }) {
  return <section aria-label="Calendario" data-mes={datos.mes} />
}
