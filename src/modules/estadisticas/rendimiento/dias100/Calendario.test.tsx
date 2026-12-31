import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Dias100, DiaDias100, FilaDias100 } from '@/shared/api/client'
import { Calendario } from './Calendario'

const dia = (fecha: string, resultado: DiaDias100['resultado'], pct: number | null = null): DiaDias100 => ({ fecha, resultado, pct })
const tecnico = (idTec: number, nombre: string, cambios: Partial<FilaDias100>): FilaDias100 => ({
  idTec, nombre, conObjetivo: true, jornadas: 100, racha: null, ultimoCorte: null, mejorRacha: null,
  esteMes: { al100: 0, medidos: 0 }, mesAnterior: { al100: 0, medidos: 0 }, mediaMes: null, mejorDia: null, rachas: [], meses: [], dias: [], ...cambios,
})
const DATOS: Dias100 = {
  hoy: '2026-12-29', desde: '2026-11-16', mes: '2026-12', mesActual: '2026-12', jornadasTramo: 20, festivos: ['2026-12-08', '2026-12-25'],
  tecnicos: [
    tecnico(2, 'Técnico B', {
      rachas: [{ desde: '2026-12-23', hasta: '2026-12-23', dias: 1, corte: '2026-12-24', pctCorte: 82 }],
      dias: [dia('2026-12-22', 'CORTA', 95), dia('2026-12-23', 'SUMA', 110), dia('2026-12-24', 'CORTA', 82)],
    }),
    tecnico(1, 'Técnico A', {
      rachas: [{ desde: '2026-12-22', hasta: '2026-12-28', dias: 4, corte: null, pctCorte: null }],
      dias: [
        dia('2026-12-04', 'TERMINADO', 78), dia('2026-12-22', 'SUMA', 107), dia('2026-12-23', 'SUMA', 155), dia('2026-12-24', 'SUMA', 100),
        dia('2026-12-25', 'FESTIVO'), dia('2026-12-28', 'SUMA', 118),
      ],
    }),
  ],
}
const pintar = (datos = DATOS, cargando = false) => {
  const onMes = vi.fn()
  render(<Calendario datos={datos} onMes={onMes} cargando={cargando} />)
  return onMes
}
const celda = (nombre: string, fecha: string) => screen.getByRole('gridcell', { name: new RegExp(`^${nombre}, ${fecha} de `) })
/** Los cuadros de una fila: el del día N es el N-1; el último, el total. */
const cuadros = (nombre: string) => within(screen.getByRole('rowheader', { name: new RegExp(`^${nombre}`) }).closest('tr')!).getAllByRole('gridcell')

describe('calendario de «Días al 100 %»', () => {
  it('una fila por técnico, de la A a la Z, con un cuadro por día y su total', () => {
    pintar()
    expect(screen.getByRole('grid', { name: 'Calendario de diciembre' })).toBeInTheDocument()
    expect(screen.getAllByRole('rowheader').map((c) => c.textContent?.slice(0, 9))).toEqual(['Técnico A', 'Técnico B'])
    const a = cuadros('Técnico A')
    expect(a).toHaveLength(32)
    expect(a[21]).toHaveTextContent('107')
    expect(a[21].firstElementChild).toHaveClass('cal100-c', 't100')
    expect(a[3]).toHaveTextContent('✓78')
    expect(a[28]).toHaveTextContent('hoy')
    expect(a[29]).toBeEmptyDOMElement()
    expect(a[31]).toHaveTextContent('4 de 5')
    expect(cuadros('Técnico B')[31]).toHaveTextContent('1 de 3')
  })
  it('subraya las rachas de dos días o más, también por el fin de semana', () => {
    pintar()
    const a = cuadros('Técnico A')
    expect(a[21]).toHaveClass('cal100-raya', 'cal100-raya-ini')
    expect(a[25]).toHaveClass('cal100-raya', 'cal100-finde')
    expect(a[27]).toHaveClass('cal100-raya', 'cal100-raya-fin')
    expect(cuadros('Técnico B')[22]).not.toHaveClass('cal100-raya')
  })
  it('las cabeceras dicen el día y si es festivo', () => {
    pintar()
    expect(screen.getByRole('columnheader', { name: 'martes 29' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'viernes 25, festivo' })).toBeInTheDocument()
  })
  it('al pasar por un día, su burbuja; al salir, se va', async () => {
    const user = userEvent.setup()
    pintar()
    await user.hover(celda('Técnico A', 'Miércoles 23'))
    const burbuja = screen.getByRole('tooltip')
    expect(burbuja).toHaveTextContent('Técnico A · Miércoles 23 de diciembre')
    expect(burbuja).toHaveTextContent('155 % de su objetivo')
    expect(burbuja).toHaveTextContent('Suma a la racha: van 2 días')
    await user.unhover(celda('Técnico A', 'Miércoles 23'))
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })
  it('con el teclado: una sola parada, flechas, Inicio y Fin, y Escape cierra la burbuja', async () => {
    const user = userEvent.setup()
    pintar()
    expect(screen.getAllByRole('gridcell').filter((c) => c.getAttribute('tabindex') === '0')).toEqual([celda('Técnico A', 'Martes 29')])
    await user.tab()
    await user.tab()
    expect(celda('Técnico A', 'Martes 29')).toHaveFocus()
    expect(screen.getByRole('tooltip')).toHaveTextContent('En curso')
    await user.keyboard('{ArrowLeft}')
    expect(celda('Técnico A', 'Lunes 28')).toHaveFocus()
    await user.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(celda('Técnico A', 'Jueves 24')).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(celda('Técnico B', 'Jueves 24')).toHaveFocus()
    expect(screen.getByRole('tooltip')).toHaveTextContent('Corta una racha de 1 día')
    expect(celda('Técnico B', 'Jueves 24')).toHaveAttribute('tabindex', '0')
    expect(celda('Técnico A', 'Martes 29')).toHaveAttribute('tabindex', '-1')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    await user.keyboard('{Home}')
    expect(celda('Técnico B', 'Martes 22')).toHaveFocus()
    expect(screen.getByRole('tooltip')).toHaveTextContent('No había racha que cortar')
    await user.keyboard('{End}')
    expect(celda('Técnico B', 'Martes 29')).toHaveFocus()
  })
  it('tocar un día lo deja elegido con su burbuja', async () => {
    const user = userEvent.setup()
    pintar()
    await user.click(celda('Técnico A', 'Viernes 4'))
    expect(celda('Técnico A', 'Viernes 4')).toHaveFocus()
    expect(screen.getByRole('tooltip')).toHaveTextContent('Tenía poca carga y la terminó toda.')
  })
  it('la leyenda; «sin objetivo», «sin datos» y «no trabaja», solo si salen', () => {
    pintar()
    for (const t of ['No llegó y le quedaba trabajo: corta la racha', 'Llegó al 100 %: suma', 'Ni suma ni rompe', 'poca carga, hecha', 'de 2 días o más']) {
      expect(screen.getByText(t)).toBeInTheDocument()
    }
    expect(screen.queryByText('sin objetivo')).not.toBeInTheDocument()
    expect(screen.queryByText('sin datos')).not.toBeInTheDocument()
    expect(screen.getByText('fin de semana')).toBeInTheDocument()
    expect(screen.queryByText('fin de semana o no trabaja')).not.toBeInTheDocument()
  })
  it('si alguien no trabaja un día, comparte muestra con el fin de semana', () => {
    pintar({ ...DATOS, tecnicos: [tecnico(1, 'Técnico A', { dias: [dia('2026-12-10', 'NO_LABORABLE')] })] })
    expect(screen.getByText('fin de semana o no trabaja')).toBeInTheDocument()
    expect(screen.queryByText('fin de semana')).not.toBeInTheDocument()
  })
})

