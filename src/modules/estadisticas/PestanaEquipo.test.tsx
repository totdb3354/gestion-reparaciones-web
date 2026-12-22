import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, delay, http } from 'msw'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import type { Agrupacion } from './api'
import type { EstEquipo } from '@/shared/api/client'
import { renderConProviders, SESION_ADMIN } from '@/test/render'
import { server } from '@/test/server'
import { Chispa, Lineas } from './graficos'
import { PestanaEquipo } from './PestanaEquipo'
import { fila, grupo, kpi, periodo } from './test/datos'

const equipo: EstEquipo = {
  periodo: periodo({ festivos: [{ fecha: '2026-12-08', nombre: 'Inmaculada Concepcion' }], laborables: 4 }),
  anterior: periodo({ id: 'semana:2026-11-30', laborables: 5 }), calculadoA: '12:40',
  taller: kpi({ telefonosTotal: 356, telefonos: 330, telefonosExtra: 26, telefonosApoyo: 5, jornadas: 32, diasTrabajados: 3, puntosPorJornada: 15.1, telPorJornada: 9.7 }),
  tallerAnterior: kpi({ telefonosTotal: 448, diasTrabajados: 3, puntosPorJornada: 15.1 }), taller6m: kpi({ puntosPorJornada: 15 }),
  destacable: [{ tono: 'mal', nombre: 'Técnico A', texto: '12,0 puntos por jornada, un 25 % por debajo de sus 6 meses (16,0).' }],
  grupos: [grupo({ total: kpi({ puntosPorJornada: 16 }), tendencia: [15, 16, null, 16, 15, 16, 17, 16],
    tecnicos: [fila({ kpi: kpi({ telefonosTotal: 40, jornadas: 4, puntosPorJornada: 12 }), objetivo: { nivel: 16, resto: 17, objetivo: 16.5, mantener: false }, color: 'malo', cumple: false, tendencia: [16, 15, 16, 16, 15, 16, 14, 12] }),
               fila({ idTec: 3, nombre: 'Técnico P', kpi: kpi({ telefonosTotal: 20, jornadas: 4, puntosPorJornada: 7 }) })] })],
  apoyo: [], evolucion: { agrupacion: 'semana', etiquetas: ['2-nov', '9-nov'], series: [{ nombre: 'Técnico A', valores: [16, 15] }] }, revisar: [],
}

