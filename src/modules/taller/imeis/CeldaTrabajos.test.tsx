import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { AlertaProvider } from '@/shared/ui/AlertaProvider'
import { agruparPorImei } from '../lib/grupoImei'
import { resumen } from '../test/fabrica'
import { CeldaTrabajos } from './CeldaTrabajos'

const IMEI = '350000000000022'
const t = (idRep: string, extra = {}) => resumen({ idRep, imei: IMEI, ...extra })
const pintar = (filas: ReturnType<typeof resumen>[]) =>
  render(<CeldaTrabajos grupo={agruparPorImei(filas)[0]} />, { wrapper: AlertaProvider })

describe('CeldaTrabajos (1.11.0)', () => {
  it('dos líneas: el recuento y, debajo, las piezas (la reutilizada en cursiva)', () => {
    pintar([
      t('R1', { fechaAsig: '2026-11-28T09:00:00', tipoComponente: 'lcdi14pro' }),
      t('R2', { fechaAsig: '2026-12-09T09:00:00', tipoComponente: 'lcdi14pro', esReutilizado: true }),
      t('G1', { fechaAsig: '2026-12-11T09:00:00' }),
    ])
    expect(screen.getByText('2 Rep · 1 Glass')).toBeInTheDocument()
    const linea2 = screen.getByTestId('piezas-trabajos')
    expect(linea2).toHaveTextContent('lcdi14pro, lcdi14pro (reut.)')
    expect(linea2).toHaveClass('text-[10.5px]', 'text-azul-gris', 'truncate')
    expect(screen.getByText('lcdi14pro (reut.)')).toHaveClass('italic')
  })

  it('«sin piezas» en cursiva si las reparaciones no llevan piezas', () => {
    pintar([t('R1'), t('P1')])
    expect(screen.getByText('sin piezas')).toHaveClass('italic')
  })

  it('sin reparaciones no hay segunda línea', () => {
    pintar([t('G1')])
    expect(screen.getByText('1 Glass')).toBeInTheDocument()
    expect(screen.queryByTestId('piezas-trabajos')).not.toBeInTheDocument()
  })

  it('al pasar el ratón sale el desglose por trabajo', async () => {
    const user = userEvent.setup()
    pintar([
      t('R1', { fechaAsig: '2026-12-10T09:00:00', nombreTecnico: 'Técnico A', tipoComponente: 'lcdi15' }),
      t('R1', { fechaAsig: '2026-12-10T09:00:00', nombreTecnico: 'Técnico A', tipoComponente: 'bati15' }),
      t('G1', { fechaAsig: '2026-12-12T09:00:00', nombreTecnico: 'Técnico C' }),
    ])
    await user.hover(screen.getByText('1 Rep · 1 Glass'))
    const tip = await screen.findByRole('tooltip')
    expect(tip).toHaveTextContent('Reparación · 10/12/2026 · Técnico A')
    expect(tip).toHaveTextContent('lcdi15, bati15')
    expect(tip).toHaveTextContent('Glass · 12/12/2026 · Técnico C')
  })

  it('al pulsar se abre «Trabajos de <IMEI>» con el desglose en texto', async () => {
    pintar([t('R1', { fechaAsig: '2026-12-10T09:00:00', nombreTecnico: 'Técnico A', tipoComponente: 'lcdi15' })])
    await userEvent.click(screen.getByRole('button', { name: /1 Rep/ }))
    const dlg = await screen.findByRole('dialog', { name: `Trabajos de ${IMEI}` })
    expect(dlg.querySelector('textarea')).toHaveValue('Reparación · 10/12/2026 · Técnico A\n   lcdi15')
  })

  it('al cerrar «Trabajos de …» el tooltip no se abre solo por el foco que devuelve la ventana', async () => {
    pintar([t('R1', { fechaAsig: '2026-12-10T09:00:00', nombreTecnico: 'Técnico A', tipoComponente: 'lcdi15' })])
    await userEvent.click(screen.getByRole('button', { name: /1 Rep/ }))
    await screen.findByRole('dialog', { name: `Trabajos de ${IMEI}` })
    await userEvent.click(screen.getByRole('button', { name: 'Copiar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await new Promise((r) => setTimeout(r, 600))
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })
})
