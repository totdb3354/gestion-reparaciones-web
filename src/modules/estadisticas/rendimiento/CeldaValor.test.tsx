import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CeldaValor } from './CeldaValor'

describe('CeldaValor', () => {
  it('ERP: valor normal; al pulsar se edita y Enter lo deja pendiente', async () => {
    const onCambio = vi.fn()
    render(<CeldaValor nombre="Pantalla" valor={1.47} erp={1.47} aMano={false} medible pendiente={undefined} onCambio={onCambio} />)
    await userEvent.click(screen.getByRole('button', { name: 'Pantalla: 1,47' }))
    const input = screen.getByRole('textbox', { name: 'Pantalla' })
    await userEvent.clear(input)
    await userEvent.type(input, '1,6{Enter}')
    expect(onCambio).toHaveBeenCalledWith(1.6)
  })
  it('el campo de edición lleva su ancho para el móvil (regla del móvil: ningún ancho fijo sin max-md:)', async () => {
    render(<CeldaValor nombre="Pantalla" valor={1.47} erp={1.47} aMano={false} medible pendiente={undefined} onCambio={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: 'Pantalla: 1,47' }))
    expect(screen.getByRole('textbox', { name: 'Pantalla' })).toHaveClass('w-[72px]', 'max-md:w-16')
  })
  it('lo que calcula el ERP sale atenuado y sin botón; el número sigue abriendo el campo', () => {
    render(<CeldaValor nombre="Pantalla" valor={1.47} erp={1.47} aMano={false} medible pendiente={undefined} onCambio={() => {}} />)
    const numero = screen.getByRole('button', { name: 'Pantalla: 1,47' })
    expect(numero).toHaveClass('opacity-45')
    expect(numero).not.toHaveClass('font-bold')
    expect(screen.queryByRole('button', { name: /Volver al valor del ERP/ })).toBeNull()
  })
  it('a mano: en negrita y sin atenuar, con el botón «↺ ERP 0,679» que pide volver al ERP', async () => {
    const onCambio = vi.fn()
    render(<CeldaValor nombre="Glass" valor={0.7} erp={0.679} aMano medible pendiente={undefined} onCambio={onCambio} />)
    const numero = screen.getByRole('button', { name: 'Glass: 0,7' })
    expect(numero).toHaveClass('font-bold')
    expect(numero).not.toHaveClass('opacity-45')
    const volver = screen.getByRole('button', { name: 'Volver al valor del ERP en Glass (0,679)' })
    expect(volver).toHaveTextContent('↺ ERP 0,679')
    expect(volver).toHaveAttribute('title', 'Volver al valor del ERP en Glass (0,679)')
    expect(screen.queryByText('×')).toBeNull()
    await userEvent.click(volver)
    expect(onCambio).toHaveBeenCalledWith(null)
  })
  it('a mano sin valor del ERP: el botón es solo «↺ ERP», sin cifra', () => {
    render(<CeldaValor nombre="Marco" valor={0.7} erp={null} aMano medible pendiente={undefined} onCambio={() => {}} />)
    const volver = screen.getByRole('button', { name: 'Volver al valor del ERP en Marco' })
    expect(volver).toHaveTextContent(/^↺ ERP$/)
  })
  it('lo que no calcula el ERP (solo a mano) sale normal y sin botón', () => {
    render(<CeldaValor nombre="Batería" valor={1} erp={null} aMano={false} medible={false} pendiente={undefined} onCambio={() => {}} />)
    expect(screen.getByRole('button', { name: 'Batería: 1,0' })).not.toHaveClass('opacity-45')
    expect(screen.queryByRole('button', { name: /Volver al valor del ERP/ })).toBeNull()
    expect(screen.queryByText(/ERP/)).toBeNull()
  })
  it('un cambio pendiente a mano pasa a negrita con botón; volver al ERP pendiente lo atenúa otra vez', () => {
    const { rerender } = render(<CeldaValor nombre="Pantalla" valor={1.5} erp={1.5} aMano={false} medible pendiente={1.6} onCambio={() => {}} />)
    expect(screen.getByRole('button', { name: 'Pantalla: 1,6' })).toHaveClass('font-bold')
    expect(screen.getByRole('button', { name: 'Volver al valor del ERP en Pantalla (1,5)' })).toBeInTheDocument()
    rerender(<CeldaValor nombre="Pantalla" valor={1.6} erp={1.5} aMano medible pendiente={null} onCambio={() => {}} />)
    expect(screen.getByRole('button', { name: 'Pantalla: 1,5' })).toHaveClass('opacity-45')
    expect(screen.queryByRole('button', { name: /Volver al valor del ERP/ })).toBeNull()
  })
  it('un valor no válido no se acepta y avisa', async () => {
    const onCambio = vi.fn()
    render(<CeldaValor nombre="Pantalla" valor={1.47} erp={1.47} aMano={false} medible pendiente={undefined} onCambio={onCambio} />)
    await userEvent.click(screen.getByRole('button', { name: 'Pantalla: 1,47' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Pantalla' }), '{selectall}200{Enter}')
    expect(onCambio).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('De 0 a 99,999')
  })
})
