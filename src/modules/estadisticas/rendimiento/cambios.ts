export type Pendientes = Record<string, number | null>

export const MSG_VALOR = 'De 0 a 99,999, con hasta tres decimales.'

/** «1,6» o «1.6» → 1,6. De 0 a 99,999 con hasta tres decimales; otra cosa, null. */
export function leerValor(texto: string): number | null {
  const t = texto.trim().replace(',', '.')
  if (t === '' || !/^\d+(\.\d{1,3})?$/.test(t)) return null
  const n = Number(t)
  return n >= 0 && n <= 99.999 ? n : null
}

/** Cifra de tabla: hasta tres decimales, sin ceros de más («1,6», «0,625», «1,0»). */
export function fmtValor(n: number): string {
  return n.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 3, useGrouping: false })
}

/** Una línea de la confirmación, como el registro del servidor («Pantalla: 1,47 → 1,6 (a mano)»). */
export function textoCambio(nombre: string, antes: number, aMano: boolean, nuevo: number | null, erp: number | null, medible = true): string {
  const de = `${fmtValor(antes)}${aMano ? ' (a mano)' : ''}`
  const a = nuevo === null ? `${fmtValor(erp ?? antes)} (ERP)` : `${fmtValor(nuevo)}${medible ? ' (a mano)' : ''}`
  return `${nombre}: ${de} → ${a}`
}
