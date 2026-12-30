import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { describe, expect, it } from 'vitest'
import type { EstMetodo } from '@/shared/api/client'
import { renderConProviders, SESION_ADMIN } from '@/test/render'
import { server } from '@/test/server'
import { PestanaMetodo } from './PestanaMetodo'

const metodo: EstMetodo = {
  calculadoA: '12:40', datosDesde: '2026-06-11', ultimoCierre: '15/12/2026 12:31',
  controles: [
    { estado: 'REVISAR', control: 'Técnicos con muchos menos días de lo normal en la última semana', valor: '1', umbral: '0', detalle: 'Técnico B: 0 días (lo normal, 5).' },
    { estado: 'OK', control: 'Líneas duplicadas quitadas', valor: '14', umbral: 'informativo', detalle: '' },
  ],
  objetivos: [
    { idTec: 1, nombre: 'Técnico A', grupo: 'taller', papel: 'TALLER', objetivo: { nivel: 15, racha: 16, objetivo: 17.8 } },
    { idTec: 2, nombre: 'Técnico N', grupo: 'taller', papel: 'TALLER', objetivo: null },
  ],
  calibracion: [
    { tarea: 'Batería', puntos: 1, estandarMin: 15, medidoMin: 20, desviacionPct: 33.3, base: '4 técnicos', porUnidades: false },
    { tarea: 'Chasis', puntos: 3, estandarMin: 45, medidoMin: null, desviacionPct: null, base: 'sin datos suficientes', porUnidades: false },
  ],
  anotacion: [
    { ambitoId: 'tec:1', nombre: 'Técnico A', media: false, telefonos: 120, lineasPorTelefono: 1.5, pctTareaComentada: 30, pctLavado: 6, lavadoFrenteEsperado: 1, abrirCerrarPor100: 7, pctOtroSinComentario: 2 },
    { ambitoId: 'tec:2', nombre: 'Técnico N', media: false, telefonos: 0, lineasPorTelefono: null, pctTareaComentada: null, pctLavado: null, lavadoFrenteEsperado: null, abrirCerrarPor100: null, pctOtroSinComentario: null },
    { ambitoId: 'grupo:taller', nombre: 'Media del taller', media: true, telefonos: 600, lineasPorTelefono: 1.5, pctTareaComentada: 18, pctLavado: 6, lavadoFrenteEsperado: 1, abrirCerrarPor100: 7, pctOtroSinComentario: 3 },
  ],
  proximosFestivos: [{ fecha: '2026-12-25', nombre: 'Natividad del Senor' }],
}

