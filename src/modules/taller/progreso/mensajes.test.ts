import { describe, expect, it } from 'vitest'
import { dias, etiquetaDe, mensajeDe } from './mensajes'
import { progreso } from './test/fabrica'

const texto = (pct: number, vuelta = 0) => mensajeDe(progreso({ pct }), { vuelta }).texto

describe('mensajeDe (spec 2026-12-29 §6.4)', () => {
  it('uno por tramo', () => {
    expect(texto(0)).toBe('Todo listo para empezar.')
    expect(texto(1)).toBe('El día va en marcha.')
    expect(texto(49)).toBe('El día va en marcha.')
    expect(texto(50)).toBe('Buen ritmo.')
    expect(texto(89)).toBe('Buen ritmo.')
    expect(texto(90)).toBe('Ya salta la chispa.')
    expect(texto(99)).toBe('Ya salta la chispa.')
    expect(texto(100)).toBe('Objetivo de hoy, hecho. Buen trabajo.')
    expect(texto(104)).toBe('Objetivo de hoy, hecho. Buen trabajo.')
    expect(texto(105)).toBe('Por encima de tu objetivo. Muy bien.')
    expect(texto(109)).toBe('Por encima de tu objetivo. Muy bien.')
    expect(texto(110)).toBe('Muy por encima de tu objetivo.')
    expect(texto(119)).toBe('Muy por encima de tu objetivo.')
    expect(texto(120)).toBe('Muy buen día, y se nota.')
    expect(texto(129)).toBe('Muy buen día, y se nota.')
    expect(texto(130)).toBe('Un día de los grandes.')
    expect(texto(149)).toBe('Un día de los grandes.')
    expect(texto(150)).toBe('Llama azul, la más alta. Enhorabuena.')
  })
  it('con la misma vuelta no cambia; con otra, el siguiente del tramo, y vuelve a empezar', () => {
    expect([0, 1, 2, 3].map((v) => texto(92, v))).toEqual(['Ya salta la chispa.', 'Estás muy cerca.', 'Ya casi está.', 'Ya salta la chispa.'])
    expect(mensajeDe(progreso({ pct: 92 }), { vuelta: 0 })).toEqual({ texto: 'Ya salta la chispa.', tipo: 'normal' })
  })
  it('sin objetivo, en ningún tramo se habla del objetivo', () => {
    for (const pct of [0, 1, 50, 90, 100, 105, 110, 120, 130, 150]) {
      for (let vuelta = 0; vuelta < 6; vuelta++) {
        const m = mensajeDe(progreso({ pct, conObjetivo: false, racha: 0, mejor: 0 }), { vuelta })
        expect(m.texto).not.toBe('')
        expect(m.texto).not.toMatch(/objetivo/i)
        expect(m.fino).toBeUndefined()
      }
    }
  })
  it('todo terminado sin llegar al 100 %: solo eso, sin hablar de la racha', () => {
    expect(mensajeDe(progreso({ pct: 82, terminado: true }), { vuelta: 3 })).toEqual({ texto: 'Todo lo de hoy, terminado.', tipo: 'terminado' })
  })
  it('mejor racha: el mensaje del tramo y la marca nueva', () => {
    expect(mensajeDe(progreso({ pct: 101, racha: 13, mejor: 13, esRecord: true }), { vuelta: 1 }))
      .toEqual({ texto: 'Día completo. Bien hecho.', fino: 'Nueva mejor racha: 13\u00a0días.', tipo: 'record' })
    expect(mensajeDe(progreso({ pct: 101, racha: 1, mejor: 1, esRecord: true }), { vuelta: 0 }).fino).toBe('Nueva mejor racha: 1\u00a0día.')
  })
  it('la racha rota no tiene mensaje: sale el del tramo', () => {
    expect(mensajeDe(progreso({ pct: 0, racha: 0 }), { vuelta: 0 })).toEqual({ texto: 'Todo listo para empezar.', tipo: 'normal' })
  })
})

describe('textos sueltos', () => {
  it('dias: singular solo con uno', () => {
    expect([0, 1, 2].map(dias)).toEqual(['0\u00a0días', '1\u00a0día', '2\u00a0días'])
  })
  it('etiquetaDe: lo que leen los lectores de pantalla', () => {
    expect(etiquetaDe(progreso({ pct: 92 }))).toBe('92 % de tu objetivo de hoy. Racha de 4 días')
    expect(etiquetaDe(progreso({ pct: 100, racha: 1 }))).toBe('100 % de tu objetivo de hoy. Racha de 1 día')
    expect(etiquetaDe(progreso({ pct: 64, conObjetivo: false, racha: 0 }))).toBe('64 %')
    expect(etiquetaDe(progreso({ pct: null, mide: false }))).toBe('Racha de 4 días')
  })
})