describe('Equipo (1.15.0)', () => {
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
    expect(within(a).getByText('12,0').closest('td')).toHaveClass('bg-(--est-bad)')
    expect(within(a).getByText('no cumple')).toBeInTheDocument()
    expect(within(within(tabla).getByText('Técnico P').closest('tr') as HTMLElement).getByText('sin datos suficientes')).toBeInTheDocument()
    expect(within(tabla).getByText('Todo el equipo')).toBeInTheDocument()
  })

  it('un solo grupo Taller; no sale «Línea de cristal» ni «Reparación (batería…)»', async () => {
    server.use(http.get('*/api/estadisticas/equipo', () => HttpResponse.json(equipo)))
    renderConProviders(<PestanaEquipo periodo="semana:2026-12-07" agrupacion="semana" onAgrupacion={() => {}} />, { sesion: SESION_ADMIN })
    const tabla = await screen.findByRole('table', { name: 'Cada técnico, frente a su objetivo' })
    expect(within(tabla).getByText('Taller')).toBeInTheDocument()
    expect(within(tabla).queryByText('Todo el grupo')).toBeNull()
    expect(screen.queryByText(/Línea de cristal/)).toBeNull()
    expect(screen.queryByText(/Reparación \(batería/)).toBeNull()
    expect(screen.queryByText(/posventa/i)).toBeNull()
  })

  it('los datos a revisar salen en una línea, con cuántos son y el botón a Datos y método (no el detalle)', async () => {
    const control = (n: number) => ({ estado: 'REVISAR', control: `Control ${n}`, valor: '1', umbral: '0', detalle: `Detalle largo ${n}` })
    server.use(http.get('*/api/estadisticas/equipo', () => HttpResponse.json({ ...equipo, revisar: [control(1), control(2)] })))
    renderConProviders(<PestanaEquipo periodo="semana:2026-12-07" agrupacion="semana" onAgrupacion={() => {}} />, { sesion: SESION_ADMIN })
    expect(await screen.findByText('2 datos a revisar')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver en Datos y método' })).toHaveAttribute('href', '/estadisticas/metodo')
    expect(screen.queryByText(/Detalle largo/)).toBeNull()
  })

  it('sin periodo anterior ni objetivo: guiones, sin color y sin romperse', async () => {
    server.use(http.get('*/api/estadisticas/equipo', () => HttpResponse.json({ ...equipo, periodo: periodo(), anterior: null, tallerAnterior: null,
      grupos: [{ ...equipo.grupos[0], tecnicos: [fila({ kpi: kpi({ telefonosTotal: 40, jornadas: 4, puntosPorJornada: 12 }), objetivo: null, color: null, cumple: null })] }] })))
    renderConProviders(<PestanaEquipo periodo="semana:2026-12-07" agrupacion="semana" onAgrupacion={() => {}} />, { sesion: SESION_ADMIN })
    const tabla = await screen.findByRole('table', { name: 'Cada técnico, frente a su objetivo' })
    const a = within(tabla).getByText('Técnico A').closest('tr') as HTMLElement
    expect(within(a).getByText('sin datos suficientes')).toBeInTheDocument()
    expect(within(a).queryByText(/obj\./)).toBeNull()
    expect(within(a).getByText('12,0').closest('td')).not.toHaveClass('bg-(--est-bad)')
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

const montar = (e: EstEquipo = equipo) => {
  server.use(http.get('*/api/estadisticas/equipo', () => HttpResponse.json(e)))
  renderConProviders(<PestanaEquipo periodo="semana:2026-12-07" agrupacion="semana" onAgrupacion={() => {}} />, { sesion: SESION_ADMIN })
}
const conTecnico = (f: Partial<Parameters<typeof fila>[0]>): EstEquipo => ({ ...equipo, grupos: [{ ...equipo.grupos[0], tecnicos: [fila(f)] }] })

function Mando() {
  const [periodo, setPeriodo] = useState('semana:2026-12-07')
  const [agrupacion, setAgrupacion] = useState<Agrupacion>('semana')
  return (
    <>
      <button onClick={() => setPeriodo('semana:2026-11-30')}>otro periodo</button>
      <PestanaEquipo periodo={periodo} agrupacion={agrupacion} onAgrupacion={setAgrupacion} />
    </>
  )
}

const OBJ = { nivel: 16, resto: 17, objetivo: 16.5, mantener: false }

describe('Equipo: cargas, laborables y casos de la tabla', () => {
  it('al cambiar solo la agrupación, las tarjetas y el panel abierto siguen en pantalla', async () => {
    server.use(http.get('*/api/estadisticas/equipo', async ({ request }) => {
      if (new URL(request.url).searchParams.get('agrupacion') === 'mes') await delay(150)
      return HttpResponse.json(equipo)
    }))
    renderConProviders(<Mando />, { sesion: SESION_ADMIN })
    await screen.findByText(/Este periodo incluye un festivo/)
    await userEvent.click(screen.getByText('Evolución por técnico'))
    expect((screen.getByText('Evolución por técnico').closest('details') as HTMLDetailsElement).open).toBe(true)
    await userEvent.selectOptions(screen.getByLabelText('Agrupar por'), 'mes')
    expect(screen.queryByText('Cargando…')).toBeNull()
    expect(screen.getByRole('region', { name: 'Teléfonos reparados' })).toBeInTheDocument()
    expect(screen.getByText('Cargando la evolución…')).toBeInTheDocument()
    expect((screen.getByText('Evolución por técnico').closest('details') as HTMLDetailsElement).open).toBe(true)
    await waitFor(() => expect(screen.queryByText('Cargando la evolución…')).toBeNull())
    expect((screen.getByText('Evolución por técnico').closest('details') as HTMLDetailsElement).open).toBe(true)
  })

  it('al cambiar de periodo se ve «Cargando…», no el título del anterior', async () => {
    server.use(http.get('*/api/estadisticas/equipo', async ({ request }) => {
      if (new URL(request.url).searchParams.get('periodo') === 'semana:2026-11-30') {
        await delay(150)
        return HttpResponse.json({ ...equipo, periodo: periodo({ id: 'semana:2026-11-30', etiqueta: 'Semana del 30-nov al 6-dic' }) })
      }
      return HttpResponse.json({ ...equipo, periodo: periodo({ id: 'semana:2026-12-07', etiqueta: 'Semana del 7-dic al 13-dic' }) })
    }))
    renderConProviders(<Mando />, { sesion: SESION_ADMIN })
    await screen.findByText(/Semana del 7-dic al 13-dic/)
    await userEvent.click(screen.getByText('otro periodo'))
    expect(screen.getByText('Cargando…')).toBeInTheDocument()
    expect(screen.queryByText(/Semana del 7-dic al 13-dic/)).toBeNull()
    expect(await screen.findByText(/Semana del 30-nov al 6-dic/)).toBeInTheDocument()
  })

  it('mismos días laborables y distintos días trabajados: sin comparación por día', async () => {
    montar({ ...equipo, periodo: periodo({ laborables: 5 }), anterior: periodo({ id: 'semana:2026-11-30', laborables: 5 }),
      taller: { ...equipo.taller, diasTrabajados: 4 }, tallerAnterior: { ...(equipo.tallerAnterior as NonNullable<EstEquipo['tallerAnterior']>), diasTrabajados: 5 } })
    const tel = await screen.findByRole('region', { name: 'Teléfonos reparados' })
    expect(within(tel).queryByText('por día laborable')).toBeNull()
    expect(within(tel).getByText('periodo anterior (5 días)')).toBeInTheDocument()
  })

  it('semana con festivo (4 frente a 5 laborables): compara por día laborable', async () => {
    montar()
    const tel = await screen.findByRole('region', { name: 'Teléfonos reparados' })
    expect(within(tel).getByText('periodo anterior (5 días)')).toBeInTheDocument()
    expect(within(tel).getByText('por día laborable')).toBeInTheDocument()
  })

  it('sin objetivo: sin color y sin «obj.»', async () => {
    montar(conTecnico({ kpi: kpi({ telefonosTotal: 40, jornadas: 4, puntosPorJornada: 12 }), objetivo: null, color: 'malo', cumple: null }))
    const a = (await screen.findByText('Técnico A', { selector: 'td' })).closest('tr') as HTMLElement
    expect(within(a).getByText('12,0').closest('td')).not.toHaveClass('bg-(--est-bad)')
    expect(within(a).queryByText(/obj\./)).toBeNull()
  })

  it('con objetivo pero cumple nulo: «sin datos suficientes», no «no cumple»', async () => {
    montar(conTecnico({ kpi: kpi({ telefonosTotal: 40, jornadas: 4, puntosPorJornada: 12 }), objetivo: OBJ, color: null, cumple: null }))
    const a = (await screen.findByText('Técnico A', { selector: 'td' })).closest('tr') as HTMLElement
    expect(within(a).getByText('sin datos suficientes')).toBeInTheDocument()
    expect(within(a).queryByText('no cumple')).toBeNull()
  })

  it('por debajo del volumen mínimo: guion, «pocas jornadas» y sin color', async () => {
    montar(conTecnico({ kpi: kpi({ telefonosTotal: 3, jornadas: 1, puntosPorJornada: 12 }), objetivo: OBJ, color: 'malo', cumple: false }))
    const a = (await screen.findByText('Técnico A', { selector: 'td' })).closest('tr') as HTMLElement
    expect(within(a).getByText('pocas jornadas')).toBeInTheDocument()
    expect(within(a).queryByText('12,0')).toBeNull()
    expect(within(a).getAllByText('–').length).toBeGreaterThan(0)
  })

})

describe('Lineas', () => {
  it('sin series o sin etiquetas, «Sin datos»', () => {
    render(<Lineas etiquetas={[]} series={[]} />)
    expect(screen.getByText('Sin datos')).toBeInTheDocument()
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
