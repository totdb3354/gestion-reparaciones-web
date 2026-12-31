import { fireEvent, screen, waitFor } from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Dias100 } from '@/shared/api/client'
import { renderConProviders, SESION_RENDIMIENTO } from '@/test/render'
import { server } from '@/test/server'
import { TabDias100 } from './TabDias100'
import { DATOS_100 } from './test/datos100'

// El calendario tiene sus pruebas: aquí solo importa qué recibe y qué pide.
vi.mock('./Calendario', () => ({
  Calendario: ({ datos, onMes, cargando }: { datos: Dias100; onMes: (mes: string) => void; cargando: boolean }) => (
    <div data-testid="calendario" data-mes={datos.mes} data-cargando={cargando}>
      <button type="button" onClick={() => onMes('2026-11')}>ir a noviembre</button>
      <button type="button" onClick={() => onMes('2026-12')}>ir a diciembre</button>
    </div>
  ),
}))

let pedidos: (string | null)[]
const servir = (mesMalo?: string) => http.get('*/api/rendimiento/dias-100', ({ request }) => {
  const mes = new URL(request.url).searchParams.get('mes')
  pedidos.push(mes)
  if (mes !== null && mes === mesMalo) return HttpResponse.json({ mensaje: 'Mes fuera del histórico.' }, { status: 422 })
  return HttpResponse.json({ ...DATOS_100, mes: mes ?? DATOS_100.mesActual })
})

describe('pestaña Días al 100 %', () => {
  beforeEach(() => { pedidos = [] })

  it('pide el mes actual sin decir cuál y pinta el resumen y el calendario', async () => {
    server.use(servir())
    renderConProviders(<TabDias100 />, { sesion: SESION_RENDIMIENTO })
    expect(screen.getByText('Cargando…')).toBeInTheDocument()
    expect(await screen.findByRole('table', { name: 'Resumen por técnico' })).toBeInTheDocument()
    expect(screen.getByTestId('calendario')).toHaveAttribute('data-mes', '2026-12')
    expect(screen.getByTestId('calendario')).toHaveAttribute('data-cargando', 'false')
    expect(pedidos).toEqual([null])
  })
  it('cambiar de mes solo cambia el calendario, que mientras tanto enseña el que había', async () => {
    server.use(servir())
    renderConProviders(<TabDias100 />, { sesion: SESION_RENDIMIENTO })
    fireEvent.click(await screen.findByText('ir a noviembre'))
    expect(screen.getByTestId('calendario')).toHaveAttribute('data-cargando', 'true')
    expect(screen.getByTestId('calendario')).toHaveAttribute('data-mes', '2026-12')
    await waitFor(() => expect(screen.getByTestId('calendario')).toHaveAttribute('data-mes', '2026-11'))
    expect(screen.getByTestId('calendario')).toHaveAttribute('data-cargando', 'false')
    expect(screen.getByRole('table', { name: 'Resumen por técnico' })).toBeInTheDocument()
    expect(pedidos).toEqual([null, '2026-11'])
    fireEvent.click(screen.getByText('ir a diciembre'))
    await waitFor(() => expect(screen.getByTestId('calendario')).toHaveAttribute('data-mes', '2026-12'))
    expect(pedidos).not.toContain('2026-12')
  })
  it('si un mes falla, se queda el actual y se puede volver a pedir', async () => {
    server.use(servir('2026-11'))
    renderConProviders(<TabDias100 />, { sesion: SESION_RENDIMIENTO })
    fireEvent.click(await screen.findByText('ir a noviembre'))
    await waitFor(() => expect(screen.getByTestId('calendario')).toHaveAttribute('data-cargando', 'false'))
    expect(screen.getByTestId('calendario')).toHaveAttribute('data-mes', '2026-12')
    server.use(servir())
    fireEvent.click(screen.getByText('ir a noviembre'))
    await waitFor(() => expect(screen.getByTestId('calendario')).toHaveAttribute('data-mes', '2026-11'))
    expect(pedidos).toEqual([null, '2026-11', '2026-11'])
  })
  it('si no se puede cargar, lo dice', async () => {
    server.use(http.get('*/api/rendimiento/dias-100', () => HttpResponse.json({ mensaje: 'fallo' }, { status: 500 })))
    renderConProviders(<TabDias100 />, { sesion: SESION_RENDIMIENTO })
    expect(await screen.findByText('No se pudieron cargar los días al 100 %.')).toBeInTheDocument()
  })
})
