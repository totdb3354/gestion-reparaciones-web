import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, delay, http } from 'msw'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import type { EstDia } from '@/shared/api/client'
import { renderConProviders, SESION_ADMIN } from '@/test/render'
import { server } from '@/test/server'
import { PestanaDia } from './PestanaDia'
import { fila, grupo, kpi, periodo } from './test/datos'

const dia: EstDia = {
  dia: periodo({ id: 'dia:2026-12-15', tipo: 'dia', desde: '2026-12-15', hasta: '2026-12-15', enCurso: true, minJornadas: 0.5 }),
  hoy: true, hasta: '12:40', calculadoA: '12:40', diasReferencia: 7,
  taller: kpi({ telefonosTotal: 34, telefonos: 33, telefonosApoyo: 1, jornadas: 3.4, puntos: 56, puntosPorJornada: 16.5, telPorJornada: 9.8, puntosPorTelefono: 1.69 }),
  referencia: kpi({ telefonosTotal: 266, diasConTrabajo: 7, jornadas: 23.8, puntosPorJornada: 14.9, telPorJornada: 9.4 }),
  grupos: [grupo({
    tecnicos: [fila({ kpi: kpi({ telefonosTotal: 4, puntos: 10, jornadas: 0.5, puntosPorJornada: 19.1 }), referencia: kpi({ jornadas: 3, puntosPorJornada: 18.8 }) }),
               fila({ idTec: 3, nombre: 'Técnico P', kpi: kpi({ telefonosTotal: 2, jornadas: 0.5, puntosPorJornada: 6 }), referencia: kpi({ jornadas: 2, puntosPorJornada: 7.5 }) })] })],
  apoyo: [fila({ idTec: 5, nombre: 'Apoyo Y', papel: 'APOYO', kpi: kpi({ telefonosTotal: 1, puntos: 1 }) })],
  sinTrabajo: ['Cristal C'], festivosDespues: [], revisar: [],
}

describe('Hoy / Ayer (1.15.0)', () => {
  it('hoy en vivo, comparado hasta la misma hora, con quién hizo qué', async () => {
    server.use(http.get('*/api/estadisticas/dia', () => HttpResponse.json(dia)))
    renderConProviders(<PestanaDia fecha="2026-12-15" hoyIso="2026-12-15" />, { sesion: SESION_ADMIN })
    expect(await screen.findByText('Martes 15 de diciembre')).toBeInTheDocument()
    expect(screen.getByText('hoy, hasta las 12:40')).toBeInTheDocument()
    expect(screen.getByText(/foto de las 12:40/)).toBeInTheDocument()
    const tel = screen.getByRole('region', { name: 'Teléfonos reparados' })
    expect(within(tel).getByText('34')).toBeInTheDocument()
    expect(within(tel).getByText('media de los 7 martes anteriores hasta las 12:40')).toBeInTheDocument()
    expect(within(tel).getByText('38')).toBeInTheDocument() // 266 / 7
    const tabla = screen.getByRole('table', { name: 'Quién hizo qué ese día' })
    expect(within(tabla).getByText('19,1')).toBeInTheDocument()
    const p = within(within(tabla).getByText('Técnico P').closest('tr') as HTMLElement)
    expect(p.getByText('6,0')).toBeInTheDocument() // sin posventa: el ritmo y sus días salen siempre
    expect(p.getByText('7,5')).toBeInTheDocument()
    expect(within(tabla).getByText('Apoyo Y')).toBeInTheDocument()
    expect(within(tabla).getByRole('columnheader', { name: 'Horas extra' })).toBeInTheDocument() // sin horas extra, la columna sigue con «–»
    expect(screen.getByText(/Sin trabajo cerrado ese día:/).closest('p')).toHaveTextContent('Cristal C')
  })

  it('un solo grupo Taller; no sale «Línea de cristal» ni «Reparación (batería…)»', async () => {
    server.use(http.get('*/api/estadisticas/dia', () => HttpResponse.json(dia)))
    renderConProviders(<PestanaDia fecha="2026-12-15" hoyIso="2026-12-15" />, { sesion: SESION_ADMIN })
    const tabla = await screen.findByRole('table', { name: 'Quién hizo qué ese día' })
    expect(within(tabla).getByText('Taller')).toBeInTheDocument()
    expect(screen.queryByText(/Línea de cristal/)).toBeNull()
    expect(screen.queryByText(/Reparación \(batería/)).toBeNull()
    expect(screen.queryByText('posventa')).toBeNull()
  })

  it('una referencia nula (técnico sin días anteriores) sale con guion, no con un 0', async () => {
    server.use(http.get('*/api/estadisticas/dia', () => HttpResponse.json({ ...dia, dia: periodo({ id: 'dia:2026-12-14', tipo: 'dia', desde: '2026-12-14', hasta: '2026-12-14', minJornadas: 0.5 }), hoy: false, hasta: null,
      referencia: kpi({ diasConTrabajo: 0 }),
      grupos: [{ ...dia.grupos[0], tecnicos: [fila({ kpi: kpi({ telefonosTotal: 4, jornadas: 1, puntosPorJornada: 10 }), referencia: null })] }], apoyo: [] })))
    renderConProviders(<PestanaDia fecha="2026-12-14" hoyIso="2026-12-15" />, { sesion: SESION_ADMIN })
    expect(await screen.findByText('ayer')).toBeInTheDocument()
    const fila1 = within(screen.getByRole('table', { name: 'Quién hizo qué ese día' })).getByText('Técnico A').closest('tr') as HTMLElement
    expect(within(fila1).getByText('10,0')).toBeInTheDocument()
    expect(within(fila1).getAllByText('–').length).toBe(2) // sus días y horas extra
    expect(within(screen.getByRole('region', { name: 'Teléfonos reparados' })).getAllByText('–').length).toBeGreaterThan(0)
  })

  it('si falla, avisa dentro de la pestaña y «Reintentar» lo vuelve a pedir', async () => {
    let n = 0
    server.use(http.get('*/api/estadisticas/dia', () => (++n === 1 ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(dia))))
    renderConProviders(<PestanaDia fecha="2026-12-15" hoyIso="2026-12-15" />, { sesion: SESION_ADMIN })
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar este día')
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('Martes 15 de diciembre')).toBeInTheDocument()
    expect(n).toBe(2)
  })

  it('al cambiar de día se ve «Cargando…», no el título del anterior', async () => {
    server.use(http.get('*/api/estadisticas/dia', async ({ request }) => {
      if (new URL(request.url).searchParams.get('fecha') === '2026-12-14') {
        await delay(150)
        return HttpResponse.json({ ...dia, dia: periodo({ id: 'dia:2026-12-14', tipo: 'dia', desde: '2026-12-14', hasta: '2026-12-14' }), hoy: false, hasta: null })
      }
      return HttpResponse.json(dia)
    }))
    function Mando() {
      const [f, setF] = useState('2026-12-15')
      return <><button onClick={() => setF('2026-12-14')}>ir a ayer</button><PestanaDia fecha={f} hoyIso="2026-12-15" /></>
    }
    renderConProviders(<Mando />, { sesion: SESION_ADMIN })
    await screen.findByText('Martes 15 de diciembre')
    await userEvent.click(screen.getByText('ir a ayer'))
    expect(screen.getByText('Cargando…')).toBeInTheDocument()
    expect(screen.queryByText('Martes 15 de diciembre')).toBeNull()
    expect(await screen.findByText('Lunes 14 de diciembre')).toBeInTheDocument()
  })
})
