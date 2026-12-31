import type { DiaProgreso, MiProgreso } from '@/shared/api/client'

const RESULTADO = { S: 'SUMA', C: 'CORTA', N: 'NEUTRO' } as const

/** Los nueve días anteriores al martes 29/12/2026 (del domingo 20 al lunes 28), una letra por día: S suma, C corta, N neutro. */
export function diasDe(letras: string): DiaProgreso[] {
  return [...letras].map((l, i) => ({ fecha: `2026-12-${20 + i}`, resultado: RESULTADO[l as keyof typeof RESULTADO] }))
}

/** Un día normal: 64 %, racha de 4 días y mejor marca de 12. */
export function progreso(p: Partial<MiProgreso> = {}): MiProgreso {
  return {
    fecha: '2026-12-29', visible: true, mide: true, pct: 64, terminado: false, conObjetivo: true,
    racha: 4, mejor: 12, esRecord: false, dias: diasDe('NCSSSNNNS'), ...p,
  }
}
