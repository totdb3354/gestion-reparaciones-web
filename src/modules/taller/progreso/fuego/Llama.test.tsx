import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LlamaEscalon } from './Llama'

const avanzar = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

describe('LlamaEscalon', () => {
  it('sin llegar al 100 % no pinta nada', () => {
    const { container } = render(<LlamaEscalon escalon={-1} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('encendida: decorativa, con su nivel, su escalón y todas sus piezas', () => {
    const { container } = render(<LlamaEscalon escalon={4} className="right-2" />)
    const llama = container.querySelector<HTMLElement>('.fuego-llama')!
    expect(llama).toHaveAttribute('aria-hidden', 'true')
    expect(llama).toHaveAttribute('data-nivel', '4')
    expect(llama).toHaveAttribute('data-encendida')
    expect(llama).not.toHaveAttribute('data-prende') // ya estaba encendida al montarse
    expect(llama).toHaveClass('right-2')
    expect(llama.style.getPropertyValue('--fuego-escalon')).toBe('4')
    expect(llama.querySelectorAll('.fuego-fija')).toHaveLength(8)
    expect(llama.querySelectorAll('.fuego-sube')).toHaveLength(6)
    expect(llama.querySelectorAll('.fuego-destello')).toHaveLength(3)
  })

  it('prende al llegar al 100 %, y al perderlo se apaga y se quita', () => {
    const { container, rerender } = render(<LlamaEscalon escalon={-1} />)
    rerender(<LlamaEscalon escalon={0} />)
    expect(container.querySelector('.fuego-llama')).toHaveAttribute('data-prende')
    rerender(<LlamaEscalon escalon={-2} />)
    expect(container.querySelector('.fuego-llama')).not.toHaveAttribute('data-encendida')
    avanzar(550)
    expect(container).toBeEmptyDOMElement()
  })

  it('al desmontarse no deja relojes en marcha', () => {
    const { rerender, unmount } = render(<LlamaEscalon escalon={6} />)
    rerender(<LlamaEscalon escalon={-2} />)
    expect(vi.getTimerCount()).toBeGreaterThan(0)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
