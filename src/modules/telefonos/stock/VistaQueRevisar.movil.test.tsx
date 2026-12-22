import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { simularMovil } from '@/test/movil'
import { renderConProviders, SESION_SUPER } from '@/test/render'
import { visto } from '../test/fabrica'
import { estadoStockTelefonos } from './estado'
import { listaRevisar, listaSubir } from './queRevisar'
import { VistaQueRevisar } from './VistaQueRevisar'

const MOVILES = [
  visto({ imeiSn: '350000000000003', color: 'Rosa', grado: 'n/a', dias: 4 }),
  visto({ imeiSn: '350000000000009', color: 'Rosa', grado: 'n/a', dias: 8 }),
  visto({ imeiSn: '350000000000004', capacidad: '256GB', color: 'Morado', grado: 'n/a', dias: 2 }),
  visto({ imeiSn: '350000000000005', color: 'Verde', grado: 'B', dias: 9 }),
]

beforeEach(() => { simularMovil() })
afterEach(() => vi.unstubAllGlobals())

function pintar(onAbrirImei = vi.fn()) {
  renderConProviders(<VistaQueRevisar revisar={listaRevisar(MOVILES)} subir={listaSubir(MOVILES)} cargando={false} error={false} onAbrirImei={onAbrirImei} />,
    { sesion: SESION_SUPER })
  return onAbrirImei
}

describe('«Qué revisar» en el móvil', () => {
  it('los modelos-color en tarjetas, sin tabla ni panel; tocar uno abre sus móviles y volver a tocarlo lo cierra', async () => {
    const abrir = pintar()
    expect(screen.queryByRole('table', { name: 'Revisar sin grado' })).not.toBeInTheDocument()
    const lista = screen.getByRole('region', { name: 'Revisar sin grado' })
    const rosa = within(lista).getByRole('article', { name: 'iPhone 13 128 GB Rosa' })
    expect(rosa).toHaveTextContent('Sin grado: 2')
    const boton = within(rosa).getByRole('button', { expanded: false })
    await userEvent.click(boton)
    expect(boton).toHaveAttribute('aria-expanded', 'true')
    const moviles = within(rosa).getByRole('list', { name: 'Móviles de iPhone 13 128 GB Rosa' })
    expect(within(moviles).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Abrir 350000000000009', 'Abrir 350000000000003'])
    await userEvent.click(within(moviles).getByRole('button', { name: 'Abrir 350000000000003' }))
    expect(abrir).toHaveBeenCalledWith('350000000000003')
    await userEvent.click(boton)
    expect(boton).toHaveAttribute('aria-expanded', 'false')
    expect(estadoStockTelefonos.get().queRevisar.elegido.revisar).toBeNull()
  })

  it('«Ordenar» usa el mismo orden de la tarjeta; «Subir B a A» también va en tarjetas', async () => {
    pintar()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Ordenar' }), 'Sin grado')
    expect(estadoStockTelefonos.get().queRevisar.orden.revisar).toEqual({ columna: 'Sin grado', desc: true })
    await userEvent.click(screen.getByRole('button', { name: 'Subir B a A' }))
    expect(within(screen.getByRole('region', { name: 'Subir B a A' })).getByRole('article', { name: 'iPhone 13 128 GB Verde' })).toHaveTextContent('B: 1')
  })

  it('el Excel a todo el ancho', () => {
    pintar()
    expect(screen.getByRole('button', { name: /^⬇ Descargar Excel/ })).toHaveClass('max-md:w-full')
  })
})
