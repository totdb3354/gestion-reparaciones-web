import { describe, expect, it } from 'vitest'

/** 1.21.0 (spec progreso-tecnicos §9): en estas pantallas «racha» pasa a «mejor tramo»; «racha» queda para los días al 100 %.
 *  Los campos de la API se siguen llamando `racha…` y los comentarios nombran el spec antiguo: no cuentan. */
const fuentes = import.meta.glob(
  ['./rendimiento/TabTecnicos.tsx', './rendimiento/TabObjetivos.tsx', './PestanaMetodo.tsx'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>

const sinCodigo = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*/g, '').replace(/\.racha\w*/g, '')

describe('«mejor tramo»', () => {
  it('se revisan los tres ficheros', () => {
    expect(Object.keys(fuentes)).toHaveLength(3)
  })

  it.each(Object.keys(fuentes))('%s no enseña «racha»', (f) => {
    expect(sinCodigo(fuentes[f]).match(/.{0,40}racha.{0,20}/gi)).toBeNull()
  })
})
