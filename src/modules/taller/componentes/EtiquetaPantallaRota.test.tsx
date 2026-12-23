import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EtiquetaPantallaRota } from './EtiquetaPantallaRota'

describe('EtiquetaPantallaRota', () => {
  it('sin marca no pinta nada', () => {
    const { container } = render(<EtiquetaPantallaRota pantallaRota={null} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('GLASS y ABRIR llevan el tipo en el texto', () => {
    const { rerender } = render(<EtiquetaPantallaRota pantallaRota="GLASS" />)
    expect(screen.getByText('Pantalla rota · en glass')).toBeInTheDocument()
    rerender(<EtiquetaPantallaRota pantallaRota="ABRIR" />)
    expect(screen.getByText('Pantalla rota · al abrir')).toBeInTheDocument()
  })
})