describe('Datos y método (1.15.0)', () => {
  it('controles, objetivos, calibración, cómo anota, festivos y glosario', async () => {
    server.use(http.get('*/api/estadisticas/metodo', () => HttpResponse.json(metodo)), http.get('*/api/valores-dificultad', () => HttpResponse.json([])))
    renderConProviders(<PestanaMetodo />, { sesion: SESION_ADMIN })
    const controles = await screen.findByRole('table', { name: 'Controles de los datos' })
    expect(within(controles).getByText('REVISAR')).toBeInTheDocument()
    const obj = screen.getByRole('table', { name: 'Objetivos de cada técnico' })
    expect(within(obj).getByText('Técnico A')).toBeInTheDocument()
    const cal = screen.getByRole('table', { name: 'Calibración de los puntos' })
    expect(within(cal).getByText('+33 %')).toHaveClass('bg-(--est-bad)')
    expect(within(cal).getByText('sin datos suficientes')).toBeInTheDocument()
    const anota = screen.getByRole('table', { name: 'Cómo anota cada técnico' })
    expect(within(anota).getByText('30 %')).toHaveClass('bg-(--est-bad)') // 30 ≥ 1,5 × 18
    expect(screen.getByText('Viernes 25 de diciembre de 2026')).toBeInTheDocument()
    expect(screen.getByText('Cómo se calcula cada dato (glosario)')).toBeInTheDocument()
  })

  it('avisa de que guardar marca a mano los valores del ERP y dónde devolverlos', async () => {
    server.use(http.get('*/api/estadisticas/metodo', () => HttpResponse.json(metodo)), http.get('*/api/valores-dificultad', () => HttpResponse.json([])))
    renderConProviders(<PestanaMetodo />, { sesion: SESION_ADMIN })
    const nota = (await screen.findByText(/Guardar aquí marca como «puesto a mano»/)).closest('div,p') as HTMLElement
    expect(nota).toHaveTextContent('devolver uno al valor del ERP, usa el botón «↺ ERP» en Estadísticas › Carga por puntos › Puntos')
  })

  it('la tabla de objetivos enseña nivel, mejor tramo y objetivo, sin «mantener»', async () => {
    server.use(http.get('*/api/estadisticas/metodo', () => HttpResponse.json(metodo)), http.get('*/api/valores-dificultad', () => HttpResponse.json([])))
    renderConProviders(<PestanaMetodo />, { sesion: SESION_ADMIN })
    const t = await screen.findByRole('table', { name: 'Objetivos de cada técnico' })
    for (const c of ['Nivel del año', 'Mejor tramo', 'Objetivo de puntos/jornada']) expect(within(t).getByRole('columnheader', { name: c })).toBeInTheDocument()
    expect(within(t).getByText('16,0')).toBeInTheDocument()
    expect(within(t).queryByText(/mantener/)).not.toBeInTheDocument()
  })

  it('la nota de objetivos no da un número fijo de jornadas y dice que el mes guarda sus valores desde el día 1', async () => {
    server.use(http.get('*/api/estadisticas/metodo', () => HttpResponse.json(metodo)), http.get('*/api/valores-dificultad', () => HttpResponse.json([])))
    renderConProviders(<PestanaMetodo />, { sesion: SESION_ADMIN })
    const nota = await screen.findByText(/^Un solo objetivo en todo el ERP/)
    expect(nota).toHaveTextContent('sus mejores N jornadas seguidas del último año: las que fija Carga por puntos › Objetivos, 20 de partida')
    expect(nota).toHaveTextContent('Se calcula el día 1 de cada mes con los valores de Objetivos de ese día, que quedan guardados para todo el mes')
    expect(nota).toHaveTextContent('lo que se guarde en Objetivos cuenta desde el día 1 del mes siguiente')
    expect(nota).not.toHaveTextContent('sus mejores 20 jornadas')
    expect(nota).toHaveTextContent('((su mejor semana + su mejor tramo) ÷ 2, o su mejor tramo si no tiene semana válida o su semana queda por debajo)')
  })

  it('un solo grupo Taller; no sale «Línea de cristal» ni «Reparación (batería…)»', async () => {
    server.use(http.get('*/api/estadisticas/metodo', () => HttpResponse.json(metodo)), http.get('*/api/valores-dificultad', () => HttpResponse.json([])))
    renderConProviders(<PestanaMetodo />, { sesion: SESION_ADMIN })
    const obj = await screen.findByRole('table', { name: 'Objetivos de cada técnico' })
    expect(within(obj).getAllByRole('row').map((r) => r.textContent)).toEqual([
      'TécnicoNivel del añoMejor tramoObjetivo de puntos/jornada', 'Taller', 'Técnico A15,016,017,8', 'Técnico Nsin datos suficientes',
    ])
    expect(screen.queryByText(/Línea de cristal/)).toBeNull()
    expect(screen.queryByText(/Reparación \(batería/)).toBeNull()
    expect(screen.queryByText(/posventa/i)).toBeNull()
    // El cristal se mide en los días de glass (Tarea 30), no en un grupo.
    expect(screen.getByText(/Cristal: cristales por día de 8 horas en los días de glass \(días con el 90 % o más de sus puntos en glass, marco y láser\) frente a la referencia de 12\./)).toBeInTheDocument()
  })

  it('los nulos son guiones, nunca 0, y sin objetivo se dice', async () => {
    server.use(http.get('*/api/estadisticas/metodo', () => HttpResponse.json(metodo)), http.get('*/api/valores-dificultad', () => HttpResponse.json([])))
    renderConProviders(<PestanaMetodo />, { sesion: SESION_ADMIN })
    const obj = await screen.findByRole('table', { name: 'Objetivos de cada técnico' })
    const n = within(obj).getByText('Técnico N').closest('tr') as HTMLElement
    expect(within(n).getByText('sin datos suficientes')).toBeInTheDocument()
    expect(within(n).queryByText('0,0')).not.toBeInTheDocument()
    const a = within(obj).getByText('Técnico A').closest('tr') as HTMLElement
    expect(within(a).getByText('16,0')).toBeInTheDocument()
    const cal = screen.getByRole('table', { name: 'Calibración de los puntos' })
    const chasis = within(cal).getByText('Chasis').closest('tr') as HTMLElement
    expect(within(chasis).getByText('45 min')).toBeInTheDocument()
    expect(within(chasis).getAllByText('–')).toHaveLength(2) // medido y desviación, no «0 min» ni «0 %»
    const anota = screen.getByRole('table', { name: 'Cómo anota cada técnico' })
    const fn = within(anota).getByText('Técnico N').closest('tr') as HTMLElement
    expect(within(fn).getAllByText('–')).toHaveLength(6)
    expect(within(fn).queryByText(/^0/)).not.toBeInTheDocument()
  })

  it('la fecha de inicio sale del dato, «festivos» está en el cálculo y sin festivos hay un aviso', async () => {
    server.use(http.get('*/api/estadisticas/metodo', () => HttpResponse.json({ ...metodo, datosDesde: '2026-07-01', proximosFestivos: [] })),
      http.get('*/api/valores-dificultad', () => HttpResponse.json([])))
    renderConProviders(<PestanaMetodo />, { sesion: SESION_ADMIN })
    expect(await screen.findByText(/trabajos cerrados desde el miércoles 1 de julio de 2026/)).toBeInTheDocument()
    expect(screen.getByText(/papeles, festivos u horarios/)).toBeInTheDocument()
    expect(screen.getByText('No hay festivos próximos en el calendario')).toBeInTheDocument()
    expect(screen.queryByRole('table', { name: 'Calendario de festivos' })).not.toBeInTheDocument()
  })

  it('si falla la carga, un solo aviso con «Reintentar» y recarga', async () => {
    let ok = false
    server.use(
      http.get('*/api/estadisticas/metodo', () => (ok ? HttpResponse.json(metodo) : HttpResponse.json({ message: 'no' }, { status: 422 }))),
      http.get('*/api/valores-dificultad', () => HttpResponse.json([])),
    )
    renderConProviders(<PestanaMetodo />, { sesion: SESION_ADMIN })
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar los datos y el método')
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument() // sin el diálogo general
    ok = true
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('table', { name: 'Controles de los datos' })).toBeInTheDocument()
  })
})
