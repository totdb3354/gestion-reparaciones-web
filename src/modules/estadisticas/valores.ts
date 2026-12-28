/** Valores de puntos de la valoración v7 (1.15.0, spec §5.4). Un punto es lo que cuesta una batería (desde la 1.18.2; antes, 15 minutos de trabajo estándar). */

export const NOMBRES_TAREAS: [string, string, string?][] = [
  ['bateria', 'Batería'], ['chasis', 'Chasis'], ['pantalla', 'Pantalla'], ['glass', 'Glass'], ['marco', 'Marco'],
  ['puerto_carga', 'Puerto de carga'], ['camara', 'Cámara'], ['face_id', 'Face ID'], ['digitalizador', 'Digitalizador'],
  ['tapa', 'Tapa trasera'], ['otro', 'Otro (lavado, altavoz…)', 'máximo por teléfono, abajo'], ['pulido', 'Pulido'], ['laser', 'Láser'],
  ['abrir', 'Abrir', 'solo si no hay otro trabajo en la reparación'], ['cerrar', 'Cerrar', 'ídem'], ['revision', 'Revisión NSYS', 'se usará más adelante'],
]

export const NOMBRES_COMBINACION: [string, string, string][] = [
  ['comb_segunda', 'Segunda tarea principal', 'factor: 0,5 = a la mitad'],
  ['comb_bateria_chasis', 'Batería con chasis', 'puntos que añade (la tapa con chasis no suma)'],
  ['comb_tope_otro', 'Máximo de «otro» por reparación', 'puntos'],
  ['comb_tope_telefono', 'Máximo por reparación', 'puntos'],
  ['union_dias', 'Días de hueco para que sea la misma reparación', 'días'],
]

export const CLAVES_VALORES: string[] = [...NOMBRES_TAREAS.map(([k]) => k), ...NOMBRES_COMBINACION.map(([k]) => k)]

/** Máximo que acepta el servidor (se comprueba sobre lo escrito, antes de redondear: igual que él). */
export const MAX_VALOR = 99.99

/** Lo que escribe la persona, con coma o punto decimal, igual que lo trata el servidor: se valida de 0 a 99,99 y se
 *  redondea a 3 decimales con HALF_UP (0,6254 → 0,625; 0,6255 → 0,626). `null` si no vale (vacío, texto, negativo, fuera de rango). */
export function leerNumero(texto: string): number | null {
  const t = texto.trim().replace(',', '.')
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(t)) return null
  if (Number(t) > MAX_VALOR) return null
  // El redondeo se hace con el exponente en el texto (0.6255e3 = 625,5 exacto), sin pasar por 0,6255 × 1000 en binario.
  return Math.round(Number(`${t}e3`)) / 1000
}

/** Mismo valor para el servidor: por debajo de 0,001 de diferencia no hay cambio. */
export function mismoValor(a: number, b: number): boolean {
  return Math.round((a - b) * 1000) === 0
}

export function fmtValor(v: number): string {
  return v.toLocaleString('es-ES', { maximumFractionDigits: 3, useGrouping: false })
}

/** Los tres ejemplos de VALORACION_V7 §3, con los valores que haya en pantalla. */
export function ejemplos(v: Record<string, number>) {
  const combinar = (principales: string[], otros: number) => {
    const ord = [...principales].sort((a, b) => v[b] - v[a])
    let p = 0
    ord.forEach((t, i) => {
      if (i === 0) p += v[t]
      else p += ord[0] === 'chasis' && (t === 'bateria' || t === 'tapa') ? v.comb_bateria_chasis : v[t] * v.comb_segunda
    })
    p += Math.min(otros * v.otro, v.comb_tope_otro)
    return Math.round(Math.min(p, v.comb_tope_telefono) * 1000) / 1000
  }
  return {
    bateriaPantalla: combinar(['bateria', 'pantalla'], 0),
    chasisBateria: combinar(['chasis', 'bateria'], 0),
    chasisPantallaTresOtros: combinar(['chasis', 'pantalla'], 3),
  }
}
