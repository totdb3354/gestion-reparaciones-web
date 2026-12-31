import type { MiProgreso } from '@/shared/api/client'

/** `fino`: la segunda parte, con menos peso. */
export type Mensaje = { texto: string; fino?: string; tipo: 'normal' | 'terminado' | 'record' }

const NB = '\u00a0'

/** Por tramo del porcentaje, del más alto al más bajo. En cada uno hay al menos un texto que no habla del objetivo (para quien aún no lo tiene). */
const TRAMOS: readonly { desde: number; textos: readonly string[] }[] = [
  { desde: 150, textos: ['Llama azul, la más alta. Enhorabuena.', 'Llama azul. Un día para recordar.', 'No hay llama más alta que esta.'] },
  { desde: 130, textos: ['Un día de los grandes.', 'Un trabajo excelente el de hoy.'] },
  { desde: 120, textos: ['Muy buen día, y se nota.', 'Hoy todo está saliendo.'] },
  { desde: 110, textos: ['Muy por encima de tu objetivo.', 'Gran ritmo el de hoy.'] },
  { desde: 105, textos: ['Por encima de tu objetivo. Muy bien.', 'La llama crece: buen trabajo.'] },
  { desde: 100, textos: ['Objetivo de hoy, hecho. Buen trabajo.', 'Día completo. Bien hecho.', 'Ahí está: tu objetivo de hoy.'] },
  { desde: 90, textos: ['Ya salta la chispa.', 'Estás muy cerca.', 'Ya casi está.'] },
  { desde: 50, textos: ['Buen ritmo.', 'Más de la mitad, hecha.', 'El día va tomando forma.'] },
  { desde: 1, textos: ['El día va en marcha.', 'Una menos en la lista.', 'Paso a paso.'] },
  { desde: 0, textos: ['Todo listo para empezar.', 'Buenos días. Tu barra empieza aquí.'] },
]

/** «1 día», «4 días», con espacio duro para que no se parta. */
export function dias(n: number): string {
  return `${n}${NB}${n === 1 ? 'día' : 'días'}`
}

/** El mensaje del momento (spec §6.4). `vuelta` elige el texto dentro del tramo: quien llama la sube al guardar, no en cada refresco. */
export function mensajeDe(p: MiProgreso, { vuelta }: { vuelta: number }): Mensaje {
  if (p.terminado) return { texto: 'Todo lo de hoy, terminado.', tipo: 'terminado' }
  const pct = p.pct ?? 0
  const tramo = TRAMOS.find((t) => pct >= t.desde) ?? TRAMOS[TRAMOS.length - 1]
  const textos = p.conObjetivo ? tramo.textos : tramo.textos.filter((t) => !t.toLowerCase().includes('objetivo'))
  const texto = textos[vuelta % textos.length]
  return p.esRecord ? { texto, fino: `Nueva mejor racha: ${dias(p.racha)}.`, tipo: 'record' } : { texto, tipo: 'normal' }
}

/** Texto para lectores de pantalla: «92 % de tu objetivo de hoy. Racha de 4 días». Sin objetivo, solo el porcentaje. */
export function etiquetaDe(p: MiProgreso): string {
  const partes: string[] = []
  if (p.pct !== null) partes.push(p.conObjetivo ? `${p.pct} % de tu objetivo de hoy` : `${p.pct} %`)
  if (p.conObjetivo) partes.push(`Racha de ${p.racha} ${p.racha === 1 ? 'día' : 'días'}`)
  return partes.join('. ')
}
