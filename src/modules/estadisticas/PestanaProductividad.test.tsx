import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, delay, http } from 'msw'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import type { EstProductividad } from '@/shared/api/client'
import { renderConProviders, SESION_ADMIN } from '@/test/render'
import { server } from '@/test/server'
import type { Agrupacion } from './api'
import { PestanaProductividad } from './PestanaProductividad'
import { fila, kpi, periodo } from './test/datos'

const cat = (c: Partial<Record<string, number>>) => ({ Chasis: 0, Batería: 0, Cristal: 0, Pantalla: 0, 'Otras piezas': 0,
  'Tareas con comentario': 0, Pulido: 0, 'Abrir y cerrar': 0, Láser: 0, ...c })

const prod: EstProductividad = {
  periodo: periodo(), anterior: null, calculadoA: '12:40',
  taller: kpi({ jornadas: 29.4, telefonos: 288, telPorJornada: 9.8, puntos: 447, puntosPorJornada: 15.2, puntosPorTelefono: 1.55, horasExtra: 36, puntosExtra: 75, puntosPorHoraExtra: 2.1, puntosPorHora: 1.9, pctPuntosExtra: 14, telefonosExtra: 42 }),
  tallerAnterior: null, taller6m: kpi({ puntosPorJornada: 15 }),
  grupos: [{ id: 'grupo:reparacion', nombre: 'Reparación (batería, chasis y posventa)', total: kpi({ telefonos: 199, jornadas: 20 }), referencia: kpi(), tendencia: null,
    tecnicos: [fila({ kpi: kpi({ telefonos: 37, jornadas: 3.9, telPorJornada: 9.5, puntosPorJornada: 18.4, puntosPorTelefono: 1.93 }), referencia: kpi({ puntosPorJornada: 17.9 }) })] }],
  composicion: [{ ambitoId: 'tec:1', nombre: 'Técnico A', media: false, total: 18.4, porCategoria: cat({ Chasis: 6, Batería: 9, Pantalla: 3.4 }) },
                { ambitoId: 'grupo:reparacion', nombre: 'Reparación (batería, chasis y posventa)', media: true, total: 16.9, porCategoria: cat({ Chasis: 5, Batería: 9, Pantalla: 2.9 }) }],
  horasExtra: [{ idTec: 1, nombre: 'Técnico A', apoyo: false, kpi: kpi({ horasExtra: 6.9, telefonosExtra: 9, puntosExtra: 14.5, puntosPorHoraExtra: 2.1, puntosPorHora: 2.3 }) }],
  ritmo: { curva: [{ hora: '08:30', puntosPorHora: 2, horasPresencia: 30 }, { hora: '09:00', puntosPorHora: 2.1, horasPresencia: 31 }],
    taller: { idTec: null, nombre: 'Todo el taller', fiable: true, motivo: '', manana: 2.04, mediodia: 1.95, tarde: 1.49, tardeFrenteManana: -27, dias: 60 },
    tecnicos: [{ idTec: 1, nombre: 'Técnico A', fiable: true, motivo: '', manana: 2.2, mediodia: 2.1, tarde: 2.1, tardeFrenteManana: -5, dias: 28 },
               { idTec: 2, nombre: 'Técnico B', fiable: false, motivo: 'cierra por tandas', manana: null, mediodia: null, tarde: null, tardeFrenteManana: null, dias: 21 }],
    meses: [], ultimaTaller: { idTec: null, nombre: 'Todo el taller', ultimaMediana: '17:14', pctSinCierreDesde1700: 33, pctSinCierreDesde1730: 68, puntosHora1718: 1.02, puntosHora173018: 0.41, frenteManana: -50, dias: 20 },
    ultimaTecnicos: [] },
  evolucionRitmo: { agrupacion: 'semana', etiquetas: ['2-nov'], series: [{ nombre: 'Puntos por jornada', valores: [15] }, { nombre: 'Teléfonos por jornada', valores: [9.7] }] },
  revisar: [],
}

const montar = (e: EstProductividad = prod) => {
  server.use(http.get('*/api/estadisticas/productividad', () => HttpResponse.json(e)))
  renderConProviders(<PestanaProductividad periodo="semana:2026-12-07" agrupacion="semana" onAgrupacion={() => {}} />, { sesion: SESION_ADMIN })
}

