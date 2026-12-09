import { describe, expect, it } from 'vitest'
import { HOY, RESUMENES } from '../test/datos'
import { dePestana, delSub, filtrar, hayMasEn, ordenar, pasosRecorrido, secciones, SECCIONES } from './vista'

const nums = (l: { numero: string }[]) => l.map((r) => r.numero)
const porNumero = (n: string) => RESUMENES.find((r) => r.numero === n)!
const sinFiltros = { q: '', chips: new Set<'web' | 'sim' | 'fuera'>() }

describe('dePestana', () => {
  it('hacer y abiertas: las no finales', () => {
    const esperado = RESUMENES.filter((r) => r.estado !== 'enviada' && r.estado !== 'cerrada')
    expect(dePestana(RESUMENES, 'hacer', HOY)).toEqual(esperado)
    expect(dePestana(RESUMENES, 'abiertas', HOY)).toEqual(esperado)
  })
  it('finalizadas: las finales', () => {
    expect(nums(dePestana(RESUMENES, 'finalizadas', HOY)).sort()).toEqual(['R2000', 'R2010', 'R2020', 'R2025'])
  })
  it('tablero: sin atascadas ni cerradas; enviadas solo de los últimos 30 días', () => {
    const t = nums(dePestana(RESUMENES, 'tablero', HOY))
    expect(t).not.toContain('R1990')
    expect(t).not.toContain('R2020')
    expect(t).toContain('R2010')
    expect(t).toContain('R2000')
    const lejos = new Date('2027-01-05T09:30:00')
    const t2 = nums(dePestana(RESUMENES, 'tablero', lejos))
    expect(t2).not.toContain('R2000')
    expect(t2).not.toContain('R2010')
  })
})

describe('filtrar', () => {
  it('chips web, sim y fuera', () => {
    expect(filtrar(RESUMENES, { q: '', chips: new Set(['web']) }).every((r) => r.pedido?.startsWith('Web'))).toBe(true)
    expect(filtrar(RESUMENES, { q: '', chips: new Set(['sim']) }).every((r) => r.pedido?.startsWith('Sim'))).toBe(true)
    const fuera = filtrar(RESUMENES, { q: '', chips: new Set(['fuera']) })
    expect(fuera.length).toBeGreaterThan(0)
    expect(fuera.every((r) => r.fueraDeGarantia === true)).toBe(true)
  })
  it('sin filtros devuelve todo', () => {
    expect(filtrar(RESUMENES, sinFiltros)).toHaveLength(RESUMENES.length)
  })
  it('«R2051» solo encuentra ese número', () => {
    expect(nums(filtrar(RESUMENES, { q: ' R2051 ', chips: new Set() }))).toEqual(['R2051'])
  })
  it('un número exacto encuentra también sus -N', () => {
    const lista = [{ ...porNumero('R2051'), numero: 'R55' }, { ...porNumero('R2051'), numero: 'R55-2' }, { ...porNumero('R2051'), numero: 'R555' }]
    expect(nums(filtrar(lista, { q: 'r55', chips: new Set() }))).toEqual(['R55', 'R55-2'])
  })
  it('«r20» no es un número existente: no encuentra nada', () => {
    expect(filtrar(RESUMENES, { q: 'r20', chips: new Set() })).toEqual([])
  })
  it('«Ejemplo» busca por cliente, sin acentos ni mayúsculas', () => {
    expect(nums(filtrar(RESUMENES, { q: 'EJEMPLO', chips: new Set() })).sort()).toEqual(['R2000', 'R2051', 'R2052'])
    expect(filtrar(RESUMENES, { q: 'moviles', chips: new Set() }).length).toBe(3)
  })
  it('«1234» busca por IMEI', () => {
    const n = nums(filtrar(RESUMENES, { q: '1234', chips: new Set() }))
    expect(n).toContain('R2051')
    expect(n).toContain('R2041')
    expect(n).toContain('R1990')
  })
  it('busca por IMEI nuevo, caja, modelo y motivo', () => {
    expect(nums(filtrar(RESUMENES, { q: '98765', chips: new Set() }))).toEqual(['R2051'])
    expect(nums(filtrar(RESUMENES, { q: 'c0046', chips: new Set() }))).toEqual(['R2052'])
    expect(nums(filtrar(RESUMENES, { q: 'enfoca', chips: new Set() }))).toEqual(['R2048'])
    expect(nums(filtrar(RESUMENES, { q: 'Se apaga solo con 30 % de BATERÍA', chips: new Set() }))).toEqual(['R2051'])
  })
  it('combina chips y búsqueda', () => {
    expect(nums(filtrar(RESUMENES, { q: 'ejemplo', chips: new Set(['web']) })).sort()).toEqual(['R2000', 'R2051', 'R2052'])
  })
})

