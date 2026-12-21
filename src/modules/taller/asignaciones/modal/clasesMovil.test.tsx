import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CampoEscaneo } from './CampoEscaneo'
import { ListaTecnicos } from './ListaTecnicos'
import { tecnico } from '../../test/fabrica'

describe('«Asignar trabajos» a tamaño de dedo (clases max-md)', () => {
  it('el campo del IMEI: teclado numérico, 16 px y 44 px en el móvil', () => {
    render(<CampoEscaneo etiqueta="Escanear" onImei={() => true} onPegado={vi.fn()} />)
    const campo = screen.getByPlaceholderText('Escanea o escribe el IMEI (15 dígitos)...')
    expect(campo).toHaveAttribute('inputmode', 'numeric')
    expect(campo).toHaveClass('max-md:text-base', 'max-md:min-h-11')
  })
  it('la lista de técnicos: sin tope de alto en el móvil y filas de 44 px', () => {
    render(<ListaTecnicos tecnicos={[tecnico({ idTec: 1, nombre: 'Técnico A' })]} carga={[]} marcados={[]} ocupados={new Set()} marcarGlass={false} onMarcar={vi.fn()} />)
    const caja = screen.getByText('Técnico A').closest('div.overflow-y-auto')
    expect(caja).toHaveClass('max-md:max-h-none')
    expect(screen.getByText('Técnico A').closest('div.flex.items-center')).toHaveClass('max-md:min-h-11')
  })
})
