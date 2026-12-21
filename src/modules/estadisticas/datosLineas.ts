/** Filas del gráfico de líneas: una por etiqueta, con cada serie en `s<i>` (por posición: dos técnicos pueden llamarse igual).
 *  Un valor ausente o nulo se queda en null (hueco), nunca 0. */
export function datosLineas(etiquetas: string[], series: { nombre: string; valores: (number | null)[] }[]): Record<string, string | number | null>[] {
  return etiquetas.map((etiqueta, i) => {
    const fila: Record<string, string | number | null> = { etiqueta }
    series.forEach((s, k) => { fila[`s${k}`] = s.valores[i] ?? null })
    return fila
  })
}
