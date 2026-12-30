import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { FilaDias100 } from '@/shared/api/client'
import { Desglose } from './Desglose'
import { DATOS_100, PRIMER_DIA, TECNICO_A, TECNICO_B, TECNICO_C } from './test/datos100'

const pintar = (t: FilaDias100) => render(<Desglose t={t} datos={DATOS_100} />)
const filas = (tabla: HTMLElement) => within(tabla).getAllByRole('row').slice(1).map((f) => within(f).getAllByRole('cell').map((c) => c.textContent))

describe('desglose de un técnico', () => {
  it('sus rachas con lo que cortó cada una; la que está en curso puede ser el récord', () => {
    pintar(TECNICO_A)
    expect(screen.getByText('3 desde el 16/11/2026, 1 de un solo día')).toBeInTheDocument()
    expect(filas(screen.getByRole('table', { name: 'Rachas de Técnico A' }))).toEqual([
      ['18/12 – 28/12', '6', 'Sigue en curso récord'],
      ['14/12 – 16/12', '3', 'El 17/12 se quedó en el 87 % y tenía trabajo'],
      ['02/12', '1', 'El 03/12 se quedó en el 71 % y tenía trabajo'],
    ])
  })
  it('con muchas rachas enseña seis y un botón para verlas todas', async () => {
    const user = userEvent.setup()
    const rachas = Array.from({ length: 8 }, (_, i) => {
      const dia = `2026-12-${String(20 - 2 * i).padStart(2, '0')}`
      return { desde: dia, hasta: dia, dias: 1, corte: '2026-12-21', pctCorte: 80 }
    })
    pintar({ ...TECNICO_A, rachas })
    const tabla = screen.getByRole('table', { name: 'Rachas de Técnico A' })
    expect(filas(tabla)).toHaveLength(6)
    await user.click(screen.getByRole('button', { name: 'Ver las 8' }))
    expect(filas(tabla)).toHaveLength(8)
    await user.click(screen.getByRole('button', { name: 'Ver solo las 6 últimas' }))
    expect(filas(tabla)).toHaveLength(6)
  })
  it('mejor tramo y objetivo mes a mes, con las fechas al pasar por el mes y con el teclado', async () => {
    const user = userEvent.setup()
    pintar(TECNICO_A)
    expect(screen.getByText('Ha subido 0,6 puntos desde octubre; la última subida, en noviembre.')).toBeInTheDocument()
    const tabla = screen.getByRole('table', { name: 'Mejor tramo y objetivo de Técnico A por mes' })
    expect(within(tabla).getAllByRole('columnheader').map((c) => c.textContent)).toEqual(['oct', 'nov', 'dic'])
    expect(within(within(tabla).getByRole('row', { name: /^Mejor tramo/ })).getAllByRole('cell').map((c) => c.textContent)).toEqual(['17,2', '17,8', '17,8'])
    expect(within(within(tabla).getByRole('row', { name: /^Objetivo/ })).getAllByRole('cell').map((c) => c.textContent)).toEqual(['18,4', '18,7', '18,9'])
    const octubre = screen.getByRole('button', { name: 'Octubre: mejor tramo 17,2, del 24/08 al 21/09; objetivo 18,4' })
    await user.hover(octubre)
    expect(screen.getByRole('tooltip')).toHaveTextContent('Octubre17,2 mejor tramoDel 24/08 al 21/09Objetivo de octubre: 18,4')
    await user.unhover(octubre)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    await user.tab()
    expect(octubre).toHaveFocus()
    expect(screen.getByRole('tooltip')).toHaveTextContent('17,2 mejor tramo')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })
  it('con el foco en un mes y el ratón en otro hay una sola burbuja: manda el ratón y al salir vuelve la del foco', async () => {
    const user = userEvent.setup()
    pintar(TECNICO_A)
    await user.tab()
    expect(screen.getByRole('tooltip')).toHaveTextContent('17,2 mejor tramo')
    const diciembre = screen.getByRole('button', { name: /^Diciembre/ })
    await user.hover(diciembre)
    expect(screen.getAllByRole('tooltip')).toHaveLength(1)
    expect(screen.getByRole('tooltip')).toHaveTextContent('Diciembre')
    await user.unhover(diciembre)
    expect(screen.getAllByRole('tooltip')).toHaveLength(1)
    expect(screen.getByRole('tooltip')).toHaveTextContent('Octubre')
  })
  it('con un solo mes, la tabla y sus fechas, sin dibujo', () => {
    pintar(TECNICO_B)
    expect(screen.getByRole('table', { name: 'Mejor tramo y objetivo de Técnico B por mes' })).toBeInTheDocument()
    expect(screen.getByText('Del 02/11 al 27/11')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /mejor tramo/ })).not.toBeInTheDocument()
  })
  it('sin objetivo: sin rachas y las jornadas enteras que lleva', () => {
    pintar(TECNICO_C)
    expect(screen.getByText('Sin rachas aún')).toBeInTheDocument()
    expect(screen.getByText('Aún no tiene objetivo: lleva 11 de las 20 jornadas que hacen falta.')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: '11 de 20 jornadas' })).toBeInTheDocument()
  })
  it('el primer día no hay rachas, pero el mejor tramo sí sale', () => {
    render(<Desglose t={PRIMER_DIA.tecnicos[2]} datos={PRIMER_DIA} />)
    expect(screen.getByText('Sin rachas aún')).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Mejor tramo y objetivo de Técnico A por mes' })).toBeInTheDocument()
  })
})