describe('delSub', () => {
  it('toca, espera y todo', () => {
    const l = dePestana(RESUMENES, 'hacer', HOY)
    expect(delSub(l, 'toca').every((r) => r.quienToca === 'TOCA')).toBe(true)
    expect(delSub(l, 'espera').every((r) => ['ESPERA', 'CLIENTE', 'PIEZA'].includes(r.quienToca ?? ''))).toBe(true)
    expect(delSub(l, 'toca').length + delSub(l, 'espera').length).toBe(l.length)
    expect(delSub(l, 'todo')).toEqual(l)
  })
})

describe('secciones', () => {
  it('siete secciones con sus títulos', () => {
    expect(SECCIONES.map((s) => s.titulo)).toEqual([
      'Revisar lo atascado', 'Recogidas por pedir', 'Esperando el móvil', 'Ha llegado', 'Esperando al cliente', 'En reparación', 'Lista para devolver',
    ])
  })
  it('reparte por secciones, ordena por estadoDesde y la atascada solo va en la primera', () => {
    const s = secciones(dePestana(RESUMENES, 'hacer', HOY))
    const por = Object.fromEntries(s.map((x) => [x.titulo, nums(x.filas)]))
    expect(por['Revisar lo atascado']).toEqual(['R1990'])
    expect(por['Recogidas por pedir']).toEqual(['R2052'])
    expect(por['Esperando el móvil']).toEqual(['R2030', 'R2053'])
    expect(por['Ha llegado']).toEqual(['R2047'])
    expect(por['Esperando al cliente']).toEqual(['R2049'])
    expect(por['En reparación']).toEqual(['R2044', 'R2039', 'R2048'])
    expect(por['Lista para devolver']).toEqual(['R2041', 'R2051', 'R2042'])
  })
  it('omite las vacías', () => {
    expect(secciones([porNumero('R2047')]).map((x) => x.titulo)).toEqual(['Ha llegado'])
  })
})

describe('ordenar', () => {
  it('abiertas por creada desc y finalizadas por estadoDesde desc', () => {
    const ab = ordenar(dePestana(RESUMENES, 'abiertas', HOY), 'abiertas')
    expect(ab[0].numero).toBe('R2053')
    expect(ab.map((r) => r.creada)).toEqual([...ab.map((r) => r.creada)].sort().reverse())
    expect(nums(ordenar(dePestana(RESUMENES, 'finalizadas', HOY), 'finalizadas'))).toEqual(['R2010', 'R2025', 'R2020', 'R2000'])
  })
  it('no modifica la lista original', () => {
    const l = dePestana(RESUMENES, 'abiertas', HOY)
    const copia = [...l]
    ordenar(l, 'abiertas')
    expect(l).toEqual(copia)
  })
})

describe('hayMasEn', () => {
  it('cuenta las otras pestañas con resultados, sin el tablero', () => {
    const f = { q: '1234', chips: new Set<'web' | 'sim' | 'fuera'>() }
    const mas = hayMasEn(RESUMENES, 'hacer', f, HOY)
    expect(mas.map((m) => m.pestana)).not.toContain('hacer')
    expect(mas.map((m) => m.pestana)).not.toContain('tablero')
    const ab = mas.find((m) => m.pestana === 'abiertas')!
    expect(ab.titulo).toBe('Abiertas')
    expect(ab.n).toBe(filtrar(dePestana(RESUMENES, 'abiertas', HOY), f).length)
    expect(ab.n).toBeGreaterThan(0)
  })
  it('omite las pestañas sin resultados y vacío sin búsqueda', () => {
    expect(hayMasEn(RESUMENES, 'hacer', { q: 'R2020', chips: new Set() }, HOY)).toEqual([{ pestana: 'finalizadas', titulo: 'Finalizadas', n: 1 }])
    expect(hayMasEn(RESUMENES, 'hacer', sinFiltros, HOY)).toEqual([])
  })
})

describe('pasosRecorrido', () => {
  it('abierta con recogida pedida: en camino', () => {
    expect(pasosRecorrido(porNumero('R2030'))).toEqual([true, true, false, false, false])
  })
  it('abierta sin recogida: solo abierta', () => {
    expect(pasosRecorrido(porNumero('R2053'))).toEqual([true, false, false, false, false])
  })
  it('lista para devolver con solución', () => {
    expect(pasosRecorrido(porNumero('R2041'))).toEqual([true, true, true, true, false])
  })
  it('enviada y cerrada', () => {
    expect(pasosRecorrido(porNumero('R2010'))).toEqual([true, true, true, true, true])
    expect(pasosRecorrido(porNumero('R2025'))).toEqual([true, false, false, true, true])
  })
})
