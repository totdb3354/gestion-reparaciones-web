import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MiniLlama } from './MiniLlama'

describe('MiniLlama', () => {
  it('quieta: el dibujo de dos trazos con su nivel, naranja si no se dice otro', () => {
    const { container, rerender } = render(<MiniLlama className="mt-1" />)
    const dibujo = () => container.querySelector('svg.fuego-mini')!
    expect(dibujo()).toHaveAttribute('data-nivel', '2')
    expect(dibujo()).toHaveClass('mt-1')
    expect(dibujo()).toHaveAttribute('aria-hidden', 'true')
    expect(dibujo().querySelectorAll('path')).toHaveLength(2)
    rerender(<MiniLlama nivel={6} />)
    expect(dibujo()).toHaveAttribute('data-nivel', '6')
    expect(dibujo()).not.toHaveAttribute('data-apagada')
    rerender(<MiniLlama nivel={6} apagada />)
    expect(dibujo()).toHaveAttribute('data-apagada')
  })

  it('viva: el fuego por piezas, con sus degradados propios aunque haya varias', () => {
    const { container } = render(<><MiniLlama viva /><MiniLlama viva apagada /></>)
    const [viva, apagada] = Array.from(container.querySelectorAll('.fuego-viva'))
    expect(viva).toHaveAttribute('aria-hidden', 'true')
    expect(viva).not.toHaveAttribute('data-apagada')
    expect(apagada).toHaveAttribute('data-apagada')
    expect(viva.querySelectorAll('.fuego-fija')).toHaveLength(3)
    expect(viva.querySelectorAll('.fuego-sube')).toHaveLength(2)
    const ids = Array.from(container.querySelectorAll('linearGradient')).map((g) => g.id)
    expect(ids).toHaveLength(6)
    expect(new Set(ids).size).toBe(6)
    const tintas = Array.from(viva.querySelectorAll('path')).map((p) => p.getAttribute('fill')!.slice(5, -1))
    expect(tintas.every((t) => ids.slice(0, 3).includes(t))).toBe(true)
  })
})