describe('calendario: cambiar de mes', () => {
  it('en el mes actual solo se puede ir hacia atrás', async () => {
    const user = userEvent.setup()
    const onMes = pintar()
    expect(screen.getByText('Diciembre de 2026')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mes siguiente' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Mes actual' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Mes anterior' }))
    expect(onMes).toHaveBeenCalledExactlyOnceWith('2026-11')
  })
  it('en el primer mes con datos no hay más atrás, y se vuelve de uno en uno o al actual', async () => {
    const user = userEvent.setup()
    const onMes = pintar({ ...DATOS, mes: '2026-11', festivos: [], tecnicos: [tecnico(4, 'Técnico D', { dias: [dia('2026-11-17', 'SIN_OBJETIVO')] })] })
    expect(screen.getByText('Desde el 16/11')).toBeInTheDocument()
    expect(screen.getByText('sin objetivo')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mes anterior' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Mes siguiente' }))
    await user.click(screen.getByRole('button', { name: 'Mes actual' }))
    expect(onMes.mock.calls).toEqual([['2026-12'], ['2026-12']])
  })
  it('mientras llega otro mes no se pide otra vez', async () => {
    const user = userEvent.setup()
    const onMes = pintar(DATOS, true)
    expect(screen.getByRole('grid')).toHaveAttribute('aria-busy', 'true')
    await user.click(screen.getByRole('button', { name: 'Mes anterior' }))
    expect(onMes).not.toHaveBeenCalled()
  })
  it('un mes sin días medidos: los totales con guion y nada donde pararse', () => {
    pintar({ ...DATOS, mes: '2026-11', festivos: [], tecnicos: DATOS.tecnicos.map((t) => ({ ...t, dias: [] })) })
    const a = cuadros('Técnico A')
    expect(a).toHaveLength(31)
    expect(a[30]).toHaveTextContent('—')
    expect(screen.getAllByRole('gridcell').some((c) => c.hasAttribute('tabindex'))).toBe(false)
  })
  it('el primer día: solo «hoy», sin otros meses', () => {
    pintar({ ...DATOS, desde: null, tecnicos: DATOS.tecnicos.map((t) => ({ ...t, rachas: [], dias: [] })) })
    expect(screen.getAllByText('hoy')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Mes anterior' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Mes siguiente' })).toBeDisabled()
  })
})

describe('calendario: el foco al cambiar de mes', () => {
  function ConMes({ inicial }: { inicial: string }) {
    const [mes, setMes] = useState(inicial)
    return <Calendario datos={{ ...DATOS, mes }} onMes={setMes} cargando={false} />
  }
  it.each([
    ['2026-11', 'Mes actual', 'Diciembre de 2026'],
    ['2026-12', 'Mes anterior', 'Noviembre de 2026'],
    ['2026-11', 'Mes siguiente', 'Diciembre de 2026'],
  ])('desde %s con «%s» no se pierde: va al nombre del mes', async (inicial, boton, nombre) => {
    const user = userEvent.setup()
    render(<ConMes inicial={inicial} />)
    screen.getByRole('button', { name: boton }).focus()
    await user.keyboard('{Enter}')
    expect(document.body).not.toHaveFocus()
    expect(screen.getByText(nombre)).toHaveFocus()
  })
})
