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
  it('a mano: en negrita, con «×» y el del ERP atenuado; «×» pide volver al ERP', async () => {
    const onCambio = vi.fn()
    render(<CeldaValor nombre="Glass" valor={0.7} erp={0.679} aMano medible pendiente={undefined} onCambio={onCambio} />)
    expect(screen.getByText('ERP 0,679')).toHaveClass('opacity-45')
    await userEvent.click(screen.getByRole('button', { name: 'Quitar el valor puesto a mano en Glass' }))
    expect(onCambio).toHaveBeenCalledWith(null)
  })
  it('lo que no calcula el ERP (solo a mano) no tiene «×» ni valor del ERP', () => {
    render(<CeldaValor nombre="Batería" valor={1} erp={null} aMano={false} medible={false} pendiente={undefined} onCambio={() => {}} />)
    expect(screen.queryByRole('button', { name: /Quitar/ })).toBeNull()
    expect(screen.queryByText(/ERP/)).toBeNull()
  })
  it('un valor no válido no se acepta y avisa', async () => {
    const onCambio = vi.fn()
    render(<CeldaValor nombre="Pantalla" valor={1.47} erp={1.47} aMano={false} medible pendiente={undefined} onCambio={onCambio} />)
    await userEvent.click(screen.getByRole('button', { name: 'Pantalla: 1,47' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Pantalla' }), '{selectall}200{Enter}')
    expect(onCambio).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('De 0 a 99,999')
  })
  it('una fila calibrable a mano: «×» y el valor medido del ERP atenuado, como glass', async () => {
    const onCambio = vi.fn()
    render(<CeldaValor nombre="Chasis" valor={3.5} erp={3.26} aMano medible pendiente={undefined} onCambio={onCambio} />)
    expect(screen.getByText('ERP 3,26')).toHaveClass('opacity-45')
    await userEvent.click(screen.getByRole('button', { name: 'Quitar el valor puesto a mano en Chasis' }))
    expect(onCambio).toHaveBeenCalledWith(null)
  })
})
