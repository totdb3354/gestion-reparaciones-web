import { describe, expect, it } from 'vitest'
import { ejemplos, fmtValor, leerNumero, mismoValor, NOMBRES_COMBINACION, NOMBRES_TAREAS } from './valores'

const V7 = { bateria: 1, chasis: 3, pantalla: 1.5, otro: 0.75, comb_segunda: 0.5, comb_bateria_chasis: 0.25, comb_tope_otro: 1.5, comb_tope_telefono: 4 }

describe('valores de puntos (1.14.0)', () => {
  it('los ejemplos de la valoración v7', () => {
    expect(ejemplos(V7)).toEqual({ bateriaPantalla: 2, chasisBateria: 3.25, chasisPantallaTresOtros: 4 })
    expect(ejemplos({ ...V7, chasis: 2.5 }).chasisBateria).toBe(2.75)
  })
  it('números con coma o punto', () => {
    expect(leerNumero('2,5')).toBe(2.5)
    expect(leerNumero('0.625')).toBe(0.625)
    expect(leerNumero(' 3 ')).toBe(3)
    expect(leerNumero(',5')).toBe(0.5)
    expect(fmtValor(0.625)).toBe('0,625')
    expect(fmtValor(3)).toBe('3')
    expect(fmtValor(0.5)).toBe('0,5')
  })
  it('se redondea a 3 decimales con HALF_UP, como el servidor', () => {
    expect(leerNumero('0,6254')).toBe(0.625)
    expect(leerNumero('0,6255')).toBe(0.626)
    expect(leerNumero('1,0005')).toBe(1.001) // en binario 1,0005 queda por debajo: el redondeo es sobre el texto
    expect(leerNumero('2,0004')).toBe(2)
  })
  it('lo que no vale es null: vacío, texto, negativo, fuera de rango o con exponente', () => {
    for (const malo of ['', '  ', 'abc', '-1', '100', '99,995', '99,991', '1e3', '1,2,3', 'NaN', 'Infinity']) expect(leerNumero(malo), malo).toBeNull()
    expect(leerNumero('99,99')).toBe(99.99)
    expect(leerNumero('0')).toBe(0)
  })
  it('por debajo de 0,001 no hay cambio', () => {
    expect(mismoValor(3, 3.0004)).toBe(true)
    expect(mismoValor(0.625, 0.626)).toBe(false)
    expect(mismoValor(0.625, 0.625)).toBe(true)
  })
  it('todas las claves de la migración', () => {
    expect(NOMBRES_TAREAS.map(([k]) => k)).toEqual(['bateria', 'chasis', 'pantalla', 'glass', 'marco', 'puerto_carga', 'camara', 'face_id',
      'digitalizador', 'tapa', 'otro', 'pulido', 'laser', 'abrir', 'cerrar', 'revision'])
    expect(NOMBRES_COMBINACION.map(([k]) => k)).toEqual(['comb_segunda', 'comb_bateria_chasis', 'comb_tope_otro', 'comb_tope_telefono', 'union_dias'])
  })
})
