import { describe, expect, it } from 'vitest'
import type { Dias100, DiaDias100, FilaDias100 } from '@/shared/api/client'
import { casilla, cuenta, diaDe, diasDelMes, etiqueta, explicacion, mesMas, mover, raya, tramoPct, van } from './mesCalendario'

const dia = (fecha: string, resultado: DiaDias100['resultado'], pct: number | null = null): DiaDias100 => ({ fecha, resultado, pct })
const tecnico = (cambios: Partial<FilaDias100>): FilaDias100 => ({
  idTec: 1, nombre: 'Técnico A', conObjetivo: true, jornadas: 100, racha: null, ultimoCorte: null, mejorRacha: null,
  esteMes: { al100: 0, medidos: 0 }, mesAnterior: { al100: 0, medidos: 0 }, mediaMes: null, mejorDia: null, rachas: [], meses: [], dias: [], ...cambios,
})
/** Una racha que viene de noviembre y se corta el 3, y otra en curso desde el 22. */
const A = tecnico({
  rachas: [
    { desde: '2026-12-22', hasta: '2026-12-28', dias: 4, corte: null, pctCorte: null },
    { desde: '2026-11-26', hasta: '2026-12-02', dias: 5, corte: '2026-12-03', pctCorte: 87 },
  ],
  dias: [
    dia('2026-12-01', 'SUMA', 104), dia('2026-12-02', 'SUMA', 121), dia('2026-12-03', 'CORTA', 87), dia('2026-12-04', 'TERMINADO', 78),
    dia('2026-12-07', 'CORTA', 64), dia('2026-12-08', 'FESTIVO'), dia('2026-12-09', 'NO_VINO'), dia('2026-12-22', 'SUMA', 107),
    dia('2026-12-23', 'SUMA', 155), dia('2026-12-24', 'SUMA', 100), dia('2026-12-25', 'FESTIVO'), dia('2026-12-28', 'SUMA', 118),
  ],
})
const DATOS: Dias100 = {
  hoy: '2026-12-29', desde: '2026-11-16', mes: '2026-12', mesActual: '2026-12', jornadasTramo: 20, festivos: ['2026-12-08', '2026-12-25'], tecnicos: [A],
}
const explica = (iso: string, t = A, d = DATOS) => explicacion(t, iso, diaDe(d, t, iso)!)

describe('calendario: el mes', () => {
  it('los días del mes, también en febrero, y el paso de un año a otro', () => {
    expect(diasDelMes('2026-12')).toHaveLength(31)
    expect(diasDelMes('2027-02').at(-1)).toBe('2027-02-28')
    expect(diasDelMes('2028-02').at(-1)).toBe('2028-02-29')
    expect(mesMas('2026-12', 1)).toBe('2027-01')
    expect(mesMas('2027-01', -1)).toBe('2026-12')
  })
  it('qué días enseñan algo: ni los futuros, ni los de antes del histórico, ni un hoy de fin de semana o festivo', () => {
    expect(diaDe(DATOS, A, '2026-12-28')).toEqual(dia('2026-12-28', 'SUMA', 118))
    expect(diaDe(DATOS, A, '2026-12-29')).toBe('hoy')
    expect(diaDe(DATOS, A, '2026-12-30')).toBeNull()
    expect(diaDe(DATOS, A, '2026-12-10')).toBeNull()
    expect(diaDe({ ...DATOS, desde: '2026-12-03' }, A, '2026-12-02')).toBeNull()
    expect(diaDe({ ...DATOS, desde: null }, A, '2026-12-28')).toBeNull()
    expect(diaDe({ ...DATOS, hoy: '2026-12-26' }, A, '2026-12-26')).toBeNull()
    expect(diaDe({ ...DATOS, hoy: '2026-12-25' }, A, '2026-12-25')).toBeNull()
  })
  it('días al 100 % y medidos: los terminados cuentan como medidos', () => {
    expect(cuenta(A)).toEqual({ al100: 6, medidos: 9 })
    expect(cuenta(tecnico({}))).toEqual({ al100: 0, medidos: 0 })
  })
})

describe('calendario: cada cuadro', () => {
  it.each([[0, 't0'], [69, 't0'], [70, 't70'], [89, 't70'], [90, 't90'], [99, 't90'], [100, 't100'], [119, 't100'], [120, 't120'], [149, 't120'], [150, 't150']])('%i %% → %s', (pct, clase) => {
    expect(tramoPct(pct)).toBe(clase)
  })
  it('el resultado manda sobre el porcentaje', () => {
    expect(casilla(dia('2026-12-03', 'CORTA', 87))).toEqual({ clase: 't70', texto: '87' })
    expect(casilla(dia('2026-12-04', 'TERMINADO', 78))).toEqual({ clase: 'terminado', texto: '✓78' })
    expect(casilla(dia('2026-12-09', 'NO_VINO', 40))).toEqual({ clase: 'ausencia', texto: '–' })
    expect(casilla(dia('2026-12-08', 'FESTIVO'))).toEqual({ clase: 'festivo', texto: 'F' })
    expect(casilla(dia('2026-12-09', 'SIN_OBJETIVO', 60))).toEqual({ clase: 'sinobjetivo', texto: '○' })
    expect(casilla(dia('2026-12-09', 'SIN_FOTO'))).toEqual({ clase: 'sinfoto', texto: '·' })
    expect(casilla(dia('2026-12-09', 'NO_LABORABLE'))).toEqual({ clase: 'nolaborable', texto: '' })
    expect(casilla('hoy')).toEqual({ clase: 'hoy', texto: 'hoy' })
  })
  it('la raya de las rachas de dos días o más, con sus puntas', () => {
    expect(raya(A, '2026-12-22')).toEqual({ inicio: true, fin: false })
    expect(raya(A, '2026-12-26')).toEqual({ inicio: false, fin: false })
    expect(raya(A, '2026-12-28')).toEqual({ inicio: false, fin: true })
    expect(raya(A, '2026-12-01')).toEqual({ inicio: false, fin: false })
    expect(raya(A, '2026-12-03')).toBeNull()
    const suelta = tecnico({ rachas: [{ desde: '2026-12-22', hasta: '2026-12-22', dias: 1, corte: null, pctCorte: null }] })
    expect(raya(suelta, '2026-12-22')).toBeNull()
  })
})

