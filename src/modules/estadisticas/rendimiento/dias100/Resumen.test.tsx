import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Resumen } from './Resumen'
import { DATOS_100, PRIMER_DIA } from './test/datos100'

const boton = (nombre: string) => screen.getByRole('button', { name: nombre })
const celdas = (nombre: string) => within(boton(nombre).closest('tr')!).getAllByRole('cell').map((c) => c.textContent)
/** Los técnicos, en el orden de la pantalla (los botones que despliegan). */
const orden = () => screen.getAllByRole('button', { expanded: false }).map((b) => b.textContent?.slice(-1)).join('')

describe('resumen por técnico', () => {
  it('racha, récord, días al 100 %, media y mejor día', () => {
    render(<Resumen datos={DATOS_100} />)
    expect(screen.getByRole('table', { name: 'Resumen por técnico' })).toBeInTheDocument()
    expect(celdas('Técnico A')).toEqual(['▶Técnico A', '6 díasdesde el 18/12', '6 díasen curso', '14 de 1878 %', '5 de 1145 %', '106 %', '131 %22/12'])
    expect(celdas('Técnico B')).toEqual(['▶Técnico B', '0 díasacabó el 10/12', '4 días17/11 – 20/11', '3 de 1817 %', '7 de 1164 %', '88 %', '118 %19/11'])
    expect(celdas('Técnico C')).toEqual(['▶Técnico Csin objetivo todavía', '—', '—', '—', '—', '—', '—'])
    expect(screen.queryByText('Se llenará a partir de mañana')).not.toBeInTheDocument()
  })
  it('las cabeceras, en grupos y con lo que abarca cada mes', () => {
    render(<Resumen datos={DATOS_100} />)
    expect(screen.getAllByRole('columnheader').map((c) => c.textContent)).toEqual([
      'Racha', 'Días al 100 %', 'Porcentaje del día',
      'Técnico', 'Actual', 'Récord', 'Diciembrehasta el 28/12', 'Noviembredesde el 16/11', 'Media de diciembre', 'Mejor día',
    ])
  })
  it('se ordena por cada columna: de menor a mayor, de mayor a menor y otra vez de la A a la Z', async () => {
    const user = userEvent.setup()
    render(<Resumen datos={DATOS_100} />)
    expect(orden()).toBe('ABC')
    const actual = boton('Actual')
    expect(actual.closest('th')).not.toHaveAttribute('aria-sort')
    await user.click(actual)
    expect(actual.closest('th')).toHaveAttribute('aria-sort', 'ascending')
    expect(orden()).toBe('BAC')
    await user.click(actual)
    expect(actual.closest('th')).toHaveAttribute('aria-sort', 'descending')
    expect(orden()).toBe('ABC')
    await user.click(actual)
    expect(actual.closest('th')).not.toHaveAttribute('aria-sort')
    expect(orden()).toBe('ABC')
  })
  it('al desplegar, con el teclado también, salen sus rachas y su mejor tramo; vale más de uno a la vez', async () => {
    const user = userEvent.setup()
    render(<Resumen datos={DATOS_100} />)
    boton('Técnico A').focus()
    await user.keyboard('{Enter}')
    expect(boton('Técnico A')).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('table', { name: 'Rachas de Técnico A' })).toBeInTheDocument()
    await user.click(boton('Técnico B'))
    expect(screen.getByRole('table', { name: 'Rachas de Técnico B' })).toBeInTheDocument()
    await user.click(boton('Técnico A'))
    expect(screen.queryByRole('table', { name: 'Rachas de Técnico A' })).not.toBeInTheDocument()
  })
  it('el primer día', () => {
    render(<Resumen datos={PRIMER_DIA} />)
    expect(screen.getByText('Se llenará a partir de mañana')).toBeInTheDocument()
    expect(celdas('Técnico A')).toEqual(['▶Técnico A', '—', '—', '—', '—', '—', '—'])
    expect(screen.getByRole('columnheader', { name: /^Diciembre/ })).toHaveTextContent('empieza hoy')
    expect(screen.getByRole('columnheader', { name: /^Noviembre/ })).toHaveTextContent('sin histórico')
  })
})

describe('resumen en el móvil', () => {
  afterEach(() => vi.unstubAllGlobals())
  const movil = () => vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(width < 48rem)', media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false }))

  it('una tarjeta por técnico, sin tabla', async () => {
    movil()
    const user = userEvent.setup()
    render(<Resumen datos={DATOS_100} />)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    const a = screen.getByRole('article', { name: 'Técnico A' })
    expect(within(a).getAllByRole('term').map((d) => d.textContent)).toEqual([
      'Racha actual', 'Récord', 'Días al 100 % en diciembre', 'Días al 100 % en noviembre', 'Media de diciembre', 'Mejor día',
    ])
    expect(within(a).getAllByRole('definition')[2]).toHaveTextContent('14 de 18 78 %')
    // Sin nada medido, solo el nombre y por qué.
    const c = screen.getByRole('article', { name: 'Técnico C' })
    expect(within(c).queryAllByRole('term')).toHaveLength(0)
    expect(within(c).getByText('sin objetivo todavía')).toBeInTheDocument()
    await user.click(within(a).getByRole('button', { name: 'Técnico A' }))
    expect(within(a).getByRole('table', { name: 'Rachas de Técnico A' })).toBeInTheDocument()
  })
  it('al venir del escritorio, «Ordenar por» solo nombra una columna si el orden es el suyo', async () => {
    let estrecha = false
    const avisos = new Set<() => void>()
    vi.stubGlobal('matchMedia', (q: string) => ({ get matches() { return estrecha }, media: q, addEventListener: (_: string, f: () => void) => avisos.add(f), removeEventListener: (_: string, f: () => void) => avisos.delete(f) }))
    const girar = (a: boolean) => act(() => { estrecha = a; avisos.forEach((f) => f()) })
    const user = userEvent.setup()
    render(<Resumen datos={DATOS_100} />)
    const enMovil = () => {
      girar(true)
      const texto = screen.getByRole('combobox', { name: 'Ordenar por' }).textContent
      girar(false)
      return texto
    }
    expect(enMovil()).toBe('Técnico')
    await user.click(boton('Actual'))
    expect(enMovil()).toBe('Elegir')
    await user.click(boton('Actual'))
    expect(enMovil()).toBe('Racha actual')
    await user.click(boton('Técnico'))
    expect(enMovil()).toBe('Elegir')
    await user.click(boton('Técnico'))
    expect(enMovil()).toBe('Elegir')
  })
  it('se ordena con «Ordenar por»', async () => {
    movil()
    const user = userEvent.setup()
    render(<Resumen datos={DATOS_100} />)
    const nombres = () => screen.getAllByRole('article').map((x) => x.getAttribute('aria-label')?.slice(-1)).join('')
    expect(nombres()).toBe('ABC')
    await user.click(screen.getByRole('combobox', { name: 'Ordenar por' }))
    await user.click(screen.getByRole('button', { name: 'Días al 100 % en noviembre, de más a menos' }))
    expect(nombres()).toBe('BAC')
    await user.click(screen.getByRole('combobox', { name: 'Ordenar por' }))
    await user.click(screen.getByRole('button', { name: 'Técnico, de la A a la Z' }))
    expect(nombres()).toBe('ABC')
  })
})
