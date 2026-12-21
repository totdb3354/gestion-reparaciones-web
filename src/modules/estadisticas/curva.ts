import type { EstProductividad } from '@/shared/api/client'

type FranjaRitmo = EstProductividad['ritmo']['curva'][number]

/** Solo las medias horas con presencia de al menos el 60 % de la máxima (las de los extremos del horario son ruido). */
export function filtrarCurva(curva: FranjaRitmo[]): FranjaRitmo[] {
  const max = Math.max(0, ...curva.map((c) => c.horasPresencia))
  if (max <= 0) return []
  return curva.filter((c) => c.horasPresencia >= 0.6 * max)
}
