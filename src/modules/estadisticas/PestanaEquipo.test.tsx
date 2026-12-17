import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { describe, expect, it } from 'vitest'
import type { EstEquipo } from '@/shared/api/client'
import { renderConProviders, SESION_ADMIN } from '@/test/render'
import { server } from '@/test/server'
import { Chispa } from './graficos'
import { PestanaEquipo } from './PestanaEquipo'
import { fila, kpi, periodo } from './test/datos'

const equipo: EstEquipo = {
  periodo: periodo({ festivos: [{ fecha: '2026-12-08', nombre: 'Inmaculada Concepcion' }], laborables: 4 }),
  anterior: periodo({ id: 'semana:2026-11-30', laborables: 5 }), calculadoA: '12:40',
  taller: kpi({ telefonosTotal: 356, telefonos: 330, telefonosExtra: 26, telefonosApoyo: 5, jornadas: 32, diasTrabajados: 4, puntosPorJornada: 15.1, telPorJornada: 9.7 }),
  tallerAnterior: kpi({ telefonosTotal: 448, diasTrabajados: 5, puntosPorJornada: 15.1 }), taller6m: kpi({ puntosPorJornada: 15 }),
  destacable: [{ tono: 'mal', nombre: 'Técnico A', texto: '12,0 puntos por jornada, un 25 % por debajo de sus 6 meses (16,0).' }],
  grupos: [{ id: 'grupo:reparacion', nombre: 'Reparación (batería, chasis y posventa)', total: kpi({ puntosPorJornada: 16 }), referencia: kpi(), tendencia: [15, 16, null, 16, 15, 16, 17, 16],
    tecnicos: [fila({ kpi: kpi({ telefonosTotal: 40, jornadas: 4, puntosPorJornada: 12 }), objetivo: { nivel: 16, resto: 17, objetivo: 16.5, mantener: false }, color: 'malo', cumple: false, tendencia: [16, 15, 16, 16, 15, 16, 14, 12] }),
               fila({ idTec: 3, nombre: 'Técnico P', papel: 'POSVENTA', kpi: kpi({ telefonosTotal: 20, jornadas: 4, puntosPorJornada: 7 }) })] }],
  apoyo: [], evolucion: { agrupacion: 'semana', etiquetas: ['2-nov', '9-nov'], series: [{ nombre: 'Técnico A', valores: [16, 15] }] }, revisar: [],
}

describe('Equipo (1.12.0)', () => {
  it('avisa del festivo, compara por día laborable y pinta cada técnico frente a su objetivo', async () => {
    server.use(http.get('*/api/estadisticas/equipo', () => HttpResponse.json(equipo)))
    renderConProviders(<PestanaEquipo periodo="semana:2026-12-07" agrupacion="semana" onAgrupacion={() => {}} />, { sesion: SESION_ADMIN })
    expect(await screen.findByText(/Este periodo incluye un festivo/)).toBeInTheDocument()
    const tel = screen.getByRole('region', { name: 'Teléfonos reparados' })
    expect(within(tel).getByText('por día laborable')).toBeInTheDocument()
    expect(within(tel).getByText('89')).toBeInTheDocument() // 356 / 4
    expect(within(tel).getByText('90')).toBeInTheDocument() // 448 / 5
    expect(screen.getByText('Técnico A', { selector: 'b' })).toBeInTheDocument() // lo más destacable
    const tabla = screen.getByRole('table', { name: 'Cada técnico, frente a su objetivo' })
    const a = within(tabla).getAllByText('Técnico A')[0].closest('tr') as HTMLElement
    expect(within(a).getByText('obj. 16,5')).toBeInTheDocument()
    expect(within(a).getByText('12,0').closest('td')).toHaveClass('bg-[#fde3e1]')
    expect(within(a).getByText('no cumple')).toBeInTheDocument()
    expect(within(within(tabla).getByText('Técnico P').closest('tr') as HTMLElement).getByText('sin objetivo de ritmo')).toBeInTheDocument()
    expect(within(tabla).getByText('Todo el grupo')).toBeInTheDocument()
  })

  it('sin periodo anterior ni objetivo: guiones, sin color y sin romperse', async () => {
    server.use(http.get('*/api/estadisticas/equipo', () => HttpResponse.json({ ...equipo, periodo: periodo(), anterior: null, tallerAnterior: null,
      grupos: [{ ...equipo.grupos[0], tecnicos: [fila({ kpi: kpi({ telefonosTotal: 40, jornadas: 4, puntosPorJornada: 12 }), objetivo: null, color: null, cumple: null })] }] })))
    renderConProviders(<PestanaEquipo periodo="semana:2026-12-07" agrupacion="semana" onAgrupacion={() => {}} />, { sesion: SESION_ADMIN })
    const tabla = await screen.findByRole('table', { name: 'Cada técnico, frente a su objetivo' })
    const a = within(tabla).getByText('Técnico A').closest('tr') as HTMLElement
    expect(within(a).getByText('sin datos suficientes')).toBeInTheDocument()
    expect(within(a).queryByText(/obj\./)).toBeNull()
    expect(within(a).getByText('12,0').closest('td')).not.toHaveClass('bg-[#fde3e1]')
    const tel = screen.getByRole('region', { name: 'Teléfonos reparados' })
    expect(within(tel).queryByText(/periodo anterior/)).toBeNull()
  })

  it('si falla, avisa dentro de la pestaña y «Reintentar» lo vuelve a pedir', async () => {
    let n = 0
    server.use(http.get('*/api/estadisticas/equipo', () => (++n === 1 ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(equipo))))
    renderConProviders(<PestanaEquipo periodo="semana:2026-12-07" agrupacion="semana" onAgrupacion={() => {}} />, { sesion: SESION_ADMIN })
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar este periodo')
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText(/Este periodo incluye un festivo/)).toBeInTheDocument()
    expect(n).toBe(2)
  })
})

describe('Chispa', () => {
  it('un hueco (null) corta la línea en dos tramos: no se une ni vale 0', () => {
    const { container } = render(<Chispa valores={[1, 2, null, 3, 4]} />)
    expect(container.querySelectorAll('polyline')).toHaveLength(2)
  })
  it('un punto aislado entre huecos se pinta como punto', () => {
    const { container } = render(<Chispa valores={[1, 2, null, 3, null, 5]} />)
    expect(container.querySelectorAll('polyline')).toHaveLength(1)
    expect(container.querySelectorAll('circle')).toHaveLength(2)
  })
  it('con menos de dos valores, guion', () => {
    render(<Chispa valores={[null, 3, null]} />)
    expect(screen.getByText('–')).toBeInTheDocument()
  })
})
