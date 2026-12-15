import { useState } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { HojaAcciones } from './HojaAcciones'

const opciones = [{ clave: 'copiar', texto: 'Copiar IMEI' }, { clave: 'borrar', texto: 'Borrar asignación', peligro: true }]

function ConBoton() {
  const [abierta, setAbierta] = useState(false)
  const [boton, setBoton] = useState<HTMLElement | null>(null)
  return (
    <>
      <button type="button" onClick={(e) => { setBoton(e.currentTarget); setAbierta(true) }}>Abrir hoja</button>
      <HojaAcciones abierta={abierta} titulo="t" opciones={opciones} onElegir={vi.fn()} onCerrar={() => setAbierta(false)} devolverFocoA={boton} />
    </>
  )
}

describe('HojaAcciones', () => {
  it('al cerrar devuelve el foco al botón indicado en devolverFocoA', async () => {
    render(<ConBoton />)
    const abrir = screen.getByRole('button', { name: 'Abrir hoja' })
    await userEvent.click(abrir)
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(abrir).toHaveFocus())
  })
  it('cerrada no pinta nada', () => {
    render(<HojaAcciones abierta={false} titulo="350000000000017" opciones={opciones} onElegir={vi.fn()} onCerrar={vi.fn()} />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
  it('abierta: título, subtítulo y opciones; elegir cierra y avisa con la clave', async () => {
    const onElegir = vi.fn(); const onCerrar = vi.fn()
    render(<HojaAcciones abierta titulo="350000000000017" subtitulo="A20261214_31 · iPhone 13" opciones={opciones} onElegir={onElegir} onCerrar={onCerrar} />)
    expect(screen.getByRole('dialog', { name: '350000000000017' })).toBeInTheDocument()
    expect(screen.getByText('A20261214_31 · iPhone 13')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Borrar asignación' }))
    expect(onCerrar).toHaveBeenCalledTimes(1)
    expect(onElegir).toHaveBeenCalledWith('borrar')
  })
  it('Cancelar y Escape cierran sin elegir', async () => {
    const onElegir = vi.fn(); const onCerrar = vi.fn()
    render(<HojaAcciones abierta titulo="t" opciones={opciones} onElegir={onElegir} onCerrar={onCerrar} />)
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    await userEvent.keyboard('{Escape}')
    expect(onCerrar).toHaveBeenCalled()
    expect(onElegir).not.toHaveBeenCalled()
  })
})