function Mando() {
  const [per, setPer] = useState('semana:2026-12-07')
  const [agr, setAgr] = useState<Agrupacion>('semana')
  return (
    <>
      <button onClick={() => setPer('semana:2026-11-30')}>otro periodo</button>
      <PestanaProductividad periodo={per} agrupacion={agr} onAgrupacion={setAgr} />
    </>
  )
}

describe('Productividad (1.14.0)', () => {
  it('tarjetas, por técnico, de dónde salen los puntos, horas extra y ritmo del día', async () => {
    montar()
    expect(await screen.findByRole('region', { name: 'Horas extra' })).toBeInTheDocument()
    expect(within(screen.getByRole('table', { name: 'Por técnico' })).getByText('18,4')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Técnico A: 18,4 puntos por jornada/ })).toBeInTheDocument()
    expect(within(screen.getByRole('table', { name: 'Horas extra' })).getByText('2,10')).toBeInTheDocument()
    expect(screen.getByText(/el taller rinde/)).toHaveTextContent('−27 %')
    const ritmoTabla = screen.getByRole('table', { name: 'Rendimiento a lo largo del día' })
    expect(within(ritmoTabla).getByText('cierra por tandas')).toBeInTheDocument()
    expect(screen.getByText(/El último cierre del día suele ser/)).toHaveTextContent('17:14')
  })

  it('las barras son proporcionales al máximo y cada tramo a su parte del total', async () => {
    montar()
    const a = await screen.findByRole('img', { name: /Técnico A: 18,4/ })
    const media = screen.getByRole('img', { name: /Reparación \(batería, chasis y posventa\): 16,9/ })
    expect(a).toHaveStyle({ width: '100%' })
    expect(media.style.width).toBe(`${(16.9 / 18.4) * 100}%`)
    expect((a.children[0] as HTMLElement).style.width).toBe(`${(6 / 18.4) * 100}%`) // Chasis primero
    expect(a.children).toHaveLength(3) // sin tramos de 0
  })

  it('sin horas extra: ni tarjeta ni tabla', async () => {
    montar({ ...prod, taller: { ...prod.taller, horasExtra: 0 }, horasExtra: [] })
    await screen.findByRole('table', { name: 'Por técnico' })
    expect(screen.queryByRole('region', { name: 'Horas extra' })).toBeNull()
    expect(screen.queryByRole('table', { name: 'Horas extra' })).toBeNull()
  })

  it('horas extra: verde si rinde un 15 % más que la normal, rojo si un 15 % menos', async () => {
    montar({ ...prod, horasExtra: [
      { idTec: 1, nombre: 'Técnico A', apoyo: false, kpi: kpi({ horasExtra: 5, puntosPorHoraExtra: 2.3, puntosPorHora: 2 }) },
      { idTec: 2, nombre: 'Técnico B', apoyo: false, kpi: kpi({ horasExtra: 5, puntosPorHoraExtra: 1.7, puntosPorHora: 2 }) },
      { idTec: 3, nombre: 'Técnico C', apoyo: false, kpi: kpi({ horasExtra: 5, puntosPorHoraExtra: 2.1, puntosPorHora: 2 }) },
      { idTec: 4, nombre: 'Técnico D', apoyo: true, kpi: kpi({ horasExtra: 5, puntosPorHoraExtra: null, puntosPorHora: null }) }] })
    const tabla = await screen.findByRole('table', { name: 'Horas extra' })
    const celdaExtra = (n: string) => within(within(tabla).getByText(n).closest('tr') as HTMLElement).getAllByRole('cell')[4]
    expect(celdaExtra('Técnico A')).toHaveClass('bg-(--est-good)')
    expect(celdaExtra('Técnico B')).toHaveClass('bg-(--est-bad)')
    expect(celdaExtra('Técnico C')).not.toHaveClass('bg-(--est-good)', 'bg-(--est-bad)')
    expect(celdaExtra('Técnico D')).toHaveTextContent('–')
  })

  it('por debajo del volumen mínimo, guion y no 0; sin periodo anterior, sin esa comparación', async () => {
    montar({ ...prod, periodo: periodo({ minJornadas: 8 }), taller: { ...prod.taller, jornadas: 3, telPorJornada: 9.8, puntosPorJornada: 15.2 },
      grupos: [{ ...prod.grupos[0], tecnicos: [fila({ kpi: kpi({ telefonos: 5, jornadas: 1, telPorJornada: 9.5, puntosPorJornada: 18.4, puntosPorTelefono: null }) })] }] })
    const t1 = await screen.findByRole('region', { name: 'Puntos por jornada' })
    expect(within(t1).queryByText('15,2')).toBeNull()
    expect(within(t1).getByText(/^–/)).toBeInTheDocument()
    expect(within(t1).queryByText('periodo anterior')).toBeNull()
    const a = within(screen.getByRole('table', { name: 'Por técnico' })).getByText('Técnico A').closest('tr') as HTMLElement
    expect(within(a).queryByText('18,4')).toBeNull()
    expect(within(a).queryByText('0,0')).toBeNull()
    expect(within(a).getAllByText('–').length).toBeGreaterThanOrEqual(3)
  })

  it('el periodo anterior por debajo del mínimo también sale con guion', async () => {
    montar({ ...prod, tallerAnterior: kpi({ jornadas: 1, puntosPorJornada: 14, telPorJornada: 9 }) })
    const t1 = await screen.findByRole('region', { name: 'Puntos por jornada' })
    expect(within(t1).getByText('periodo anterior').nextElementSibling).toHaveTextContent('–')
  })

  it('ritmo del día: sin tarde, no fiable y nulos con guion, nunca 0', async () => {
    montar({ ...prod, ritmo: { ...prod.ritmo,
      taller: { ...prod.ritmo.taller, tarde: null, tardeFrenteManana: null },
      tecnicos: [{ idTec: 3, nombre: 'Técnico S', fiable: true, motivo: null, manana: 2.2, mediodia: 2.1, tarde: null, tardeFrenteManana: null, dias: 12 },
                 { idTec: 2, nombre: 'Técnico B', fiable: false, motivo: null, manana: null, mediodia: null, tarde: null, tardeFrenteManana: null, dias: 3 }],
      ultimaTaller: { ...prod.ritmo.ultimaTaller, pctSinCierreDesde1700: null, puntosHora1718: null, frenteManana: null },
      ultimaTecnicos: [{ idTec: 1, nombre: 'Técnico A', ultimaMediana: '17:30', pctSinCierreDesde1700: null, pctSinCierreDesde1730: null, puntosHora1718: null, puntosHora173018: null, frenteManana: null, dias: 6 },
                       { idTec: 2, nombre: 'Técnico B', ultimaMediana: '17:00', pctSinCierreDesde1700: 10, pctSinCierreDesde1730: 10, puntosHora1718: 1, puntosHora173018: 1, frenteManana: 0, dias: 2 }] } })
    const tabla = await screen.findByRole('table', { name: 'Rendimiento a lo largo del día' })
    const s = within(tabla).getByText('Técnico S').closest('tr') as HTMLElement
    expect(within(s).getByText('sin tarde')).toBeInTheDocument()
    expect(within(s).queryByText('0,00')).toBeNull()
    expect(within(within(tabla).getByText('Técnico B').closest('tr') as HTMLElement).getByText('no fiable')).toBeInTheDocument()
    expect(screen.queryByText(/el taller rinde/)).toBeNull()
    expect(screen.getByText(/no hay datos suficientes para comparar la tarde/)).toBeInTheDocument()
    const ult = screen.getByRole('table', { name: 'La última hora por técnico' })
    expect(within(ult).getByText('Técnico A')).toBeInTheDocument()
    expect(within(ult).queryByText('Técnico B')).toBeNull() // menos de 4 días
    expect(within(ult).queryByText('0 %')).toBeNull()
  })

  it('al cambiar solo la agrupación, la pestaña sigue en pantalla con un aviso en la evolución', async () => {
    server.use(http.get('*/api/estadisticas/productividad', async ({ request }) => {
      if (new URL(request.url).searchParams.get('agrupacion') === 'mes') await delay(150)
      return HttpResponse.json(prod)
    }))
    renderConProviders(<Mando />, { sesion: SESION_ADMIN })
    await screen.findByRole('table', { name: 'Por técnico' })
    await userEvent.selectOptions(screen.getByLabelText('Agrupar por'), 'mes')
    expect(screen.queryByText('Cargando…')).toBeNull()
    expect(screen.getByRole('table', { name: 'Por técnico' })).toBeInTheDocument()
    expect(screen.getByText('Cargando la evolución…')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Cargando la evolución…')).toBeNull())
  })

  it('al cambiar de periodo se ve «Cargando…», no el título del anterior', async () => {
    server.use(http.get('*/api/estadisticas/productividad', async ({ request }) => {
      if (new URL(request.url).searchParams.get('periodo') === 'semana:2026-11-30') {
        await delay(150)
        return HttpResponse.json({ ...prod, periodo: periodo({ id: 'semana:2026-11-30', etiqueta: 'Semana del 30-nov al 6-dic' }) })
      }
      return HttpResponse.json({ ...prod, periodo: periodo({ id: 'semana:2026-12-07', etiqueta: 'Semana del 7-dic al 13-dic' }) })
    }))
    renderConProviders(<Mando />, { sesion: SESION_ADMIN })
    await screen.findByText(/Semana del 7-dic al 13-dic/)
    await userEvent.click(screen.getByText('otro periodo'))
    expect(screen.getByText('Cargando…')).toBeInTheDocument()
    expect(screen.queryByText(/Semana del 7-dic al 13-dic/)).toBeNull()
    expect(await screen.findByText(/Semana del 30-nov al 6-dic/)).toBeInTheDocument()
  })

  it('si falla, un solo aviso dentro de la pestaña y «Reintentar» lo vuelve a pedir', async () => {
    let n = 0
    server.use(http.get('*/api/estadisticas/productividad', () => (++n === 1 ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(prod))))
    renderConProviders(<PestanaProductividad periodo="semana:2026-12-07" agrupacion="semana" onAgrupacion={() => {}} />, { sesion: SESION_ADMIN })
    const avisos = await screen.findAllByRole('alert')
    expect(avisos).toHaveLength(1)
    expect(avisos[0]).toHaveTextContent('No se pudo cargar este periodo')
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('table', { name: 'Por técnico' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(n).toBe(2)
  })
})

describe('Productividad: barras, escala, última hora, dificultad y curva', () => {
  const tec = (id: number, nombre: string, jornadas: number) => fila({ idTec: id, nombre, kpi: kpi({ telefonos: 5, jornadas, puntosPorJornada: 18.4 }) })

  it('un técnico por debajo del volumen mínimo: guion en la tabla y sin barra', async () => {
    montar({ ...prod, grupos: [{ ...prod.grupos[0], tecnicos: [tec(1, 'Técnico A', 1), tec(4, 'Técnico D', 5)] }],
      composicion: [{ ...prod.composicion[0], ambitoId: 'tec:1' }, { ...prod.composicion[0], ambitoId: 'tec:4', nombre: 'Técnico D', total: 9, porCategoria: cat({ Chasis: 9 }) }, prod.composicion[1]] })
    await screen.findByRole('table', { name: 'Por técnico' })
    expect(screen.queryByRole('img', { name: /Técnico A/ })).toBeNull()
    const d = screen.getByRole('img', { name: /Técnico D: 9,0/ })
    expect(d.style.width).toBe(`${(9 / 16.9) * 100}%`) // el máximo es el de las barras que se ven (la media, 16,9)
    expect(screen.getByRole('img', { name: /Reparación .*: 16,9/ })).toHaveStyle({ width: '100%' })
    const a = within(screen.getByRole('table', { name: 'Por técnico' })).getByText('Técnico A').closest('tr') as HTMLElement
    expect(within(a).queryByText('18,4')).toBeNull()
  })

  it('la media de un grupo sin jornadas sale con guion y sin barra, no «0,0»', async () => {
    montar({ ...prod, grupos: [{ ...prod.grupos[0], total: kpi({ jornadas: 0 }) }],
      composicion: [prod.composicion[0], { ...prod.composicion[1], total: 0, porCategoria: cat({}) }] })
    await screen.findByRole('table', { name: 'Por técnico' })
    expect(screen.queryByRole('img', { name: /Reparación \(batería/ })).toBeNull()
    const fila = screen.getByText('Media · reparación').parentElement as HTMLElement
    expect(fila).toHaveTextContent('–')
    expect(fila).not.toHaveTextContent('0,0')
  })

  it('la media de un grupo con puntos pero sin jornadas suficientes: guion y sin barra', async () => {
    montar({ ...prod, grupos: [{ ...prod.grupos[0], total: kpi({ jornadas: 1 }) }] })
    await screen.findByRole('table', { name: 'Por técnico' })
    expect(screen.queryByRole('img', { name: /Reparación \(batería/ })).toBeNull()
    expect(screen.getByText('Media · reparación').parentElement).toHaveTextContent('–')
  })

  it('con todos los totales por debajo de 1, la barra más larga es el 100 %', async () => {
    montar({ ...prod, composicion: [{ ...prod.composicion[0], total: 0.5, porCategoria: cat({ Chasis: 0.5 }) }, { ...prod.composicion[1], total: 0.25, porCategoria: cat({ Chasis: 0.25 }) }] })
    expect(await screen.findByRole('img', { name: /Técnico A: 0,5/ })).toHaveStyle({ width: '100%' })
    expect(screen.getByRole('img', { name: /Reparación .*: 0,3/ })).toHaveStyle({ width: '50%' })
  })

  it('la media de cristal se rotula por su id, no por el nombre', async () => {
    montar({ ...prod, grupos: [{ ...prod.grupos[0], id: 'grupo:cristal', nombre: 'Cristal y más' }],
      composicion: [prod.composicion[0], { ...prod.composicion[1], ambitoId: 'grupo:cristal', nombre: 'Cristal y más' }] })
    expect(await screen.findByText('Media · cristal')).toBeInTheDocument()
  })

  it('la última hora por técnico: guiones y «no fiable» para quien cierra por tandas', async () => {
    montar({ ...prod, ritmo: { ...prod.ritmo, ultimaTecnicos: [
      { idTec: 2, nombre: 'Técnico B', ultimaMediana: '17:40', pctSinCierreDesde1700: 80, pctSinCierreDesde1730: 90, puntosHora1718: 1.5, puntosHora173018: 1.2, frenteManana: -60, dias: 9 }] } })
    const fila = (await screen.findByRole('table', { name: 'La última hora por técnico' })).querySelector('tbody tr') as HTMLElement
    expect(within(fila).getByText('no fiable')).toBeInTheDocument()
    expect(within(fila).queryByText('17:40')).toBeNull()
    expect(within(fila).queryByText('1,50')).toBeNull()
    expect(within(fila).getAllByText('–').length).toBeGreaterThanOrEqual(5)
  })

  it('la dificultad sale del último punto del gráfico y lo dice', async () => {
    montar({ ...prod, evolucionRitmo: { agrupacion: 'semana', etiquetas: ['2-nov', '9-nov', '16-nov'],
      series: [{ nombre: 'Puntos por jornada', valores: [15, 16, null] }, { nombre: 'Teléfonos por jornada', valores: [10, 8, null] }] } })
    expect(await screen.findByText(/Dificultad en el último punto del gráfico \(9-nov\): 2,00 puntos por teléfono/)).toBeInTheDocument()
  })

  it('mes a mes se pinta, con los nulos en guion', async () => {
    montar({ ...prod, ritmo: { ...prod.ritmo,
      curva: [{ hora: '08:30', puntosPorHora: 1, horasPresencia: 10 }, { hora: '09:00', puntosPorHora: 2, horasPresencia: 30 }, { hora: '09:30', puntosPorHora: 2, horasPresencia: 18 }],
      meses: [{ mes: 'nov-2026', manana: 2.1, tarde: null, tardeFrenteManana: null, dias: 7 }] } })
    const mes = await screen.findByRole('table', { name: 'Mes a mes, taller' })
    expect(within(mes).getByText('nov-2026')).toBeInTheDocument()
    expect(within(mes).getAllByText('–')).toHaveLength(2)
  })
})