describe('calendario: qué pasó ese día', () => {
  it('cuántos van de la racha, aunque venga del mes anterior', () => {
    expect(van(A, '2026-12-01')).toBe(4)
    expect(van(A, '2026-12-02')).toBe(5)
    expect(van(A, '2026-12-22')).toBe(1)
    expect(van(A, '2026-12-28')).toBe(4)
  })
  it('si la racha empieza antes del mes y acaba después, no se sabe por cuál va', () => {
    const larga = tecnico({ rachas: [{ desde: '2026-11-26', hasta: '2027-01-08', dias: 28, corte: null, pctCorte: null }], dias: [dia('2026-12-22', 'SUMA', 107)] })
    expect(van(larga, '2026-12-22')).toBeNull()
    expect(explica('2026-12-22', larga).racha).toBe('Suma a la racha')
  })
  it('textos de cada resultado', () => {
    expect(explica('2026-12-03')).toEqual({ fecha: 'Jueves 3 de diciembre', cifra: '87 %', sub: 'de su objetivo', detalle: 'Le quedaba trabajo', racha: 'Corta una racha de 5 días' })
    expect(explica('2026-12-07').racha).toBe('No había racha que cortar')
    expect(explica('2026-12-22').racha).toBe('Empieza una racha')
    expect(explica('2026-12-23').racha).toBe('Suma a la racha: van 2 días')
    expect(explica('2026-12-04')).toEqual({ fecha: 'Viernes 4 de diciembre', cifra: '78 %', sub: 'de su objetivo', detalle: 'Tenía poca carga y la terminó toda', racha: 'Ni suma ni rompe la racha' })
    expect(explica('2026-12-08').cifra).toBe('Festivo')
    expect(explica('2026-12-09').cifra).toBe('No vino')
    expect(explica('2026-12-29')).toEqual({ fecha: 'Martes 29 de diciembre', cifra: 'En curso', sub: '', detalle: '', racha: '' })
    expect(explicacion(A, '2026-12-26', dia('2026-12-26', 'NO_LABORABLE')).cifra).toBe('Fin de semana')
    expect(explicacion(A, '2026-12-10', dia('2026-12-10', 'NO_LABORABLE')).cifra).toBe('No trabaja')
    expect(explicacion(A, '2026-12-10', dia('2026-12-10', 'SIN_OBJETIVO', 60))).toMatchObject({ cifra: 'Sin objetivo', racha: 'Todavía no cuenta' })
    expect(explicacion(A, '2026-12-10', dia('2026-12-10', 'SIN_FOTO')).cifra).toBe('Sin datos')
  })
  it('lo mismo, seguido, para el lector de pantalla', () => {
    expect(etiqueta('Técnico A', explica('2026-12-03'))).toBe('Técnico A, Jueves 3 de diciembre: 87 % de su objetivo. Le quedaba trabajo. Corta una racha de 5 días')
    expect(etiqueta('Técnico A', explica('2026-12-29'))).toBe('Técnico A, Martes 29 de diciembre: En curso')
  })
})

describe('calendario: moverse con las teclas', () => {
  const FILAS = [{ idTec: 1, isos: ['2026-12-01', '2026-12-02', '2026-12-04'] }, { idTec: 2, isos: [] }, { idTec: 3, isos: ['2026-12-02', '2026-12-04'] }]
  const desde = (idTec: number, d: string, tecla: string) => mover(FILAS, { idTec, iso: `2026-12-${d}` }, tecla)
  it('por la fila salta los días vacíos y por la columna, a quien no tiene ese día', () => {
    expect(desde(1, '02', 'ArrowRight')).toEqual({ idTec: 1, iso: '2026-12-04' })
    expect(desde(1, '02', 'ArrowLeft')).toEqual({ idTec: 1, iso: '2026-12-01' })
    expect(desde(1, '02', 'Home')).toEqual({ idTec: 1, iso: '2026-12-01' })
    expect(desde(1, '02', 'End')).toEqual({ idTec: 1, iso: '2026-12-04' })
    expect(desde(1, '02', 'ArrowDown')).toEqual({ idTec: 3, iso: '2026-12-02' })
    expect(desde(3, '02', 'ArrowUp')).toEqual({ idTec: 1, iso: '2026-12-02' })
  })
  it('en el borde no se mueve', () => {
    expect(desde(1, '01', 'ArrowLeft')).toBeNull()
    expect(desde(1, '04', 'ArrowRight')).toBeNull()
    expect(desde(1, '01', 'ArrowDown')).toBeNull()
    expect(desde(1, '01', 'ArrowUp')).toBeNull()
  })
})
